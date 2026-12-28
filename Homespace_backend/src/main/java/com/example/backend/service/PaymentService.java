package com.example.backend.service;

import com.example.backend.entity.Payment;
import com.example.backend.repository.PaymentRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;

    // Constructor injection for payment database operations.
    public PaymentService(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    // Get all payment records.
    public List<Payment> getAllPayments() {
        return paymentRepository.findAll();
    }

    // Find a payment by its ID.
    public Payment getPaymentById(Long id) {
        return paymentRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Payment not found with ID: " + id
                        )
                );
    }

    // Get payment history for a particular user.
    public List<Payment> getPaymentsByUser(Long userId) {
        return paymentRepository.findByUserId(userId);
    }

    // Create a pending payment record.
    @Transactional
    public Payment createPayment(
            Long userId,
            Long subscriptionId,
            BigDecimal amount,
            String paymentMethod) {

        // Check that the user ID is provided.
        if (userId == null) {
            throw new IllegalArgumentException(
                    "User ID is required."
            );
        }

        // Check that the amount is valid.
        if (amount == null
                || amount.compareTo(BigDecimal.ZERO) <= 0) {

            throw new IllegalArgumentException(
                    "Payment amount must be greater than zero."
            );
        }

        // Create a new payment record.
        Payment payment = new Payment();

        payment.setUserId(userId);
        payment.setSubscriptionId(subscriptionId);
        payment.setAmount(amount);
        payment.setPaymentMethod(paymentMethod);
        payment.setStatus("PENDING");

        // Save the payment record in PostgreSQL.
        return paymentRepository.save(payment);
    }

    // Find a payment using its payment reference.
    public Payment getPaymentByReference(String reference) {

        if (reference == null || reference.isBlank()) {
            throw new IllegalArgumentException(
                    "Payment reference is required."
            );
        }

        return paymentRepository
                .findByPaymentReference(reference)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Payment reference not found."
                        )
                );
    }
}
