package com.serenevilla.pms.controller;

import com.serenevilla.pms.model.DeleteRequest;
import com.serenevilla.pms.repository.DeleteRequestRepository;
import com.serenevilla.pms.service.GuestRegistrationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/delete-requests")
@CrossOrigin(origins = "*")
public class DeleteRequestController {

    @Autowired
    private DeleteRequestRepository deleteRequestRepository;

    @Autowired
    private GuestRegistrationService guestRegistrationService;

    @Autowired
    private com.serenevilla.pms.repository.BookingRepository bookingRepository;

    @Autowired
    private com.serenevilla.pms.repository.PaymentRepository paymentRepository;

    @Autowired
    private com.serenevilla.pms.repository.ReceiptRepository receiptRepository;

    // Get all delete requests
    @GetMapping
    public ResponseEntity<List<DeleteRequest>> getAllDeleteRequests(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "propertyId", required = false) Long propertyId) {
        if (propertyId != null) {
            if (status != null && !status.trim().isEmpty()) {
                return ResponseEntity.ok(deleteRequestRepository.findByPropertyIdAndStatusOrderByRequestedAtDesc(propertyId, status.toUpperCase()));
            }
            return ResponseEntity.ok(deleteRequestRepository.findByPropertyIdOrderByRequestedAtDesc(propertyId));
        }
        if (status != null && !status.trim().isEmpty()) {
            return ResponseEntity.ok(deleteRequestRepository.findByStatusOrderByRequestedAtDesc(status.toUpperCase()));
        }
        return ResponseEntity.ok(deleteRequestRepository.findAllByOrderByRequestedAtDesc());
    }

    // Submit new delete request (Front Office / Staff)
    @PostMapping
    public ResponseEntity<?> createDeleteRequest(@RequestBody DeleteRequest request) {
        try {
            if (request.getReason() == null || request.getReason().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "A reason for deletion is required"));
            }
            request.setStatus("PENDING");
            request.setRequestedAt(LocalDateTime.now());
            DeleteRequest saved = deleteRequestRepository.save(request);
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body(Map.of("message", e.getMessage()));
        }
    }

    // Approve delete request (Admin Only) -> Cascades delete to registration/booking
    @PutMapping("/{id}/approve")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyAuthority('ADMIN', 'ROLE_ADMIN', 'SUPER_ADMIN', 'ROLE_SUPER_ADMIN', 'MANAGER', 'ROLE_MANAGER')")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> approveDeleteRequest(
            @PathVariable(name = "id") Long id,
            @RequestParam(name = "approvedBy", defaultValue = "Admin") String approvedBy) {
        return deleteRequestRepository.findById(id).map(req -> {
            try {
                java.util.Set<Long> bookingIdsToClean = new java.util.HashSet<>();
                if (req.getBookingId() != null) bookingIdsToClean.add(req.getBookingId());
                if (req.getRegistrationId() != null) {
                    List<com.serenevilla.pms.model.Booking> regBookings = bookingRepository.findByGuestRegistrationId(req.getRegistrationId());
                    if (regBookings != null) {
                        for (com.serenevilla.pms.model.Booking b : regBookings) {
                            bookingIdsToClean.add(b.getId());
                        }
                    }
                }

                for (Long bId : bookingIdsToClean) {
                    List<com.serenevilla.pms.model.Payment> payments = paymentRepository.findByBookingId(bId);
                    if (payments != null && !payments.isEmpty()) {
                        boolean hasAccepted = payments.stream()
                                .anyMatch(p -> p.getAccountantTransferStatus() == com.serenevilla.pms.model.AccountantTransferStatus.ACCEPTED);
                        if (hasAccepted) {
                            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                                    .body(Map.of("message", "Cannot delete booking: associated payment has already been accepted by the Accountant"));
                        }
                    }
                }

                for (Long bId : bookingIdsToClean) {
                    List<com.serenevilla.pms.model.Payment> payments = paymentRepository.findByBookingId(bId);
                    if (payments != null && !payments.isEmpty()) {
                        for (com.serenevilla.pms.model.Payment p : payments) {
                            receiptRepository.findByPaymentId(p.getId()).ifPresent(receiptRepository::delete);
                        }
                        paymentRepository.deleteAll(payments);
                    }
                    if (bookingRepository.existsById(bId)) {
                        bookingRepository.deleteById(bId);
                    }
                }

                // Delete actual registration if present
                if (req.getRegistrationId() != null) {
                    try {
                        guestRegistrationService.deleteRegistration(req.getRegistrationId());
                    } catch (Exception ex) {
                        System.err.println("Warning: Target registration already deleted or not found: " + ex.getMessage());
                    }
                }

                req.setStatus("APPROVED");
                req.setApprovedBy(approvedBy);
                req.setApprovedAt(LocalDateTime.now());
                DeleteRequest updated = deleteRequestRepository.save(req);
                return ResponseEntity.ok(updated);
            } catch (Exception e) {
                e.printStackTrace();
                return ResponseEntity.internalServerError().body(Map.of("message", "Error approving deletion: " + e.getMessage()));
            }
        }).orElse(ResponseEntity.notFound().build());
    }

    // Reject delete request (Admin Only)
    @PutMapping("/{id}/reject")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyAuthority('ADMIN', 'ROLE_ADMIN', 'SUPER_ADMIN', 'ROLE_SUPER_ADMIN', 'MANAGER', 'ROLE_MANAGER')")
    public ResponseEntity<?> rejectDeleteRequest(
            @PathVariable(name = "id") Long id,
            @RequestParam(name = "rejectedBy", defaultValue = "Admin") String rejectedBy) {
        return deleteRequestRepository.findById(id).map(req -> {
            req.setStatus("REJECTED");
            req.setApprovedBy(rejectedBy);
            req.setApprovedAt(LocalDateTime.now());
            DeleteRequest updated = deleteRequestRepository.save(req);
            return ResponseEntity.ok(updated);
        }).orElse(ResponseEntity.notFound().build());
    }

    // Delete single delete request
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteRequest(@PathVariable(name = "id") Long id) {
        deleteRequestRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Delete request removed"));
    }

    // Clear all delete requests (Admin Only)
    @DeleteMapping("/clear-all")
    public ResponseEntity<?> clearAllDeleteRequests(@RequestParam(name = "propertyId", required = false) Long propertyId) {
        if (propertyId != null) {
            List<DeleteRequest> list = deleteRequestRepository.findByPropertyIdOrderByRequestedAtDesc(propertyId);
            deleteRequestRepository.deleteAll(list);
        } else {
            deleteRequestRepository.deleteAll();
        }
        return ResponseEntity.ok(Map.of("message", "All delete requests cleared successfully"));
    }
}
