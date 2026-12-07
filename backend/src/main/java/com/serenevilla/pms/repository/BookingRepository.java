package com.serenevilla.pms.repository;

import com.serenevilla.pms.model.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    List<Booking> findByPropertyId(Long propertyId);
    java.util.Optional<Booking> findByBookingNumber(String bookingNumber);
    boolean existsByBookingNumber(String bookingNumber);
    List<Booking> findByGuestRegistrationId(Long guestRegistrationId);
    java.util.Optional<Booking> findFirstByGuestRegistrationIdOrderByIdDesc(Long guestRegistrationId);
}
