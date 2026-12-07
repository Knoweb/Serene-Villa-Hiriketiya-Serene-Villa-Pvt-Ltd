package com.serenevilla.pms.controller;

import com.serenevilla.pms.handler.RegistrationWebSocketHandler;
import com.serenevilla.pms.model.AccountantTransferStatus;
import com.serenevilla.pms.model.Booking;
import com.serenevilla.pms.model.ChargeDeletionRequest;
import com.serenevilla.pms.model.Payment;
import com.serenevilla.pms.repository.BookingRepository;
import com.serenevilla.pms.repository.ChargeDeletionRequestRepository;
import com.serenevilla.pms.repository.PaymentRepository;
import com.serenevilla.pms.repository.ReceiptRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/charges")
@CrossOrigin(origins = "*")
public class ChargeDeletionController {

    @Autowired
    private ChargeDeletionRequestRepository chargeDeletionRequestRepository;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private ReceiptRepository receiptRepository;

    @Autowired(required = false)
    private RegistrationWebSocketHandler webSocketHandler;

    private ResponseEntity<?> validateAndCleanupPayments(Long bookingId) {
        if (bookingId == null) return null;
        List<Payment> payments = paymentRepository.findByBookingId(bookingId);
        if (payments != null && !payments.isEmpty()) {
            boolean hasAccepted = payments.stream()
                    .anyMatch(p -> p.getAccountantTransferStatus() == AccountantTransferStatus.ACCEPTED);
            if (hasAccepted) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(Map.of("message", "Cannot delete charge: associated payment has already been handed over and accepted by the Accountant"));
            }
            for (Payment p : payments) {
                receiptRepository.findByPaymentId(p.getId()).ifPresent(receiptRepository::delete);
            }
            paymentRepository.deleteAll(payments);
        }
        return null;
    }

    @PostMapping("/{bookingId}/delete-request")
    @Transactional
    public ResponseEntity<?> requestChargeDeletion(
            @PathVariable(name = "bookingId") Long bookingId,
            @RequestBody Map<String, Object> body) {
        Booking subBooking = bookingRepository.findById(bookingId).orElse(null);
        if (subBooking == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Charge sub-booking not found"));
        }

        String bNum = subBooking.getBookingNumber() != null ? subBooking.getBookingNumber() : "";
        String chargeType = bNum.contains("/1N") ? "EXTRA_NIGHT" : (bNum.contains("/1P") ? "EXTRA_PERSON" : "EXTRA_CHARGE");
        String role = body.get("role") != null ? body.get("role").toString() : "FRONT_OFFICER";
        String requestedBy = body.get("requestedBy") != null ? body.get("requestedBy").toString() : "Staff";
        String reason = body.get("reason") != null ? body.get("reason").toString().trim() : "";

        Long enforcedPropId = subBooking.getPropertyId() != null ? subBooking.getPropertyId() : 1L;

        if ("ADMIN".equalsIgnoreCase(role)) {
            ResponseEntity<?> blockRes = validateAndCleanupPayments(subBooking.getId());
            if (blockRes != null) return blockRes;

            ChargeDeletionRequest audit = new ChargeDeletionRequest();
            audit.setPropertyId(enforcedPropId);
            audit.setBookingId(subBooking.getId());
            audit.setRegistrationId(subBooking.getGuestRegistrationId());
            audit.setBookingRef(bNum);
            audit.setGuestName(subBooking.getGuestName());
            audit.setChargeType(chargeType);
            audit.setAmount(subBooking.getTotalAmount());
            audit.setCurrency(subBooking.getCurrency() != null ? subBooking.getCurrency() : "USD");
            audit.setReason(reason.isEmpty() ? "Direct deletion by Admin" : reason);
            audit.setRequestedBy(requestedBy);
            audit.setRequestedAt(LocalDateTime.now());
            audit.setStatus("APPROVED");
            audit.setReviewedBy(requestedBy);
            audit.setReviewedAt(LocalDateTime.now());
            audit.setAdminComment("Immediate Admin deletion");
            chargeDeletionRequestRepository.save(audit);

            bookingRepository.deleteById(subBooking.getId());
            if (webSocketHandler != null) webSocketHandler.broadcast("update");
            return ResponseEntity.ok(Map.of("status", "APPROVED", "message", "Charge deleted by Admin", "request", audit));
        }

        if (reason.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "A reason for deletion is required"));
        }

        if (chargeDeletionRequestRepository.existsByBookingIdAndStatus(bookingId, "PENDING")) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "A deletion request is already pending for this charge"));
        }

        ChargeDeletionRequest req = new ChargeDeletionRequest();
        req.setPropertyId(enforcedPropId);
        req.setBookingId(subBooking.getId());
        req.setRegistrationId(subBooking.getGuestRegistrationId());
        req.setBookingRef(bNum);
        req.setGuestName(subBooking.getGuestName());
        req.setChargeType(chargeType);
        req.setAmount(subBooking.getTotalAmount());
        req.setCurrency(subBooking.getCurrency() != null ? subBooking.getCurrency() : "USD");
        req.setReason(reason);
        req.setRequestedBy(requestedBy);
        req.setRequestedAt(LocalDateTime.now());
        req.setStatus("PENDING");

        ChargeDeletionRequest saved = chargeDeletionRequestRepository.save(req);
        if (webSocketHandler != null) webSocketHandler.broadcast("update");
        return ResponseEntity.ok(Map.of("status", "PENDING", "message", "Deletion request submitted for Admin approval", "request", saved));
    }

    @GetMapping("/delete-requests")
    public ResponseEntity<List<ChargeDeletionRequest>> getDeleteRequests(
            @RequestParam(name = "propertyId", required = false) Long propertyId,
            @RequestParam(name = "status", required = false) String status) {
        List<ChargeDeletionRequest> list;
        if (propertyId != null) {
            if (status != null && !status.trim().isEmpty()) {
                list = chargeDeletionRequestRepository.findByPropertyIdAndStatusOrderByRequestedAtDesc(propertyId, status.toUpperCase());
            } else {
                list = chargeDeletionRequestRepository.findByPropertyIdOrderByRequestedAtDesc(propertyId);
            }
        } else {
            if (status != null && !status.trim().isEmpty()) {
                list = chargeDeletionRequestRepository.findByStatusOrderByRequestedAtDesc(status.toUpperCase());
            } else {
                list = chargeDeletionRequestRepository.findAllByOrderByRequestedAtDesc();
            }
        }

        for (ChargeDeletionRequest r : list) {
            if (r.getBookingId() != null) {
                List<Payment> payments = paymentRepository.findByBookingId(r.getBookingId());
                if (payments != null && !payments.isEmpty()) {
                    double paid = payments.stream()
                            .mapToDouble(p -> p.getAmountInCurrency() > 0 ? p.getAmountInCurrency() : (p.getAmount() != null ? p.getAmount() : 0.0))
                            .sum();
                    r.setHasPayments(paid > 0);
                    r.setPaidAmount(paid);
                }
            }
        }
        return ResponseEntity.ok(list);
    }

    @PostMapping("/delete-requests/{requestId}/approve")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyAuthority('ADMIN', 'ROLE_ADMIN', 'SUPER_ADMIN', 'ROLE_SUPER_ADMIN', 'MANAGER', 'ROLE_MANAGER')")
    @Transactional
    public ResponseEntity<?> approveDeleteRequest(
            @PathVariable(name = "requestId") Long requestId,
            @RequestBody(required = false) Map<String, Object> body) {
        ChargeDeletionRequest req = chargeDeletionRequestRepository.findById(requestId).orElse(null);
        if (req == null) {
            return ResponseEntity.notFound().build();
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Request is already " + req.getStatus()));
        }

        String reviewedBy = (body != null && body.get("reviewedBy") != null) ? body.get("reviewedBy").toString() : "Admin";
        String adminComment = (body != null && body.get("adminComment") != null) ? body.get("adminComment").toString() : "";

        if (req.getBookingId() != null && bookingRepository.existsById(req.getBookingId())) {
            ResponseEntity<?> blockRes = validateAndCleanupPayments(req.getBookingId());
            if (blockRes != null) return blockRes;
            bookingRepository.deleteById(req.getBookingId());
        }

        req.setStatus("APPROVED");
        req.setReviewedBy(reviewedBy);
        req.setReviewedAt(LocalDateTime.now());
        req.setAdminComment(adminComment);
        chargeDeletionRequestRepository.save(req);

        if (webSocketHandler != null) webSocketHandler.broadcast("update");
        return ResponseEntity.ok(req);
    }

    @PostMapping("/delete-requests/{requestId}/reject")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyAuthority('ADMIN', 'ROLE_ADMIN', 'SUPER_ADMIN', 'ROLE_SUPER_ADMIN', 'MANAGER', 'ROLE_MANAGER')")
    @Transactional
    public ResponseEntity<?> rejectDeleteRequest(
            @PathVariable(name = "requestId") Long requestId,
            @RequestBody(required = false) Map<String, Object> body) {
        ChargeDeletionRequest req = chargeDeletionRequestRepository.findById(requestId).orElse(null);
        if (req == null) {
            return ResponseEntity.notFound().build();
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Request is already " + req.getStatus()));
        }

        String reviewedBy = (body != null && body.get("reviewedBy") != null) ? body.get("reviewedBy").toString() : "Admin";
        String adminComment = (body != null && body.get("adminComment") != null) ? body.get("adminComment").toString() : "";

        req.setStatus("REJECTED");
        req.setReviewedBy(reviewedBy);
        req.setReviewedAt(LocalDateTime.now());
        req.setAdminComment(adminComment);
        chargeDeletionRequestRepository.save(req);

        if (webSocketHandler != null) webSocketHandler.broadcast("update");
        return ResponseEntity.ok(req);
    }
}
