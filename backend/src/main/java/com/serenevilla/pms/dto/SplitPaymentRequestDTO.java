package com.serenevilla.pms.dto;

import lombok.Data;
import java.time.LocalDate;
import java.util.List;

@Data
public class SplitPaymentRequestDTO {
    private Long bookingId;
    private Long guestRegistrationId;
    private Long propertyId;
    private String paymentType; // ADVANCE or FINAL
    private String currency;
    private Double exchangeRate;
    private LocalDate paymentDate;
    private Double otherCharges;
    private String remarks;
    private String createdBy;
    private List<SplitItemDTO> splits;

    @Data
    public static class SplitItemDTO {
        private String paymentMethod; // Cash, Card, Bank Transfer
        private Double amountInCurrency;
        private Double cardFee;
        private String referenceNumber;
    }
}
