package com.serenevilla.pms.service;

import com.serenevilla.pms.model.Booking;
import com.serenevilla.pms.model.GuestRegistration;
import com.serenevilla.pms.repository.BookingRepository;
import com.serenevilla.pms.repository.GuestRegistrationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;

import com.serenevilla.pms.handler.RegistrationWebSocketHandler;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;

import com.serenevilla.pms.repository.PaymentRepository;
import com.serenevilla.pms.model.Payment;
import java.util.List;

@Service
public class GuestRegistrationService {

    @Autowired
    private RegistrationWebSocketHandler webSocketHandler;

    @Autowired
    private GuestRegistrationRepository guestRegistrationRepository;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private com.serenevilla.pms.repository.RoomRepository roomRepository;



    public GuestRegistration createPublicRegistration(GuestRegistration registration) {
        if (registration.getGuestName() == null || registration.getGuestName().trim().isEmpty()) {
            registration.setGuestName("Guest");
        }
        if (registration.getPassportNumber() == null || registration.getPassportNumber().trim().isEmpty()) {
            registration.setPassportNumber("SV-" + System.currentTimeMillis());
        }
        if (registration.getWhatsappNumber() == null || registration.getWhatsappNumber().trim().isEmpty()) {
            registration.setWhatsappNumber("N/A");
        }
        if (registration.getNationality() == null || registration.getNationality().trim().isEmpty()) {
            registration.setNationality(registration.getCountry() != null && !registration.getCountry().isEmpty() ? registration.getCountry() : "Other");
        }
        if (registration.getCountry() == null || registration.getCountry().trim().isEmpty()) {
            registration.setCountry(registration.getNationality());
        }

        // Null-safe check-in and check-out dates
        if (registration.getCheckInDate() == null) {
            registration.setCheckInDate(LocalDate.now());
        }
        if (registration.getCheckOutDate() == null) {
            int nights = registration.getNumberOfNights() != null && registration.getNumberOfNights() > 0 ? registration.getNumberOfNights() : 1;
            registration.setCheckOutDate(registration.getCheckInDate().plusDays(nights));
        }

        // Calculate nights
        long days = java.time.temporal.ChronoUnit.DAYS.between(registration.getCheckInDate(), registration.getCheckOutDate());
        registration.setNumberOfNights((int) Math.max(1, days));
        registration.setPaymentStatus("Confirm");
        registration.setRegistrationStatus("Pending");
        registration.setHiddenFromFrontOffice(false);
        if (registration.getCreatedBy() == null || registration.getCreatedBy().isEmpty()) {
            registration.setCreatedBy("Public QR Code");
        }
        if (registration.getPropertyId() == null) {
            registration.setPropertyId(1L);
        }

        GuestRegistration saved = guestRegistrationRepository.save(registration);
        webSocketHandler.broadcast("update");
        return saved;
    }

    public Page<GuestRegistration> searchRegistrations(Long propertyId, String search, String status, String role, String source, int page, int size) {
        // Show hidden only if admin
        boolean showHidden = "ADMIN".equalsIgnoreCase(role);
        
        // Latest registrations first
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        
        Page<GuestRegistration> result = guestRegistrationRepository.searchRegistrations(propertyId, search, status, showHidden, source, pageable);

        // Dynamically recalculate paymentStatus based on visible payments
        boolean isFoRole = "FRONT_OFFICER".equalsIgnoreCase(role);
        result = result.map(reg -> {
            try {
                List<Booking> bookings = bookingRepository.findByGuestRegistrationId(reg.getId());

                if (bookings != null && !bookings.isEmpty()) {
                    // Find all sibling/related bookings for this guest
                    Booking primaryBooking = bookings.get(0);
                    String baseBNum = primaryBooking.getBookingNumber() != null ? primaryBooking.getBookingNumber().split("/")[0] : null;

                    List<Booking> allRelated = bookingRepository.findAll().stream()
                            .filter(b -> (b.getGuestRegistrationId() != null && b.getGuestRegistrationId().equals(reg.getId()))
                                      || (baseBNum != null && b.getBookingNumber() != null && (b.getBookingNumber().equals(baseBNum) || b.getBookingNumber().startsWith(baseBNum + "/"))))
                            .toList();

                    List<Payment> allVisiblePayments = new java.util.ArrayList<>();
                    for (Booking b : allRelated) {
                        List<Payment> pList = paymentRepository.findByBookingId(b.getId());
                        if (pList != null) {
                            allVisiblePayments.addAll(pList.stream()
                                    .filter(p -> p != null && (!isFoRole || p.getIsHiddenFromFrontOffice() == null || !p.getIsHiddenFromFrontOffice()))
                                    .toList());
                        }
                    }

                    // Also check payments attached directly by guestRegistrationId
                    List<Payment> directRegPayments = paymentRepository.findAll().stream()
                            .filter(p -> p != null && p.getGuestRegistrationId() != null && p.getGuestRegistrationId().equals(reg.getId()))
                            .filter(p -> !isFoRole || p.getIsHiddenFromFrontOffice() == null || !p.getIsHiddenFromFrontOffice())
                            .filter(p -> allVisiblePayments.stream().noneMatch(existing -> existing.getId().equals(p.getId())))
                            .toList();
                    allVisiblePayments.addAll(directRegPayments);

                    double totalPaidLkr = allVisiblePayments.stream()
                            .mapToDouble(p -> p.getConvertedAmountLkr() != null && p.getConvertedAmountLkr() > 0 ? p.getConvertedAmountLkr() : p.getAmountLkr())
                            .sum();

                    Booking baseBookingItem = allRelated.stream().filter(b -> b.getBookingNumber() == null || !b.getBookingNumber().contains("/")).findFirst().orElse(primaryBooking);
                    List<Booking> discBookings = allRelated.stream().filter(b -> b.getBookingNumber() != null && b.getBookingNumber().contains("/DISC")).toList();

                    // Calculate base booking target in LKR (base minus discounts)
                    double baseAmt = baseBookingItem.getTotalAmount() != null ? baseBookingItem.getTotalAmount() : 0.0;
                    double totalDisc = discBookings.stream().mapToDouble(b -> Math.abs(b.getTotalAmount() != null ? b.getTotalAmount() : 0.0)).sum();
                    double netBaseAmt = Math.max(0, baseAmt - totalDisc);

                    String bCurr = baseBookingItem.getCurrency() != null ? baseBookingItem.getCurrency().toUpperCase() : "USD";
                    double exRate = 1.0;
                    try {
                        if (baseBookingItem.getExchangeRate() != null && !baseBookingItem.getExchangeRate().trim().isEmpty()) {
                            exRate = Double.parseDouble(baseBookingItem.getExchangeRate().trim());
                        }
                    } catch (Exception ignored) {}
                    // Calculate base paid in booking currency accurately (matching frontend logic)
                    double basePaidInBookingCurrency = 0.0;
                    for (Payment p : allVisiblePayments) {
                        if (p.getBookingId() != null) {
                            Booking matchedB = allRelated.stream().filter(b -> b.getId().equals(p.getBookingId())).findFirst().orElse(null);
                            if (matchedB != null && matchedB.getBookingNumber() != null && matchedB.getBookingNumber().contains("/")) {
                                // Payment is tied to a sub-booking (/1N, /1P)
                                continue;
                            }
                        }
                        String pCurr = p.getCurrencyCode() != null ? p.getCurrencyCode() : (p.getCurrency() != null ? p.getCurrency() : bCurr);
                        double pAmt = p.getAmountInCurrency() > 0 ? p.getAmountInCurrency() : (p.getAmount() != null ? p.getAmount() : 0.0);
                        double pLkr = p.getConvertedAmountLkr() != null && p.getConvertedAmountLkr() > 0 ? p.getConvertedAmountLkr() : p.getAmountLkr();
                        double pExRate = p.getExchangeRate() > 0 ? p.getExchangeRate() : exRate;

                        double convertedAmt = pAmt;
                        if (pCurr.equalsIgnoreCase(bCurr)) {
                            convertedAmt = pAmt;
                        } else if ("LKR".equalsIgnoreCase(bCurr)) {
                            convertedAmt = pLkr > 0 ? pLkr : (pAmt * pExRate);
                        } else {
                            if (pExRate > 0) {
                                convertedAmt = (pLkr > 0 ? pLkr : pAmt) / pExRate;
                            }
                        }
                        basePaidInBookingCurrency += convertedAmt;
                    }

                    String computedStatus = "Unpaid";
                    if (netBaseAmt > 0 && basePaidInBookingCurrency >= (netBaseAmt - 0.01)) {
                        computedStatus = "Paid";
                    } else if (basePaidInBookingCurrency > 0 || totalPaidLkr > 0) {
                        computedStatus = "Paid Advance";
                    }
                    reg.setPaymentStatus(computedStatus);
                }
            } catch (Exception e) {
                e.printStackTrace();
            }
            return reg;
        });

        // Return lightweight entities for listing, stripping heavy passport Base64 image payloads
        return result.map(reg -> {
            reg.setPassportFrontPath(null);
            reg.setPassportBackPath(null);
            return reg;
        });
    }

    public Optional<GuestRegistration> getRegistrationById(Long id) {
        return guestRegistrationRepository.findById(id);
    }

    public Optional<GuestRegistration> setVisibility(Long id, boolean hide) {
        return guestRegistrationRepository.findById(id).map(reg -> {
            reg.setHiddenFromFrontOffice(hide);
            GuestRegistration saved = guestRegistrationRepository.save(reg);
            webSocketHandler.broadcast("update");
            return saved;
        });
    }

    public Optional<GuestRegistration> updateBookingDetails(Long id, Map<String, Object> details) {
        return guestRegistrationRepository.findById(id).map(reg -> {
            // Update status on registration
            if (details.containsKey("paymentStatus")) {
                reg.setPaymentStatus((String) details.get("paymentStatus"));
            }
            if (details.containsKey("registrationStatus")) {
                reg.setRegistrationStatus((String) details.get("registrationStatus"));
            }
            if (details.containsKey("checkInDate") && details.get("checkInDate") != null) {
                reg.setCheckInDate(LocalDate.parse((String) details.get("checkInDate")));
            }
            if (details.containsKey("checkOutDate") && details.get("checkOutDate") != null) {
                reg.setCheckOutDate(LocalDate.parse((String) details.get("checkOutDate")));
            }
            if (details.containsKey("numberOfNights") && details.get("numberOfNights") != null) {
                Object nightsVal = details.get("numberOfNights");
                if (nightsVal instanceof Number) {
                    reg.setNumberOfNights(((Number) nightsVal).intValue());
                } else if (nightsVal instanceof String) {
                    reg.setNumberOfNights(Integer.parseInt((String) nightsVal));
                }
            } else if (reg.getCheckInDate() != null && reg.getCheckOutDate() != null) {
                long days = reg.getCheckInDate().datesUntil(reg.getCheckOutDate()).count();
                reg.setNumberOfNights((int) days);
            }
            if (details.containsKey("guestName") && details.get("guestName") != null) {
                reg.setGuestName((String) details.get("guestName"));
            }
            if (details.containsKey("whatsappNumber") && details.get("whatsappNumber") != null) {
                reg.setWhatsAppNumber((String) details.get("whatsappNumber"));
            }
            if (details.containsKey("adults") && details.get("adults") != null) {
                Object adultsVal = details.get("adults");
                if (adultsVal instanceof Number) {
                    reg.setAdults(((Number) adultsVal).intValue());
                } else if (adultsVal instanceof String) {
                    reg.setAdults(Integer.parseInt((String) adultsVal));
                }
            }
            if (details.containsKey("children") && details.get("children") != null) {
                Object childrenVal = details.get("children");
                if (childrenVal instanceof Number) {
                    reg.setChildren(((Number) childrenVal).intValue());
                } else if (childrenVal instanceof String) {
                    reg.setChildren(Integer.parseInt((String) childrenVal));
                }
            }
            if (details.containsKey("passportFrontPath") && details.get("passportFrontPath") != null) {
                reg.setPassportFrontPath((String) details.get("passportFrontPath"));
            }
            if (details.containsKey("guestPhotoPath") && details.get("guestPhotoPath") != null) {
                reg.setGuestPhotoPath((String) details.get("guestPhotoPath"));
            }

            GuestRegistration savedReg = guestRegistrationRepository.save(reg);

            // Find or create associated booking with targeted matching by ID/bookingNumber first to avoid cross-over
            Booking booking = null;
            if (details.containsKey("bookingId") && details.get("bookingId") != null) {
                try {
                    Long targetBId = Long.parseLong(String.valueOf(details.get("bookingId")).trim());
                    booking = bookingRepository.findById(targetBId).orElse(null);
                } catch (Exception ignored) {}
            }

            if (booking == null && details.containsKey("bookingNumber") && details.get("bookingNumber") != null) {
                String targetBNum = String.valueOf(details.get("bookingNumber")).trim();
                if (!targetBNum.isEmpty()) {
                    booking = bookingRepository.findAll().stream()
                            .filter(b -> b.getBookingNumber() != null && b.getBookingNumber().equalsIgnoreCase(targetBNum)
                                      && (savedReg.getPropertyId() == null || b.getPropertyId() == null || b.getPropertyId().equals(savedReg.getPropertyId())))
                            .findFirst().orElse(null);
                }
            }

            String regCleanPass = (reg.getPassportNumber() != null) ? reg.getPassportNumber().replaceFirst("(?i)^SV-?", "").trim() : "";
            if (booking == null && !regCleanPass.isEmpty()) {
                booking = bookingRepository.findAll().stream()
                        .filter(b -> b.getBookingNumber() != null && b.getBookingNumber().equalsIgnoreCase(regCleanPass)
                                  && (savedReg.getPropertyId() == null || b.getPropertyId() == null || b.getPropertyId().equals(savedReg.getPropertyId())))
                        .findFirst().orElse(null);
            }

            if (booking == null) {
                List<Booking> candidates = bookingRepository.findAll().stream()
                        .filter(b -> b.getBookingNumber() == null || !b.getBookingNumber().contains("/"))
                        .filter(b -> savedReg.getPropertyId() == null || b.getPropertyId() == null || b.getPropertyId().equals(savedReg.getPropertyId()))
                        .filter(b -> (b.getGuestRegistrationId() != null && b.getGuestRegistrationId().equals(id))
                                  || (reg.getGuestName() != null && b.getGuestName() != null && reg.getGuestName().trim().equalsIgnoreCase(b.getGuestName().trim()) && reg.getCheckInDate() != null && b.getCheckInDate() != null && reg.getCheckInDate().equals(b.getCheckInDate())))
                        .sorted((a, b) -> {
                            boolean aIsReal = a.getBookingNumber() != null && (a.getBookingNumber().startsWith("D-789") || (!a.getBookingNumber().startsWith("D-10") && !a.getBookingNumber().startsWith("D-11")));
                            boolean bIsReal = b.getBookingNumber() != null && (b.getBookingNumber().startsWith("D-789") || (!b.getBookingNumber().startsWith("D-10") && !b.getBookingNumber().startsWith("D-11")));
                            if (aIsReal && !bIsReal) return -1;
                            if (!aIsReal && bIsReal) return 1;
                            return (int) (b.getId() - a.getId());
                        })
                        .toList();
                if (!candidates.isEmpty()) {
                    booking = candidates.get(0);
                }
            }
            if (booking == null) {
                booking = new Booking();
                booking.setStatus("Confirmed");
                booking.setPropertyId(savedReg.getPropertyId() != null ? savedReg.getPropertyId() : 1L);
                booking.setCheckInDate(savedReg.getCheckInDate());
                booking.setCheckOutDate(savedReg.getCheckOutDate());
                booking.setNumberOfNights(savedReg.getNumberOfNights());
                booking.setGuestName(savedReg.getGuestName());
            } else if (savedReg.getPropertyId() != null && (booking.getPropertyId() == null || !booking.getPropertyId().equals(savedReg.getPropertyId()))) {
                booking.setPropertyId(savedReg.getPropertyId());
            }

            booking.setGuestRegistrationId(id);

            if (details.containsKey("roomType")) {
                String rt = (String) details.get("roomType");
                if (rt != null && !rt.trim().isEmpty()) {
                    booking.setRoomType(rt);
                }
            }
            if (details.containsKey("room") && details.get("room") != null) {
                String rm = String.valueOf(details.get("room")).trim();
                if (!rm.isEmpty() && !"Unallocated".equalsIgnoreCase(rm) && !"N/A".equalsIgnoreCase(rm)) {
                    booking.setRoomNumber(rm);
                }
            }
            if (details.containsKey("roomNumber") && details.get("roomNumber") != null) {
                String rm = String.valueOf(details.get("roomNumber")).trim();
                if (!rm.isEmpty() && !"Unallocated".equalsIgnoreCase(rm) && !"N/A".equalsIgnoreCase(rm)) {
                    booking.setRoomNumber(rm);
                }
            }
            if (details.containsKey("allocatedRooms") && details.get("allocatedRooms") != null) {
                try {
                    Object ar = details.get("allocatedRooms");
                    if (ar instanceof java.util.List) {
                        java.util.List<?> list = (java.util.List<?>) ar;
                        java.util.List<String> rList = new java.util.ArrayList<>();
                        for (Object item : list) {
                            if (item instanceof java.util.Map) {
                                Object rn = ((java.util.Map<?, ?>) item).get("roomNumber");
                                if (rn != null && !String.valueOf(rn).trim().isEmpty()) {
                                    rList.add(String.valueOf(rn).trim());
                                }
                            }
                        }
                        if (!rList.isEmpty()) {
                            booking.setRoomNumber(String.join(", ", rList));
                        }
                    }
                } catch (Exception ignored) {}
            }
            if (details.containsKey("bookingType")) {
                booking.setBookingType((String) details.get("bookingType"));
            }
            if (details.containsKey("bookingNumber")) {
                String newBNum = (String) details.get("bookingNumber");
                // Do not overwrite real reservation numbers (e.g. D-78920xx) with synthetic D-1xxx draft numbers
                if (newBNum != null && !newBNum.trim().isEmpty()) {
                    boolean existingIsReal = booking.getBookingNumber() != null && !booking.getBookingNumber().startsWith("D-10") && !booking.getBookingNumber().startsWith("D-11");
                    boolean incomingIsSynthetic = newBNum.startsWith("D-10") || newBNum.startsWith("D-11");
                    if (!existingIsReal || !incomingIsSynthetic) {
                        booking.setBookingNumber(newBNum);
                    }
                }
            }
            if (details.containsKey("boardBasis")) {
                booking.setBoardBasis((String) details.get("boardBasis"));
            }
            if (details.containsKey("remarks")) {
                booking.setRemarks((String) details.get("remarks"));
            }
            if (details.containsKey("amount")) {
                Object amountVal = details.get("amount");
                if (amountVal instanceof Number) {
                    booking.setTotalAmount(((Number) amountVal).doubleValue());
                } else if (amountVal instanceof String) {
                    booking.setTotalAmount(Double.parseDouble((String) amountVal));
                }
            }
            if (details.containsKey("currency") && details.get("currency") != null) {
                booking.setCurrency((String) details.get("currency"));
            }
            if (details.containsKey("exchangeRate") && details.get("exchangeRate") != null) {
                booking.setExchangeRate(String.valueOf(details.get("exchangeRate")));
            }
            if (details.containsKey("unitPrice") && details.get("unitPrice") != null) {
                Object up = details.get("unitPrice");
                if (up instanceof Number) booking.setUnitPrice(((Number) up).doubleValue());
                else if (up instanceof String && !((String) up).trim().isEmpty()) booking.setUnitPrice(Double.parseDouble((String) up));
            }
            if (details.containsKey("roomPrices") && details.get("roomPrices") != null) {
                booking.setRoomPrices(String.valueOf(details.get("roomPrices")));
            }
            if (details.containsKey("guestName") && details.get("guestName") != null) {
                booking.setGuestName((String) details.get("guestName"));
            }
            if (details.containsKey("checkInDate") && details.get("checkInDate") != null) {
                booking.setCheckInDate(LocalDate.parse((String) details.get("checkInDate")));
            }
            if (details.containsKey("checkOutDate") && details.get("checkOutDate") != null) {
                booking.setCheckOutDate(LocalDate.parse((String) details.get("checkOutDate")));
            }
            if (details.containsKey("numberOfNights") && details.get("numberOfNights") != null) {
                booking.setNumberOfNights(Integer.parseInt(String.valueOf(details.get("numberOfNights"))));
            }
            if (details.containsKey("showExchangeRateOnBill") && details.get("showExchangeRateOnBill") != null) {
                Object val = details.get("showExchangeRateOnBill");
                if (val instanceof Boolean) {
                    booking.setShowExchangeRateOnBill((Boolean) val);
                } else {
                    booking.setShowExchangeRateOnBill(Boolean.parseBoolean(String.valueOf(val)));
                }
            }

            bookingRepository.save(booking);

            // Automatic Room Status Release/Update based on Registration Status
            String regStatus = savedReg.getRegistrationStatus();
            String allocatedRoomNumber = booking.getRoomNumber();
            if (allocatedRoomNumber != null && !allocatedRoomNumber.trim().isEmpty()) {
                Long regPropId = reg.getPropertyId() != null ? reg.getPropertyId() : 1L;
                roomRepository.findByRoomNumberAndPropertyId(allocatedRoomNumber.trim(), regPropId).ifPresent(room -> {
                    if ("CheckedOut".equalsIgnoreCase(regStatus) || "Cancelled".equalsIgnoreCase(regStatus)) {
                        room.setStatus("Available");
                        roomRepository.save(room);
                    } else if ("CheckedIn".equalsIgnoreCase(regStatus)) {
                        room.setStatus("Occupied");
                        roomRepository.save(room);
                    }
                });
            }

            webSocketHandler.broadcast("update");
            return savedReg;
        });
    }

    public void hideByPaymentMethod(String method, boolean hide) {
        List<Booking> bookingsWithMethod = bookingRepository.findAll().stream()
                .filter(b -> {
                    List<Payment> payments = paymentRepository.findByBookingId(b.getId());
                    return payments.stream().anyMatch(p -> method.equalsIgnoreCase(p.getPaymentMethod()));
                })
                .toList();
                
        List<Long> regIds = bookingsWithMethod.stream()
                .map(Booking::getGuestRegistrationId)
                .filter(java.util.Objects::nonNull)
                .toList();
                
        guestRegistrationRepository.findAllById(regIds).forEach(reg -> {
            reg.setHiddenFromFrontOffice(hide);
            guestRegistrationRepository.save(reg);
        });
        
        webSocketHandler.broadcast("update");
    }

    public void hideAllRegistrations(boolean hide) {
        guestRegistrationRepository.findAll().forEach(reg -> {
            reg.setHiddenFromFrontOffice(hide);
            guestRegistrationRepository.save(reg);
        });
        webSocketHandler.broadcast("update");
    }

    public Optional<Map<String, Object>> findReservationForPublicCheckIn(String bookingNumber, String passportNumber) {
        if (bookingNumber != null && !bookingNumber.trim().isEmpty()) {
            String trimmedNum = bookingNumber.trim();
            
            // 1. Try exact case-insensitive match first (e.g. D-4562358 or W-4562358)
            Optional<Booking> bookingOpt = bookingRepository.findByBookingNumber(trimmedNum);
            if (bookingOpt.isEmpty()) {
                bookingOpt = bookingRepository.findAll().stream()
                    .filter(b -> b.getBookingNumber() != null && b.getBookingNumber().equalsIgnoreCase(trimmedNum))
                    .findFirst();
            }

            // 2. Smart fallback: If exact prefix didn't match, search by numeric part (e.g. 4562358)
            if (bookingOpt.isEmpty()) {
                String numericPart = trimmedNum.replaceAll("^[A-Za-z]+-?", "").trim();
                if (!numericPart.isEmpty()) {
                    bookingOpt = bookingRepository.findAll().stream()
                        .filter(b -> {
                            if (b.getBookingNumber() == null) return false;
                            String bNum = b.getBookingNumber();
                            String bNumeric = bNum.replaceAll("^[A-Za-z]+-?", "").trim();
                            return bNum.equalsIgnoreCase(trimmedNum) 
                                || bNum.endsWith(numericPart) 
                                || bNumeric.equalsIgnoreCase(numericPart);
                        })
                        .findFirst();
                }
            }

            if (bookingOpt.isPresent()) {
                Booking booking = bookingOpt.get();
                GuestRegistration reg = null;
                if (booking.getGuestRegistrationId() != null) {
                    reg = guestRegistrationRepository.findById(booking.getGuestRegistrationId()).orElse(null);
                }
                
                // Ensure email & country are synced if available on booking
                if (reg != null && (reg.getEmail() == null || reg.getEmail().trim().isEmpty()) && booking.getEmail() != null && !booking.getEmail().trim().isEmpty()) {
                    reg.setEmail(booking.getEmail());
                }

                Map<String, Object> result = new java.util.HashMap<>();
                result.put("booking", booking);
                if (reg != null) {
                    result.put("registration", reg);
                }
                return Optional.of(result);
            }
        } else if (passportNumber != null && !passportNumber.trim().isEmpty()) {
            List<GuestRegistration> registrations = guestRegistrationRepository.findAll().stream()
                .filter(reg -> reg.getPassportNumber() != null && reg.getPassportNumber().equalsIgnoreCase(passportNumber.trim()))
                .toList();
            if (!registrations.isEmpty()) {
                GuestRegistration latestReg = registrations.get(registrations.size() - 1);
                Optional<Booking> bookingOpt = bookingRepository.findAll().stream()
                    .filter(b -> b.getGuestRegistrationId() != null && b.getGuestRegistrationId().equals(latestReg.getId()))
                    .findFirst();
                Map<String, Object> result = new java.util.HashMap<>();
                result.put("registration", latestReg);
                bookingOpt.ifPresent(b -> result.put("booking", b));
                return Optional.of(result);
            }
        }
        return Optional.empty();
    }

    @org.springframework.transaction.annotation.Transactional
    public void deleteRegistration(Long id) {
        List<Booking> bookings = bookingRepository.findByGuestRegistrationId(id);
        if (bookings != null && !bookings.isEmpty()) {
            for (Booking booking : bookings) {
                List<Payment> payments = paymentRepository.findByBookingId(booking.getId());
                if (payments != null) {
                    paymentRepository.deleteAll(payments);
                }
                bookingRepository.delete(booking);
            }
        }
        guestRegistrationRepository.deleteById(id);
        webSocketHandler.broadcast("update");
    }
}
