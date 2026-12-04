package com.serenevilla.pms.controller;

import com.serenevilla.pms.handler.RegistrationWebSocketHandler;
import com.serenevilla.pms.model.ExchangeRate;
import com.serenevilla.pms.model.Payment;
import com.serenevilla.pms.repository.ExchangeRateRepository;
import com.serenevilla.pms.repository.PaymentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = "*")
public class PaymentController {

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private ExchangeRateRepository exchangeRateRepository;

    @Autowired
    private com.serenevilla.pms.repository.BookingRepository bookingRepository;

    @Autowired
    private com.serenevilla.pms.repository.GuestRegistrationRepository guestRegistrationRepository;

    @Autowired
    private com.serenevilla.pms.service.ReceiptService receiptService;

    @Autowired(required = false)
    private RegistrationWebSocketHandler webSocketHandler;

    private void syncBookingAndRegistrationStatus(Long bookingId, Long guestRegistrationId, boolean isFullOrFinal) {
        try {
            Long targetBookingId = bookingId;
            if (targetBookingId == null && guestRegistrationId != null) {
                List<com.serenevilla.pms.model.Booking> bList = bookingRepository.findByGuestRegistrationId(guestRegistrationId);
                if (bList != null && !bList.isEmpty()) {
                    targetBookingId = bList.get(0).getId();
                }
            }

            if (targetBookingId != null) {
                bookingRepository.findById(targetBookingId).ifPresent(b -> {
                    List<Payment> pList = paymentRepository.findByBookingId(b.getId());
                    double totalPaid = 0.0;
                    String bCurr = b.getCurrency() != null ? b.getCurrency().toUpperCase() : "USD";
                    double exRate = 1.0;
                    try {
                        if (b.getExchangeRate() != null && !b.getExchangeRate().trim().isEmpty()) {
                            exRate = Double.parseDouble(b.getExchangeRate().trim());
                        }
                    } catch (Exception ignored) {}

                    if (pList != null) {
                        for (Payment p : pList) {
                            if (p.getBaseEquivalentAmount() != null && p.getBaseEquivalentAmount() > 0) {
                                totalPaid += p.getBaseEquivalentAmount();
                                continue;
                            }
                            String pCurr = p.getCurrencyCode() != null ? p.getCurrencyCode() : (p.getCurrency() != null ? p.getCurrency() : bCurr);
                            double pAmt = p.getAmountInCurrency() > 0 ? p.getAmountInCurrency() : (p.getAmount() != null ? p.getAmount() : 0.0);
                            double pLkr = p.getConvertedAmountLkr() != null && p.getConvertedAmountLkr() > 0 ? p.getConvertedAmountLkr() : p.getAmountLkr();
                            double pExRate = p.getExchangeRate() > 0 ? p.getExchangeRate() : exRate;

                            double converted = pAmt;
                            if (pCurr.equalsIgnoreCase(bCurr)) {
                                converted = pAmt;
                            } else if ("LKR".equalsIgnoreCase(bCurr)) {
                                converted = pLkr > 0 ? pLkr : (pAmt * pExRate);
                            } else {
                                if (pExRate > 0) converted = (pLkr > 0 ? pLkr : pAmt) / pExRate;
                            }
                            totalPaid += converted;
                        }
                    }

                    double totalTarget = b.getTotalAmount() != null ? b.getTotalAmount() : 0.0;
                    String newStatus = "Unpaid";
                    if (totalTarget > 0 ? (totalPaid >= (totalTarget - 0.01)) : isFullOrFinal) {
                        newStatus = "Paid";
                    } else if (totalPaid > 0) {
                        newStatus = "Paid Advance";
                    }

                    b.setPaymentStatus(newStatus);
                    bookingRepository.save(b);

                    Long regId = b.getGuestRegistrationId() != null ? b.getGuestRegistrationId() : guestRegistrationId;
                    if (regId != null) {
                        final String finalStatus = newStatus;
                        guestRegistrationRepository.findById(regId).ifPresent(reg -> {
                            reg.setPaymentStatus(finalStatus);
                            guestRegistrationRepository.save(reg);
                        });
                    }
                });
            } else if (guestRegistrationId != null) {
                guestRegistrationRepository.findById(guestRegistrationId).ifPresent(reg -> {
                    String newStatus = isFullOrFinal ? "Paid" : "Paid Advance";
                    reg.setPaymentStatus(newStatus);
                    guestRegistrationRepository.save(reg);
                });
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void enforcePropertyId(Payment payment) {
        if (payment == null) return;
        Long propId = null;
        if (payment.getBookingId() != null) {
            propId = bookingRepository.findById(payment.getBookingId())
                    .map(com.serenevilla.pms.model.Booking::getPropertyId)
                    .orElse(null);
        }
        if (propId == null && payment.getGuestRegistrationId() != null) {
            propId = guestRegistrationRepository.findById(payment.getGuestRegistrationId())
                    .map(com.serenevilla.pms.model.GuestRegistration::getPropertyId)
                    .orElse(null);
        }
        if (propId != null) {
            payment.setPropertyId(propId);
        } else if (payment.getPropertyId() == null) {
            payment.setPropertyId(1L);
        }
    }

    @PostMapping
    public ResponseEntity<?> recordPayment(@RequestBody Payment payment) {
        if (payment.getAccountantTransferStatus() == null) {
            payment.setAccountantTransferStatus(com.serenevilla.pms.model.AccountantTransferStatus.NONE);
        }
        enforcePropertyId(payment);
        String pCurr = payment.getCurrency() != null ? payment.getCurrency().trim().toUpperCase() : "LKR";
        // Compute LKR equivalent at standard rate or custom rate
        double rate = 1.0;
        if (!"LKR".equalsIgnoreCase(pCurr)) {
            rate = exchangeRateRepository.findByCurrencyCode(pCurr)
                    .map(ExchangeRate::getRate)
                    .orElse(payment.getExchangeRate());
            if (rate <= 1.0) {
                return ResponseEntity.badRequest().body(Map.of("message", "Valid exchange rate (> 1.0) is required for foreign currency"));
            }
        }
        payment.setExchangeRate(rate);
        double lkrAmt = "LKR".equalsIgnoreCase(pCurr) ? payment.getAmountInCurrency() : (payment.getAmountInCurrency() * rate);
        payment.setAmountLkr(lkrAmt);
        payment.setConvertedAmountLkr(lkrAmt);
        if (payment.getBaseEquivalentAmount() == null && payment.getBookingId() != null) {
            final double finalRate = rate;
            bookingRepository.findById(payment.getBookingId()).ifPresent(b -> {
                String bCurr = b.getCurrency() != null ? b.getCurrency().trim().toUpperCase() : "USD";
                double baseEq = pCurr.equalsIgnoreCase(bCurr)
                        ? payment.getAmountInCurrency()
                        : ("LKR".equalsIgnoreCase(bCurr) ? lkrAmt : (finalRate > 0 ? lkrAmt / finalRate : payment.getAmountInCurrency()));
                payment.setBaseEquivalentAmount(baseEq);
            });
        }
        Payment saved = paymentRepository.save(payment);

        if (saved.getReceiptNumber() == null || saved.getReceiptNumber().trim().isEmpty() || saved.getReceiptNumber().startsWith("REC-") || !saved.getReceiptNumber().matches("^\\d{2}-\\d{3,}$")) {
            try {
                com.serenevilla.pms.model.Receipt r = receiptService.getOrCreateAdvanceReceipt(saved);
                if (r != null && r.getReceiptNumber() != null) {
                    saved.setReceiptNumber(r.getReceiptNumber());
                }
            } catch (Exception e) {
                System.err.println("Note: receipt generation on record payment: " + e.getMessage());
            }
        }
        
        boolean isFinal = "FINAL".equalsIgnoreCase(saved.getPaymentType()) || !Boolean.TRUE.equals(saved.getIsAdvancePayment());
        syncBookingAndRegistrationStatus(saved.getBookingId(), saved.getGuestRegistrationId(), isFinal);

        if (webSocketHandler != null) {
            webSocketHandler.broadcast("update");
        }
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/split")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> createSplitPayment(@RequestBody com.serenevilla.pms.dto.SplitPaymentRequestDTO request) {
        if (request == null || request.getBookingId() == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "bookingId is required"));
        }
        if (request.getSplits() == null || request.getSplits().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "At least one payment split is required"));
        }

        com.serenevilla.pms.model.Booking booking = bookingRepository.findById(request.getBookingId())
                .orElse(null);
        if (booking == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Booking not found"));
        }

        double totalSplitInCurrency = 0.0;
        for (com.serenevilla.pms.dto.SplitPaymentRequestDTO.SplitItemDTO item : request.getSplits()) {
            if (item.getAmountInCurrency() == null || item.getAmountInCurrency() <= 0) {
                return ResponseEntity.badRequest().body(Map.of("message", "Each split payment amount must be greater than 0"));
            }
            if (item.getPaymentMethod() == null || item.getPaymentMethod().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Each split item must specify a paymentMethod"));
            }
            totalSplitInCurrency += item.getAmountInCurrency();
        }

        String splitGroupId = java.util.UUID.randomUUID().toString();
        boolean isFinalType = "FINAL".equalsIgnoreCase(request.getPaymentType());
        String currency = request.getCurrency() != null && !request.getCurrency().trim().isEmpty()
                ? request.getCurrency().trim().toUpperCase()
                : (booking.getCurrency() != null ? booking.getCurrency().toUpperCase() : "USD");
        String bCurr = booking.getCurrency() != null ? booking.getCurrency().trim().toUpperCase() : "USD";
        double exRate = (request.getExchangeRate() != null && request.getExchangeRate() > 0)
                ? request.getExchangeRate()
                : 0.0;
        if (exRate <= 0 && booking.getExchangeRate() != null && !booking.getExchangeRate().trim().isEmpty()) {
            try {
                double bRate = Double.parseDouble(booking.getExchangeRate().trim());
                if (bRate > 0) exRate = bRate;
            } catch (Exception ignored) {}
        }
        if (exRate <= 0) {
            if ("LKR".equalsIgnoreCase(currency) && "LKR".equalsIgnoreCase(bCurr)) {
                exRate = 1.0;
            } else {
                return ResponseEntity.badRequest().body(Map.of("message", "Exchange rate is required for foreign currency conversion"));
            }
        }
        if (!"LKR".equalsIgnoreCase(currency) && exRate <= 1.0) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid exchange rate (> 1.0) is required for foreign currency"));
        }
        java.time.LocalDate payDate = request.getPaymentDate() != null ? request.getPaymentDate() : java.time.LocalDate.now();
        LocalDateTime now = LocalDateTime.now();
        Long enforcedPropertyId = booking.getPropertyId() != null ? booking.getPropertyId() : 1L;
        Long regId = request.getGuestRegistrationId() != null ? request.getGuestRegistrationId() : booking.getGuestRegistrationId();

        List<Payment> savedPayments = new java.util.ArrayList<>();
        List<String> receiptNumbers = new java.util.ArrayList<>();

        for (int i = 0; i < request.getSplits().size(); i++) {
            com.serenevilla.pms.dto.SplitPaymentRequestDTO.SplitItemDTO item = request.getSplits().get(i);
            Payment p = new Payment();
            p.setPropertyId(enforcedPropertyId);
            p.setBookingId(booking.getId());
            p.setGuestRegistrationId(regId);
            p.setSplitGroupId(splitGroupId);
            p.setIsSplitPayment(true);
            p.setPaymentMethod(item.getPaymentMethod().trim());
            p.setPaymentType(isFinalType ? "FINAL" : "ADVANCE");
            p.setAdvancePayment(!isFinalType);
            p.setAccountantTransferStatus(com.serenevilla.pms.model.AccountantTransferStatus.NONE);
            p.setCurrency(currency);
            p.setCurrencyCode(currency);
            p.setExchangeRate(exRate);
            p.setAmountInCurrency(item.getAmountInCurrency());
            p.setAmount(item.getAmountInCurrency());
            double lkrAmt = "LKR".equalsIgnoreCase(currency)
                    ? item.getAmountInCurrency()
                    : (item.getAmountInCurrency() * exRate);
            double baseEqAmt = currency.equalsIgnoreCase(bCurr)
                    ? item.getAmountInCurrency()
                    : ("LKR".equalsIgnoreCase(bCurr) ? lkrAmt : (exRate > 0 ? lkrAmt / exRate : item.getAmountInCurrency()));
            p.setBaseEquivalentAmount(baseEqAmt);
            p.setAmountLkr(lkrAmt);
            p.setConvertedAmountLkr(lkrAmt);
            p.setPaymentDate(payDate);
            p.setCreatedAt(now);
            p.setCreatedBy(request.getCreatedBy() != null ? request.getCreatedBy() : "Front Office");
            p.setReferenceNumber(item.getReferenceNumber());

            StringBuilder remarksBuilder = new StringBuilder();
            if (request.getRemarks() != null && !request.getRemarks().trim().isEmpty()) {
                remarksBuilder.append(request.getRemarks().trim()).append(" ");
            }
            if (item.getCardFee() != null && item.getCardFee() > 0) {
                remarksBuilder.append(String.format("[Bank Charges: %.2f] ", item.getCardFee()));
            }
            if (i == 0 && request.getOtherCharges() != null && request.getOtherCharges() > 0) {
                remarksBuilder.append(String.format("[Other Charges: %.2f] ", request.getOtherCharges()));
            }
            p.setRemarks(remarksBuilder.toString().trim());

            Payment saved = paymentRepository.save(p);

            try {
                com.serenevilla.pms.model.Receipt r = receiptService.getOrCreateAdvanceReceipt(saved);
                if (r != null && r.getReceiptNumber() != null) {
                    saved.setReceiptNumber(r.getReceiptNumber());
                    receiptNumbers.add(r.getReceiptNumber());
                }
            } catch (Exception e) {
                System.err.println("Note: split receipt generation: " + e.getMessage());
            }
            savedPayments.add(saved);
        }

        syncBookingAndRegistrationStatus(booking.getId(), regId, isFinalType);

        if (webSocketHandler != null) {
            webSocketHandler.broadcast("update");
        }
        return ResponseEntity.ok(Map.of(
                "splitGroupId", splitGroupId,
                "receiptNumbers", receiptNumbers,
                "receiptNumber", !receiptNumbers.isEmpty() ? receiptNumbers.get(0) : "",
                "totalSplitInCurrency", totalSplitInCurrency,
                "payments", savedPayments
        ));
    }

    @GetMapping("/booking/{bookingId}")
    public ResponseEntity<List<Payment>> getPaymentsByBooking(
            @PathVariable(name = "bookingId") Long bookingId,
            @RequestParam(name = "role", required = false, defaultValue = "FRONT_OFFICER") String role) {
        List<Payment> list = paymentRepository.findByBookingId(bookingId);
        if ("FRONT_OFFICER".equalsIgnoreCase(role)) {
            list = list.stream()
                    .filter(p -> p.getIsHiddenFromFrontOffice() == null || !p.getIsHiddenFromFrontOffice())
                    .collect(java.util.stream.Collectors.toList());
        }
        return ResponseEntity.ok(list);
    }

    @PostMapping("/advance")
    public ResponseEntity<?> createAdvancePayment(@RequestBody Payment payment) {
        boolean isFinalType = "FINAL".equalsIgnoreCase(payment.getPaymentType()) || Boolean.FALSE.equals(payment.getIsAdvancePayment());
        if (isFinalType) {
            payment.setAdvancePayment(false);
            payment.setPaymentType("FINAL");
        } else {
            payment.setAdvancePayment(true);
            payment.setPaymentType("ADVANCE");
        }
        if (payment.getAccountantTransferStatus() == null) {
            payment.setAccountantTransferStatus(com.serenevilla.pms.model.AccountantTransferStatus.NONE);
        }
        
        // Sync duplicate fields
        if (payment.getAmount() == 0 && payment.getAmountInCurrency() != 0) {
            payment.setAmount(payment.getAmountInCurrency());
        } else if (payment.getAmount() != 0 && payment.getAmountInCurrency() == 0) {
            payment.setAmountInCurrency(payment.getAmount());
        }
        
        if (payment.getCurrencyCode() == null && payment.getCurrency() != null) {
            payment.setCurrencyCode(payment.getCurrency());
        } else if (payment.getCurrencyCode() != null && payment.getCurrency() == null) {
            payment.setCurrency(payment.getCurrencyCode());
        }

        if (payment.getConvertedAmountLkr() == 0 && payment.getAmountLkr() != 0) {
            payment.setConvertedAmountLkr(payment.getAmountLkr());
        } else if (payment.getConvertedAmountLkr() != 0 && payment.getAmountLkr() == 0) {
            payment.setAmountLkr(payment.getConvertedAmountLkr());
        }

        if (payment.getSlipPath() == null && payment.getPaymentSlipUrl() != null) {
            payment.setSlipPath(payment.getPaymentSlipUrl());
        } else if (payment.getSlipPath() != null && payment.getPaymentSlipUrl() == null) {
            payment.setPaymentSlipUrl(payment.getSlipPath());
        }

        if (payment.getReferenceNumber() == null && payment.getReceiptNumber() != null) {
            payment.setReferenceNumber(payment.getReceiptNumber());
        }

        if (payment.getPaymentDate() == null) {
            payment.setPaymentDate(java.time.LocalDate.now());
        }
        if (payment.getCreatedAt() == null) {
            payment.setCreatedAt(java.time.LocalDateTime.now());
        }
        
        enforcePropertyId(payment);
        if (payment.getBookingId() != null) {
            com.serenevilla.pms.model.Booking b = bookingRepository.findById(payment.getBookingId()).orElse(null);
            if (b != null) {
                String bCurr = b.getCurrency() != null ? b.getCurrency().trim().toUpperCase() : "USD";
                String pCurr = payment.getCurrencyCode() != null ? payment.getCurrencyCode().trim().toUpperCase()
                        : (payment.getCurrency() != null ? payment.getCurrency().trim().toUpperCase() : bCurr);
                double pExRate = payment.getExchangeRate() > 0 ? payment.getExchangeRate() : 0.0;
                if (pExRate <= 0 && b.getExchangeRate() != null && !b.getExchangeRate().trim().isEmpty()) {
                    try {
                        double bRate = Double.parseDouble(b.getExchangeRate().trim());
                        if (bRate > 0) {
                            pExRate = bRate;
                            payment.setExchangeRate(pExRate);
                        }
                    } catch (Exception ignored) {}
                }
                if (pExRate <= 0 && (!"LKR".equalsIgnoreCase(pCurr) || !"LKR".equalsIgnoreCase(bCurr))) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Exchange rate is required for foreign currency conversion"));
                }
                if (!"LKR".equalsIgnoreCase(pCurr) && pExRate <= 1.0) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Valid exchange rate (> 1.0) is required for foreign currency"));
                }
                if (pExRate <= 0) {
                    pExRate = 1.0;
                    payment.setExchangeRate(1.0);
                }
                double pAmt = payment.getAmountInCurrency() > 0 ? payment.getAmountInCurrency() : (payment.getAmount() != null ? payment.getAmount() : 0.0);
                double computedLkr = "LKR".equalsIgnoreCase(pCurr) ? pAmt : (pAmt * pExRate);
                if (payment.getAmountLkr() <= 0) {
                    payment.setAmountLkr(computedLkr);
                }
                if (payment.getConvertedAmountLkr() == null || payment.getConvertedAmountLkr() <= 0) {
                    payment.setConvertedAmountLkr(computedLkr);
                }
                if (payment.getBaseEquivalentAmount() == null) {
                    double pLkr = payment.getConvertedAmountLkr() != null && payment.getConvertedAmountLkr() > 0 ? payment.getConvertedAmountLkr() : payment.getAmountLkr();
                    double baseEq = pCurr.equalsIgnoreCase(bCurr)
                            ? pAmt
                            : ("LKR".equalsIgnoreCase(bCurr) ? pLkr : (pExRate > 0 ? (pLkr > 0 ? pLkr : pAmt) / pExRate : pAmt));
                    payment.setBaseEquivalentAmount(baseEq);
                }
            }
        }
        Payment saved = paymentRepository.save(payment);

        // Auto-generate or link official MM-XXX advance receipt
        try {
            com.serenevilla.pms.model.Receipt r = receiptService.getOrCreateAdvanceReceipt(saved);
            saved.setReceiptNumber(r.getReceiptNumber());
        } catch (Exception e) {
            System.err.println("Note: advance receipt generation on payment creation: " + e.getMessage());
        }

        syncBookingAndRegistrationStatus(saved.getBookingId(), saved.getGuestRegistrationId(), isFinalType);

        if (webSocketHandler != null) {
            webSocketHandler.broadcast("update");
        }
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/advance/{bookingId}")
    public ResponseEntity<List<Payment>> getAdvancePayments(
            @PathVariable(name = "bookingId") Long bookingId,
            @RequestParam(name = "role", required = false, defaultValue = "FRONT_OFFICER") String role) {
        List<Payment> list = paymentRepository.findByBookingId(bookingId).stream()
                .filter(p -> "ADVANCE".equalsIgnoreCase(p.getPaymentType()) || p.isAdvancePayment())
                .collect(java.util.stream.Collectors.toList());
        if ("FRONT_OFFICER".equalsIgnoreCase(role)) {
            list = list.stream()
                    .filter(p -> p.getIsHiddenFromFrontOffice() == null || !p.getIsHiddenFromFrontOffice())
                    .collect(java.util.stream.Collectors.toList());
        }
        return ResponseEntity.ok(list);
    }

    @PutMapping("/rates")
    public ResponseEntity<ExchangeRate> updateExchangeRate(@RequestBody ExchangeRate rate) {
        ExchangeRate existing = exchangeRateRepository.findByCurrencyCode(rate.getCurrencyCode())
                .orElse(rate);
        existing.setRate(rate.getRate());
        existing.setUpdatedAt(LocalDateTime.now());
        return ResponseEntity.ok(exchangeRateRepository.save(existing));
    }

    @GetMapping("/rates")
    public ResponseEntity<List<ExchangeRate>> getRates() {
        return ResponseEntity.ok(exchangeRateRepository.findAll());
    }

    // Get all payments
    @GetMapping
    public ResponseEntity<List<Payment>> getAllPayments(@RequestParam(name = "propertyId", required = false) Long propertyId) {
        if (propertyId != null) {
            Map<Long, Long> bookingPropMap = bookingRepository.findAll().stream()
                    .filter(b -> b.getId() != null && b.getPropertyId() != null)
                    .collect(Collectors.toMap(com.serenevilla.pms.model.Booking::getId, com.serenevilla.pms.model.Booking::getPropertyId, (p1, p2) -> p1));
            return ResponseEntity.ok(paymentRepository.findAll().stream()
                    .filter(p -> {
                        Long pPropId = p.getPropertyId();
                        if (pPropId == null && p.getBookingId() != null) {
                            pPropId = bookingPropMap.get(p.getBookingId());
                        }
                        if (pPropId == null) pPropId = 1L;
                        return propertyId.equals(pPropId);
                    })
                    .collect(Collectors.toList()));
        }
        return ResponseEntity.ok(paymentRepository.findAll());
    }

    // Hide individual payment
    @PutMapping("/{id}/hide")
    public ResponseEntity<Payment> hidePayment(@PathVariable(name = "id") Long id) {
        return paymentRepository.findById(id).map(p -> {
            p.setIsHiddenFromFrontOffice(true);
            return ResponseEntity.ok(paymentRepository.save(p));
        }).orElse(ResponseEntity.notFound().build());
    }

    // Unhide individual payment
    @PutMapping("/{id}/unhide")
    public ResponseEntity<Payment> unhidePayment(@PathVariable(name = "id") Long id) {
        return paymentRepository.findById(id).map(p -> {
            p.setIsHiddenFromFrontOffice(false);
            return ResponseEntity.ok(paymentRepository.save(p));
        }).orElse(ResponseEntity.notFound().build());
    }

    // Bulk hide by method
    @PutMapping("/hide-by-method")
    public ResponseEntity<?> bulkHideByMethod(@RequestParam(name = "method") String method) {
        List<Payment> payments = paymentRepository.findAll();
        payments.stream()
                .filter(p -> method.equalsIgnoreCase(p.getPaymentMethod()))
                .forEach(p -> {
                    p.setIsHiddenFromFrontOffice(true);
                    paymentRepository.save(p);
                });
        return ResponseEntity.ok(java.util.Map.of("message", "All " + method + " payments hidden successfully"));
    }

    // Bulk unhide by method
    @PutMapping("/unhide-by-method")
    public ResponseEntity<?> bulkUnhideByMethod(@RequestParam(name = "method") String method) {
        List<Payment> payments = paymentRepository.findAll();
        payments.stream()
                .filter(p -> method.equalsIgnoreCase(p.getPaymentMethod()))
                .forEach(p -> {
                    p.setIsHiddenFromFrontOffice(false);
                    paymentRepository.save(p);
                });
        return ResponseEntity.ok(java.util.Map.of("message", "All " + method + " payments unhidden successfully"));
    }

    // Bulk hide all payments
    @PutMapping("/hide-all")
    public ResponseEntity<?> bulkHideAll() {
        List<Payment> payments = paymentRepository.findAll();
        payments.forEach(p -> {
            p.setIsHiddenFromFrontOffice(true);
            paymentRepository.save(p);
        });
        return ResponseEntity.ok(java.util.Map.of("message", "All payments hidden successfully"));
    }

    // Bulk unhide all payments
    @PutMapping("/unhide-all")
    public ResponseEntity<?> bulkUnhideAll() {
        List<Payment> payments = paymentRepository.findAll();
        payments.forEach(p -> {
            p.setIsHiddenFromFrontOffice(false);
            paymentRepository.save(p);
        });
        return ResponseEntity.ok(java.util.Map.of("message", "All payments unhidden successfully"));
    }
}
