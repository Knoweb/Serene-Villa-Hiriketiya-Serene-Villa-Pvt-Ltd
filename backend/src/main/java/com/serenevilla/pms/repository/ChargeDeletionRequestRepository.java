package com.serenevilla.pms.repository;

import com.serenevilla.pms.model.ChargeDeletionRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ChargeDeletionRequestRepository extends JpaRepository<ChargeDeletionRequest, Long> {
    List<ChargeDeletionRequest> findByPropertyIdAndStatusOrderByRequestedAtDesc(Long propertyId, String status);
    List<ChargeDeletionRequest> findByPropertyIdOrderByRequestedAtDesc(Long propertyId);
    List<ChargeDeletionRequest> findByStatusOrderByRequestedAtDesc(String status);
    List<ChargeDeletionRequest> findAllByOrderByRequestedAtDesc();
    boolean existsByBookingIdAndStatus(Long bookingId, String status);
}
