
package com.example.backend.controller;

import com.example.backend.entity.Enquiry;
import com.example.backend.service.AgentLeadService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// API controller for Agent customer leads
@RestController
@RequestMapping("/api/agent/leads")
public class AgentLeadController {

    private final AgentLeadService agentLeadService;

    // Constructor injection
    public AgentLeadController(
            AgentLeadService agentLeadService) {

        this.agentLeadService = agentLeadService;
    }

    // Get customer enquiries assigned to logged-in Agent
    // GET /api/agent/leads
    @GetMapping
    public ResponseEntity<List<Enquiry>> getMyLeads() {

        List<Enquiry> leads = agentLeadService.getMyLeads();

        return ResponseEntity.ok(leads);
    }
}
