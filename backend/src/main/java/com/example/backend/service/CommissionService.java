
package com.example.backend.service;

import com.example.backend.entity.Commission;
import com.example.backend.entity.PropertyTransaction;
import com.example.backend.repository.CommissionRepository;
import com.example.backend.repository.TransactionRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class CommissionService {

    private final CommissionRepository commissionRepository;
    private final TransactionRepository transactionRepository;

    // Temporary default. Later we will load this
    // percentage from Super Admin commission settings.
    private static final BigDecimal RENTAL_RATE =
            new BigDecimal("5.00");

    private static final BigDecimal ONE_HUNDRED =
            new BigDecimal("100");

    private static final BigDecimal THREE =
            new BigDecimal("3");

    public CommissionService(
            CommissionRepository commissionRepository,
            TransactionRepository transactionRepository) {

        this.commissionRepository = commissionRepository;
        this.transactionRepository = transactionRepository;
    }

    // Get all commission records.
    public List<Commission> getAllCommissions() {
        return commissionRepository.findAll();
    }

    // Find a commission using its ID.
    public Commission getCommissionById(Long id) {
        return commissionRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Commission not found: " + id));
    }

    // Keep this method for older Agent commission APIs.
    public List<Commission> getCommissionsByAgent(Long agentId) {
        return commissionRepository.findByAgentId(agentId);
    }

    // Get commission records for any recipient.
    public List<Commission> getCommissionsByRecipient(Long userId) {
        return commissionRepository.findByRecipientUserId(userId);
    }

    // Calculate the total 5% HomeSpace commission.
    public BigDecimal calculateRentalCommission(BigDecimal rent) {

        if (rent == null ||
                rent.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Rental amount must be greater than zero.");
        }

        return rent.multiply(RENTAL_RATE)
                .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
    }

    // Calculate the amount payable to the property owner.
    public BigDecimal calculateOwnerAmount(BigDecimal rent) {

        BigDecimal commission =
                calculateRentalCommission(rent);

        return rent.subtract(commission);
    }

    // Calculate one-third of the total commission.
    public BigDecimal calculateStaffPool(BigDecimal commission) {

        return commission.divide(
                THREE, 2, RoundingMode.HALF_UP);
    }

    // Create commission records for a completed rental.
    //
    // superAdminId: actual Super Admin user ID
    // managerId: actual Manager user ID, if involved
    // agentId: actual Agent user ID, if involved
    //
    // This method must only be called by a trusted backend
    // workflow after payment verification.
    @Transactional
    public List<Commission> createRentalCommissions(
            Long transactionId,
            Long superAdminId,
            Long managerId,
            Long agentId) {

        if (transactionId == null || superAdminId == null) {
            throw new IllegalArgumentException(
                    "Transaction ID and Super Admin ID are required.");
        }

        PropertyTransaction transaction =
                transactionRepository.findById(transactionId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Transaction not found."));
        
        // Rental commissions are not created for sales.
        if (!"RENT".equalsIgnoreCase(
                transaction.getTransactionType())) {

            throw new IllegalArgumentException(
                    "Commission applies only to rental transactions.");
        }

        // The rental must be completed.
        if (!"COMPLETED".equalsIgnoreCase(
                transaction.getStatus())) {

            throw new IllegalArgumentException(
                    "Complete the rental transaction first.");
        }

        // Payment verification must be checked by the
        // calling workflow before invoking this method.
        // Transaction status alone is not proof of payment.

        // Check for existing commissions.
        if (!commissionRepository
                .findByTransactionId(transactionId).isEmpty()) {

            throw new IllegalArgumentException(
                    "Commission records already exist for this transaction.");
        }

        // Validate the deal participants.
        String handler = transaction.getDealHandler();

        if ("DIRECT".equalsIgnoreCase(handler)) {

            if (managerId != null || agentId != null) {
                throw new IllegalArgumentException(
                        "Direct deals cannot have Manager or Agent recipients.");
            }

        } else if ("ASSIGNED".equalsIgnoreCase(handler)) {

            if (managerId == null && agentId == null) {
                throw new IllegalArgumentException(
                        "Assigned deal requires a Manager or Agent.");
            }

            // Agent deals require an identified Manager
            // under the currently agreed payout structure.
            if (agentId != null && managerId == null) {
                throw new IllegalArgumentException(
                        "Manager ID is required for Agent deals.");
            }

            // Match the Agent or Manager to the
            // assigned user stored on the transaction.
            Long assignedId = transaction.getAgentId();

            Long expectedId =
                    agentId != null ? agentId : managerId;

            if (assignedId == null ||
                    !assignedId.equals(expectedId)) {
                throw new IllegalArgumentException(
                        "Deal participant does not match the assigned user.");
            }

        } else {
            throw new IllegalArgumentException(
                    "Invalid transaction deal handler.");
        }

        // Calculate the 5% HomeSpace commission.
        BigDecimal totalCommission =
                calculateRentalCommission(transaction.getAmount());

        // One-third is distributed among the staff.
        BigDecimal staffPool =
                calculateStaffPool(totalCommission);

        List<Commission> commissions = new ArrayList<>();

        if ("DIRECT".equalsIgnoreCase(handler)) {

            // Direct deal:
            // Super Admin receives 100% of staff pool.
            commissions.add(buildCommission(
                    transactionId,
                    superAdminId,
                    "SUPER_ADMIN",
                    new BigDecimal("100"),
                    staffPool));

        } else if (agentId != null) {

            // Agent deal:
            // Super Admin 20%, Manager 20%, Agent 60%.
            BigDecimal adminShare = percentage(
                    staffPool, new BigDecimal("20"));

            BigDecimal managerShare = percentage(
                    staffPool, new BigDecimal("20"));

            // Assign rounding remainder to Agent.
            BigDecimal agentShare = staffPool
                    .subtract(adminShare)
                    .subtract(managerShare);

            commissions.add(buildCommission(
                    transactionId,
                    superAdminId,
                    "SUPER_ADMIN",
                    new BigDecimal("20"),
                    adminShare));

            commissions.add(buildCommission(
                    transactionId,
                    managerId,
                    "MANAGER",
                    new BigDecimal("20"),
                    managerShare));

            commissions.add(buildCommission(
                    transactionId,
                    agentId,
                    "AGENT",
                    new BigDecimal("60"),
                    agentShare));

        } else {

            // Manager deal:
            // Super Admin 20%, Manager 80%.
            BigDecimal adminShare = percentage(
                    staffPool, new BigDecimal("20"));

            BigDecimal managerShare =
                    staffPool.subtract(adminShare);

            commissions.add(buildCommission(
                    transactionId,
                    superAdminId,
                    "SUPER_ADMIN",
                    new BigDecimal("20"),
                    adminShare));

            commissions.add(buildCommission(
                    transactionId,
                    managerId,
                    "MANAGER",
                    new BigDecimal("80"),
                    managerShare));
        }

        // Save all recipient commissions together.
        return commissionRepository.saveAll(commissions);
    }

    // Helper method for calculating staff shares.
    private BigDecimal percentage(
            BigDecimal amount,
            BigDecimal rate) {

        return amount.multiply(rate)
                .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
    }

    // Prepare an individual commission record.
    private Commission buildCommission(
            Long transactionId,
            Long recipientId,
            String role,
            BigDecimal rate,
            BigDecimal amount) {

        Commission commission = new Commission();

        commission.setTransactionId(transactionId);
        commission.setRecipientUserId(recipientId);
        commission.setRecipientRole(role);
        commission.setCommissionRate(rate);
        commission.setCommissionAmount(amount);
        commission.setStatus("PENDING");

        // Keep legacy agentId only for Agent recipients.
        if ("AGENT".equals(role)) {
            commission.setAgentId(recipientId);
        }

        return commission;
    }

    // Legacy method retained so existing controllers compile.
    // Rental commissions must use createRentalCommissions().
    @Deprecated
    public Commission createCommission(
            Long transactionId,
            BigDecimal commissionRate) {

        throw new UnsupportedOperationException(
                "Use the verified rental commission workflow instead.");
    }

    // Approve or mark a commission as paid.
    @Transactional
    public Commission updateCommissionStatus(
            Long id,
            String status) {

        Commission commission = getCommissionById(id);

        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException(
                    "Commission status is required.");
        }

        String newStatus = status.trim().toUpperCase();
        String currentStatus = commission.getStatus();

        // Do not allow arbitrary status changes.
        if ("APPROVED".equals(newStatus)
                && "PENDING".equalsIgnoreCase(currentStatus)) {

            commission.setStatus("APPROVED");
            commission.setApprovedAt(LocalDateTime.now());

        } else if ("PAID".equals(newStatus)
                && "APPROVED".equalsIgnoreCase(currentStatus)) {

            // This records a payout status only.
            // A real payment must be independently confirmed.
            throw new IllegalStateException(
                    "Record and verify the commission payout before marking PAID.");

        } else {
            throw new IllegalArgumentException(
                    "Invalid commission status transition.");
        }

        return commissionRepository.save(commission);
    }

    // Retrieve all commission recipients for one transaction.
    public List<Commission> getCommissionsByTransaction(
            Long transactionId) {

        return commissionRepository.findByTransactionId(transactionId);
    }

}
