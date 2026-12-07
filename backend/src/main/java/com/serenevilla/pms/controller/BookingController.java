package com.serenevilla.pms.controller;

import com.serenevilla.pms.model.Booking;
import com.serenevilla.pms.repository.BookingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@CrossOrigin(origins = "*")
public class BookingController {

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private com.serenevilla.pms.repository.GuestRegistrationRepository guestRegistrationRepository;

    public synchronized String generateNextBookingNumber(String prefix) {
        String pfx = (prefix != null && !prefix.trim().isEmpty()) ? prefix.trim() : "D-";
        long maxSuffix = 0;
        List<Booking> all = bookingRepository.findAll();
        for (Booking b : all) {
            if (b.getBookingNumber() != null && b.getBookingNumber().startsWith(pfx)) {
                String suffix = b.getBookingNumber().substring(pfx.length()).trim();
                if (suffix.matches("\\d+")) {
                    try {
                        long val = Long.parseLong(suffix);
                        if (val > maxSuffix) maxSuffix = val;
                    } catch (NumberFormatException ignored) {}
                }
            }
        }
        long nextNum = maxSuffix + 1;
        while (bookingRepository.existsByBookingNumber(pfx + nextNum)) {
            nextNum++;
        }
        return pfx + nextNum;
    }

    @GetMapping("/next-number")
    public ResponseEntity<?> getNextBookingNumber(@RequestParam(name = "prefix", defaultValue = "D-") String prefix) {
        return ResponseEntity.ok(java.util.Map.of("bookingNumber", generateNextBookingNumber(prefix)));
    }

    @PostMapping
    public ResponseEntity<?> createBooking(@RequestBody Booking booking) {
        if (booking.getBookingNumber() != null && !booking.getBookingNumber().trim().isEmpty()) {
            String bNum = booking.getBookingNumber().trim();
            boolean exists = bookingRepository.findAll().stream().anyMatch(b -> 
                b.getBookingNumber() != null && 
                b.getBookingNumber().trim().equalsIgnoreCase(bNum) &&
                (booking.getPropertyId() == null || b.getPropertyId() == null || b.getPropertyId().equals(booking.getPropertyId()))
            );
            if (exists) {
                return ResponseEntity.badRequest().body("Booking with number '" + bNum + "' already exists!");
            }
        }
        return ResponseEntity.ok(bookingRepository.save(booking));
    }

    @GetMapping
    public ResponseEntity<?> getBookings(@RequestParam(name = "propertyId", required = false) Long propertyId) {
        try {
            List<Booking> bookings;
            if (propertyId != null) {
                bookings = bookingRepository.findByPropertyId(propertyId);
            } else {
                bookings = bookingRepository.findAll();
            }
            return ResponseEntity.ok(bookings != null ? bookings : new java.util.ArrayList<>());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.ok(new java.util.ArrayList<>());
        }
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Booking> updateStatus(
            @PathVariable(name = "id") Long id,
            @RequestParam(name = "status") String status) {
        
        return bookingRepository.findById(id).map(b -> {
            b.setStatus(status);
            return ResponseEntity.ok(bookingRepository.save(b));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{bookingId}/payment-status")
    public ResponseEntity<Booking> updatePaymentStatus(
            @PathVariable(name = "bookingId") Long bookingId,
            @RequestParam(name = "paymentStatus") String paymentStatus) {
        
        return bookingRepository.findById(bookingId).map(b -> {
            b.setPaymentStatus(paymentStatus);
            Booking saved = bookingRepository.save(b);
            
            // Only update associated guest registration if it's the main booking (not a sub-booking with '/')
            boolean isSubBooking = b.getBookingNumber() != null && b.getBookingNumber().contains("/");
            if (!isSubBooking && b.getGuestRegistrationId() != null) {
                guestRegistrationRepository.findById(b.getGuestRegistrationId()).ifPresent(reg -> {
                    reg.setPaymentStatus(paymentStatus);
                    guestRegistrationRepository.save(reg);
                });
            }
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/create-extra")
    public ResponseEntity<?> createExtraBooking(@RequestBody Booking booking) {
        try {
            // Check if booking Number already exists for the same property
            if (booking.getBookingNumber() != null && !booking.getBookingNumber().trim().isEmpty()) {
                String bNum = booking.getBookingNumber().trim();
                boolean exists = bookingRepository.findAll().stream().anyMatch(b -> 
                    b.getBookingNumber() != null && 
                    b.getBookingNumber().trim().equalsIgnoreCase(bNum) &&
                    (booking.getPropertyId() == null || b.getPropertyId() == null || b.getPropertyId().equals(booking.getPropertyId()))
                );
                if (exists) {
                    return ResponseEntity.badRequest().body("Booking with number " + bNum + " already exists!");
                }
            }
            Booking saved = bookingRepository.save(booking);
            return ResponseEntity.ok(saved);
        } catch(Exception e) {
            return ResponseEntity.status(500).body(e.getMessage());
        }
    }
}
