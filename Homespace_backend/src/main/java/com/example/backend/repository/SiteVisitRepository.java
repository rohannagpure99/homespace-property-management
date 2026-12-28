
package com.example.backend.repository;

import com.example.backend.entity.SiteVisit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

// Repository for site visit database operations
@Repository
public interface SiteVisitRepository
        extends JpaRepository<SiteVisit, Long> {

    // Get visits assigned to a particular Agent
    List<SiteVisit> findByAssignedAgent_Id(Long agentId);

    // Get visits for a particular assigned property
    List<SiteVisit> findByAssignedAgent_IdAndProperty_Id(
            Long agentId,
            Long propertyId
    );
}
