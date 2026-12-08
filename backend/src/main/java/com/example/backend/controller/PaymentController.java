
package com.example.backend.controller;

// 1. Import HomeSpace classes.
import com.example.backend.entity.Payment;
import com.example.backend.service.PaymentService;

// 2. Import Spring Boot annotations.
import org.springframework.web.bind.annotation.*;

import java.util.List;

// 3. Allow requests from the local React application.
@CrossOrigin(origins = "http://localhost:5173")

// 4. Define the REST controller.
@RestController

// 5. Base URL for payment management.
@RequestMapping("/api/payments")
public class PaymentController {

    // 6. Connect the payment service.
    private final PaymentService paymentService;

    // 7. Constructor injection.
    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    // 8. Retrieve all payments.
    // GET http://localhost:8080/api/payments
    //
    // SECURITY:
    // Only Super Admin should access all payment records.
    @GetMapping
    public List<Payment> getAllPayments() {
        return paymentService.getAllPayments();
    }

    // 9. Retrieve one payment by its ID.
    // GET http://localhost:8080/api/payments/1
    @GetMapping("/{id}")
    public Payment getPaymentById(@PathVariable Long id) {
        return paymentService.getPaymentById(id);
    }

    // 10. Retrieve payment history for a user.
    // GET http://localhost:8080/api/payments/user/2
    //
    // SECURITY:
    // Only Super Admin or the payment owner should
    // be permitted to view this payment history.
    @GetMapping("/user/{userId}")
    public List<Payment> getPaymentsByUser(
            @PathVariable Long userId) {

        return paymentService.getPaymentsByUser(userId);
    }

    // 11. Future payment-management functionality:
    //
    // A. Create payment orders for listing subscriptions.
    // B. Create rental payment orders.
    // C. Create property-sale brokerage payment orders.
    // D. Verify payments through gateway webhooks.
    // E. Track owner settlements.
    // F. Track staff commission payouts.
    //
    // These operations require their own secure services,
    // validation and payment provider integration.
}
