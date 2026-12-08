package com.example.backend.repository;

import com.example.backend.entity.AssignmentRequest;
import com.example.backend.entity.AssignmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssignmentRequestRepository
        extends JpaRepository<AssignmentRequest, Long> {

    // Get all requests raised by a particular Agent
    List<AssignmentRequest> findByAgentIdOrderByRequestedAtDesc(
            Long agentId);

    // Get requests based on status
    List<AssignmentRequest> findByStatusOrderByRequestedAtDesc(
            AssignmentStatus status);

    // Check whether the Agent already has a pending request
    boolean existsByAgentIdAndPropertyIdAndStatus(
            Long agentId,
            Long propertyId,
            AssignmentStatus status);

    // Get all requests for a particular property
    List<AssignmentRequest> findByPropertyId(Long propertyId);

    // Get all requests with latest requests first
    List<AssignmentRequest> findAllByOrderByRequestedAtDesc();
}