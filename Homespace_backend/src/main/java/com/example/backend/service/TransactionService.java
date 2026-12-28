package com.example.backend.service;

import com.example.backend.dto.TransactionRequest;
import com.example.backend.entity.AppUser;
import com.example.backend.entity.Property;
import com.example.backend.entity.PropertyTransaction;
import com.example.backend.entity.PropertyUnit;
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.PropertyUnitRepository;
import com.example.backend.repository.TransactionRepository;
import com.example.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class TransactionService {

    // Repositories used to manage transactions and properties.
    private final TransactionRepository transactionRepository;
    private final PropertyRepository propertyRepository;
    private final PropertyUnitRepository propertyUnitRepository;
    private final UserRepository userRepository;

    // Constructor injection.
    public TransactionService(
            TransactionRepository transactionRepository,
            PropertyRepository propertyRepository,
            PropertyUnitRepository propertyUnitRepository,
            UserRepository userRepository) {

        this.transactionRepository = transactionRepository;
        this.propertyRepository = propertyRepository;
        this.propertyUnitRepository = propertyUnitRepository;
        this.userRepository = userRepository;
    }

    // Return all property transactions.
    public List<PropertyTransaction> getAllTransactions() {
        return transactionRepository.findAll();
    }

    // Find a transaction using its ID.
    public PropertyTransaction getTransactionById(Long id) {
        return transactionRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Transaction not found: " + id));
    }

    // Find transactions handled by an Agent or Manager.
    public List<PropertyTransaction> getTransactionsByAgent(Long agentId) {
        return transactionRepository.findByAgentId(agentId);
    }

    // Create a new property sale or rental transaction.
    @Transactional
    public PropertyTransaction createTransaction(TransactionRequest request) {

        // Validate the required fields.
        if (request == null
                || request.getPropertyId() == null
                || request.getTransactionType() == null
                || request.getAmount() == null) {

            throw new IllegalArgumentException(
                    "Property, transaction type and amount are required.");
        }

        String type = request.getTransactionType()
                .trim()
                .toUpperCase();

        // Only SALE and RENT transactions are supported.
        if (!type.equals("SALE") && !type.equals("RENT")) {
            throw new IllegalArgumentException(
                    "Transaction type must be SALE or RENT.");
        }

        // Transaction amount must be positive.
        if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Amount must be greater than zero.");
        }

        // Retrieve the selected property from Supabase.
        Property property = propertyRepository
                .findById(request.getPropertyId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Property not found."));

        // Check whether the property is available.
        if (!"AVAILABLE".equalsIgnoreCase(property.getStatus())) {
            throw new IllegalArgumentException(
                    "The selected property is not available.");
        }

        // Retrieve the selected apartment flat, if applicable.
        PropertyUnit unit = null;

        if (request.getPropertyUnitId() != null) {

            unit = propertyUnitRepository
                    .lockUnit(request.getPropertyUnitId())
                    .orElseThrow(() ->
                            new IllegalArgumentException("Flat not found."));

            // The flat must belong to the selected property.
            if (!property.getId().equals(unit.getProperty().getId())) {
                throw new IllegalArgumentException(
                        "Flat does not belong to the selected property.");
            }

            // Sold or rented flats cannot be selected.
            if (!"AVAILABLE".equalsIgnoreCase(unit.getStatus())) {
                throw new IllegalArgumentException(
                        "The selected flat is not available.");
            }

            // Flat purpose must match the transaction type.
            if (!type.equalsIgnoreCase(unit.getPurpose())) {
                throw new IllegalArgumentException(
                        "Transaction type does not match the flat purpose.");
            }

        } else if (propertyUnitRepository.countByProperty_Id(
                property.getId()) > 0) {

            // A flat must be selected when the property has units.
            throw new IllegalArgumentException(
                    "Please select a flat for this property.");
        }

        // Determine who is handling this transaction.
        String handler = request.getDealHandler() == null
                ? "ASSIGNED"
                : request.getDealHandler().trim().toUpperCase();

        if (!handler.equals("DIRECT")
                && !handler.equals("ASSIGNED")) {

            throw new IllegalArgumentException(
                    "Deal handler must be DIRECT or ASSIGNED.");
        }

        Long assignedUserId = null;

        // Assigned deals use the Agent or Manager linked to the property.
        if (handler.equals("ASSIGNED")) {

            AppUser assignedUser = property.getAssignedUser();

            if (assignedUser == null) {
                throw new IllegalArgumentException(
                        "No Agent or Manager is assigned to this property.");
            }

            String role = assignedUser.getRole();

            if (!"AGENT".equalsIgnoreCase(role)
                    && !"MANAGER".equalsIgnoreCase(role)) {

                throw new IllegalArgumentException(
                        "The assigned user must be an Agent or Manager.");
            }

            assignedUserId = assignedUser.getId();
        }

        // Verify the optional customer ID.
        if (request.getCustomerId() != null
                && !userRepository.existsById(request.getCustomerId())) {

            throw new IllegalArgumentException(
                    "Customer user ID does not exist.");
        }

        // Prepare the transaction record.
        PropertyTransaction transaction = new PropertyTransaction();

        transaction.setPropertyId(property.getId());

        // Store the flat ID when a flat is selected.
        transaction.setPropertyUnitId(
                unit == null ? null : unit.getId());

        // DIRECT means the Super Admin handled the transaction.
        // ASSIGNED means the assigned Agent/Manager handled it.
        transaction.setDealHandler(handler);

        // For direct deals, the assigned Agent ID remains null.
        transaction.setAgentId(assignedUserId);

        transaction.setCustomerId(request.getCustomerId());
        transaction.setTransactionType(type);
        transaction.setAmount(request.getAmount());

        // All new transactions start as pending.
        transaction.setStatus("PENDING");

        // Do not change property or flat availability here.
        return transactionRepository.save(transaction);
    }

    // Update an existing transaction's status.
    @Transactional
    public PropertyTransaction updateTransactionStatus(
            Long id,
            String status) {

        PropertyTransaction transaction = getTransactionById(id);

        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException(
                    "Transaction status is required.");
        }

        String newStatus = status.trim().toUpperCase();

        // Only these transaction statuses are accepted.
        if (!newStatus.equals("PENDING")
                && !newStatus.equals("COMPLETED")
                && !newStatus.equals("CANCELLED")) {

            throw new IllegalArgumentException(
                    "Invalid transaction status.");
        }

        if (!"CANCELLED".equals(newStatus) && transaction.getPropertyUnitId() != null) {
            var flat = propertyUnitRepository.lockUnit(transaction.getPropertyUnitId())
                    .orElseThrow(() -> new IllegalArgumentException("Flat missing."));
            if ("RESERVED".equals(flat.getStatus()))
                throw new IllegalArgumentException("Release the booking before changing this transaction.");
        }
        transaction.setStatus(newStatus);

        // Property and flat status remain unchanged.
        return transactionRepository.save(transaction);
    }
}