package com.serenevilla.pms.service;

import com.serenevilla.pms.handler.RegistrationWebSocketHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class AutoCheckoutScheduler {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired(required = false)
    private RegistrationWebSocketHandler webSocketHandler;

    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "0 5 0 * * *", zone = "Asia/Colombo")
    public void runAutoCheckout() {
        try {
            java.time.LocalDate colomboToday = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Colombo"));
            int updated = jdbcTemplate.update(
                "UPDATE guest_registrations SET registration_status = 'CheckedOut' " +
                "WHERE (registration_status IS NULL OR registration_status IN ('Pending', 'CheckedIn', 'Checked In')) " +
                "AND check_out_date IS NOT NULL AND check_out_date < ?",
                colomboToday
            );
            if (updated > 0) {
                System.out.println(">>> AutoCheckoutScheduler: Marked " + updated + " past-due registrations as Checked Out <<<");
                if (webSocketHandler != null) {
                    webSocketHandler.broadcast("update");
                }
            }
        } catch (Exception e) {
            System.err.println("AutoCheckoutScheduler note: " + e.getMessage());
        }
    }
}
