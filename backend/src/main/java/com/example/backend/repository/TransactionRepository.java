
package com.example.backend.repository;

import com.example.backend.entity.PropertyTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

// Handles database operations for property transactions.
public interface TransactionRepository
        extends JpaRepository<PropertyTransaction, Long> {

    // Find transactions handled by a particular agent.
    List<PropertyTransaction> findByAgentId(Long agentId);

    // Find transactions associated with a property.
    List<PropertyTransaction> findByPropertyId(Long propertyId);

    // Filter transactions by their current status.
    List<PropertyTransaction> findByStatus(String status);
}
