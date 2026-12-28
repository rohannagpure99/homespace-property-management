
package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
public class Payment {

    // Unique ID for each payment.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // User who made the payment.
    @Column(nullable = false)
    private Long userId;

    // Existing subscription payment reference.
    // Null when payment is for a rental transaction.
    private Long subscriptionId;

    // Rental transaction reference.
    // Null when payment is for a subscription.
    @Column(name = "transaction_id")
    private Long transactionId;

    // SUBSCRIPTION or RENTAL.
    @Column(name = "payment_purpose", length = 30)
    private String paymentPurpose;

    // Amount received from the customer.
    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    // CASH, UPI, CARD, BANK_TRANSFER, etc.
    private String paymentMethod;

    // Unique reference from the payment provider
    // or an internally generated cash receipt.
    @Column(unique = true)
    private String paymentReference;

    // PENDING, SUCCESS, FAILED or REFUNDED.
    @Column(nullable = false)
    private String status = "PENDING";

    // User who physically collected the payment.
    // Mainly used for cash transactions.
    @Column(name = "collected_by_user_id")
    private Long collectedByUserId;

    // Provider name, for example an authorized gateway.
    @Column(name = "payment_provider", length = 100)
    private String paymentProvider;

    // Who verified the payment in HomeSpace.
    @Column(name = "verified_by_user_id")
    private Long verifiedByUserId;

    // When the payment was verified.
    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    // Date and time when payment was created.
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Payment() {
    }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public Long getSubscriptionId() {
        return subscriptionId;
    }

    public void setSubscriptionId(Long subscriptionId) {
        this.subscriptionId = subscriptionId;
    }

    public Long getTransactionId() {
        return transactionId;
    }

    public void setTransactionId(Long transactionId) {
        this.transactionId = transactionId;
    }

    public String getPaymentPurpose() {
        return paymentPurpose;
    }

    public void setPaymentPurpose(String paymentPurpose) {
        this.paymentPurpose = paymentPurpose;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }

    public String getPaymentReference() {
        return paymentReference;
    }

    public void setPaymentReference(String paymentReference) {
        this.paymentReference = paymentReference;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Long getCollectedByUserId() {
        return collectedByUserId;
    }

    public void setCollectedByUserId(Long collectedByUserId) {
        this.collectedByUserId = collectedByUserId;
    }

    public String getPaymentProvider() {
        return paymentProvider;
    }

    public void setPaymentProvider(String paymentProvider) {
        this.paymentProvider = paymentProvider;
    }

    public Long getVerifiedByUserId() {
        return verifiedByUserId;
    }

    public void setVerifiedByUserId(Long verifiedByUserId) {
        this.verifiedByUserId = verifiedByUserId;
    }

    public LocalDateTime getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(LocalDateTime verifiedAt) {
        this.verifiedAt = verifiedAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
