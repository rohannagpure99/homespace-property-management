
package com.example.backend.repository;

import com.example.backend.entity.Commission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CommissionRepository
        extends JpaRepository<Commission, Long> {

    // Get all commissions belonging to an Agent.
    // Kept for compatibility with existing code.
    List<Commission> findByAgentId(Long agentId);

    // Get commissions for Super Admin, Manager or Agent.
    List<Commission> findByRecipientUserId(Long recipientUserId);

    // Get commissions for a particular property transaction.
    List<Commission> findByTransactionId(Long transactionId);

    // Get commissions by their payout status.
    // Example: PENDING, APPROVED or PAID.
    List<Commission> findByStatus(String status);

    // Prevent duplicate commission records
    // for the same transaction and recipient.
    boolean existsByTransactionIdAndRecipientUserId(
            Long transactionId,
            Long recipientUserId
    );

    // Get all commissions for a particular role.
    // Example: SUPER_ADMIN, MANAGER or AGENT.
    List<Commission> findByRecipientRole(String recipientRole);

    // Get commissions for a recipient with a particular status.
    List<Commission> findByRecipientUserIdAndStatus(
            Long recipientUserId,
            String status
    );
}
