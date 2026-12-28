
package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "commissions",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_commission_transaction_recipient",
            columnNames = {"transaction_id", "recipient_user_id"}
        )
    }
)
public class Commission {

    // Unique ID for each commission record.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Property transaction associated with this commission.
    @Column(name = "transaction_id", nullable = false)
    private Long transactionId;

    // User receiving the commission.
    // Can be Super Admin, Manager or Agent.
    @Column(name = "recipient_user_id")
    private Long recipientUserId;

    // SUPER_ADMIN, MANAGER or AGENT.
    @Column(name = "recipient_role", length = 30)
    private String recipientRole;

    // Existing Agent ID, retained for compatibility.
    // New commission logic should use recipientUserId.
    @Column(name = "agent_id")
    private Long agentId;

    // Recipient's percentage of the staff commission pool.
    @Column(nullable = false, precision = 7, scale = 4)
    private BigDecimal commissionRate;

    // Final commission payable to this recipient.
    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal commissionAmount;

    // PENDING, APPROVED or PAID.
    @Column(nullable = false, length = 30)
    private String status = "PENDING";

    // Date when commission was approved.
    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    // Date when commission was paid.
    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    // Payment reference for commission payout.
    @Column(name = "payout_reference", length = 150)
    private String payoutReference;

    // Commission creation date.
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Commission() {
    }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getTransactionId() {
        return transactionId;
    }

    public void setTransactionId(Long transactionId) {
        this.transactionId = transactionId;
    }

    public Long getRecipientUserId() {
        return recipientUserId;
    }

    public void setRecipientUserId(Long recipientUserId) {
        this.recipientUserId = recipientUserId;
    }

    public String getRecipientRole() {
        return recipientRole;
    }

    public void setRecipientRole(String recipientRole) {
        this.recipientRole = recipientRole;
    }

    public Long getAgentId() {
        return agentId;
    }

    public void setAgentId(Long agentId) {
        this.agentId = agentId;
    }

    public BigDecimal getCommissionRate() {
        return commissionRate;
    }

    public void setCommissionRate(BigDecimal commissionRate) {
        this.commissionRate = commissionRate;
    }

    public BigDecimal getCommissionAmount() {
        return commissionAmount;
    }

    public void setCommissionAmount(BigDecimal commissionAmount) {
        this.commissionAmount = commissionAmount;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(LocalDateTime approvedAt) {
        this.approvedAt = approvedAt;
    }

    public LocalDateTime getPaidAt() {
        return paidAt;
    }

    public void setPaidAt(LocalDateTime paidAt) {
        this.paidAt = paidAt;
    }

    public String getPayoutReference() {
        return payoutReference;
    }

    public void setPayoutReference(String payoutReference) {
        this.payoutReference = payoutReference;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
