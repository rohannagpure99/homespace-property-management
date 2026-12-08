
package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "property_transactions")
public class PropertyTransaction {

    // Unique ID for each property transaction.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Property associated with this transaction.
    @Column(nullable = false)
    private Long propertyId;

    // Optional apartment flat ID.
    @Column(name = "property_unit_id")
    private Long propertyUnitId;

    // DIRECT or ASSIGNED.
    @Column(name = "deal_handler", length = 20)
    private String dealHandler;

    // User who handled the transaction.
    private Long agentId;

    // Customer involved in the transaction.
    private Long customerId;

    // SALE or RENT.
    @Column(nullable = false)
    private String transactionType;

    // Final agreed transaction amount.
    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    // Current transaction status.
    @Column(nullable = false)
    private String status = "PENDING";

    // Date and time when the transaction was created.
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public PropertyTransaction() {
    }

    public Long getPropertyUnitId() { return propertyUnitId; }
    public void setPropertyUnitId(Long propertyUnitId) { this.propertyUnitId = propertyUnitId; }

    public String getDealHandler() { return dealHandler; }
    public void setDealHandler(String dealHandler) { this.dealHandler = dealHandler; }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getPropertyId() {
        return propertyId;
    }

    public void setPropertyId(Long propertyId) {
        this.propertyId = propertyId;
    }

    public Long getAgentId() {
        return agentId;
    }

    public void setAgentId(Long agentId) {
        this.agentId = agentId;
    }

    public Long getCustomerId() {
        return customerId;
    }

    public void setCustomerId(Long customerId) {
        this.customerId = customerId;
    }

    public String getTransactionType() {
        return transactionType;
    }

    public void setTransactionType(String transactionType) {
        this.transactionType = transactionType;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
