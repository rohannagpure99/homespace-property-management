
package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Enquiry;
import com.example.backend.repository.EnquiryRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

// Handles customer leads assigned to Agents
@Service
public class AgentLeadService {

    private final EnquiryRepository enquiryRepository;
    private final AgentService agentService;

    // Constructor injection
    public AgentLeadService(
            EnquiryRepository enquiryRepository,
            AgentService agentService) {

        this.enquiryRepository = enquiryRepository;
        this.agentService = agentService;
    }

    // Get leads assigned to the logged-in Agent
    @Transactional(readOnly = true)
    public List<Enquiry> getMyLeads() {

        // Identify the logged-in Agent from JWT authentication
        AppUser agent = agentService.getCurrentAgent();

        // Retrieve only this Agent's assigned enquiries
        return enquiryRepository.findByAssignedAgent_Id(
                agent.getId()
        );
    }
}
