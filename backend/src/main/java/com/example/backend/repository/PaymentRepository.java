
package com.example.backend.repository;

import com.example.backend.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

// Handles payment records stored in Supabase PostgreSQL.
public interface PaymentRepository
        extends JpaRepository<Payment, Long> {

    // 1. Retrieve payments belonging to a user.
    List<Payment> findByUserId(Long userId);

    // 2. Find a payment by its gateway reference.
    Optional<Payment> findByPaymentReference(
            String paymentReference
    );

    // 3. Find payments by status.
    List<Payment> findByStatus(String status);
}
