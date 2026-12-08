package com.example.backend.dto;

import java.math.BigDecimal;

// Stores the details received when creating a property transaction.
public class TransactionRequest {

    // Property being sold or rented.
    private Long propertyId;

    // Legacy agent ID (server determines actual assignment).
    private Long agentId;

    // Selected flat, when the property contains individual units.
    private Long propertyUnitId;

    // DIRECT or ASSIGNED.
    private String dealHandler;

    // Customer involved in the transaction.
    private Long customerId;

    // Type of transaction: SALE or RENT.
    private String transactionType;

    // Final agreed amount.
    private BigDecimal amount;

    public TransactionRequest() {
    }

    public Long getPropertyUnitId() { return propertyUnitId; }
    public void setPropertyUnitId(Long propertyUnitId) { this.propertyUnitId = propertyUnitId; }

    public String getDealHandler() { return dealHandler; }
    public void setDealHandler(String dealHandler) { this.dealHandler = dealHandler; }

    // Getters and setters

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
}
