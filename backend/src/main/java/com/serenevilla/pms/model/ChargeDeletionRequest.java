package com.serenevilla.pms.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "charge_deletion_requests", indexes = {
    @Index(name = "idx_cdr_prop_status", columnList = "property_id, status"),
    @Index(name = "idx_cdr_booking_status", columnList = "booking_id, status")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChargeDeletionRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "property_id")
    private Long propertyId = 1L;

    @Column(name = "booking_id", nullable = false)
    private Long bookingId;

    @Column(name = "registration_id")
    private Long registrationId;

    @Column(name = "booking_ref")
    private String bookingRef;

    @Column(name = "guest_name")
    private String guestName;

    @Column(name = "charge_type")
    private String chargeType; // EXTRA_NIGHT | EXTRA_PERSON

    private Double amount;

    private String currency;

    @Column(length = 500)
    private String reason;

    private String requestedBy;

    private LocalDateTime requestedAt = LocalDateTime.now();

    private String status = "PENDING"; // PENDING, APPROVED, REJECTED

    private String reviewedBy;

    private LocalDateTime reviewedAt;

    @Column(length = 500)
    private String adminComment;

    @Transient
    private Boolean hasPayments = false;

    @Transient
    private Double paidAmount = 0.0;
}
