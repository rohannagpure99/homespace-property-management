
package com.example.backend.repository;

import com.example.backend.entity.Enquiry;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

// Repository for customer enquiries
@Repository
public interface EnquiryRepository
        extends JpaRepository<Enquiry, Long> {

    // Get customer leads assigned to a particular Agent
    List<Enquiry> findByAssignedAgent_Id(Long agentId);

}
