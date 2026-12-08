package com.example.backend.controller;

import com.example.backend.entity.SiteVisit;
import com.example.backend.service.AgentSiteVisitService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/agent/site-visits")
public class AgentSiteVisitController {

    private final AgentSiteVisitService agentSiteVisitService;

    // Constructor injection
    public AgentSiteVisitController(
            AgentSiteVisitService agentSiteVisitService) {

        this.agentSiteVisitService = agentSiteVisitService;
    }

    // View visits assigned to the logged-in Agent
    @GetMapping
    public ResponseEntity<List<SiteVisit>> getMySiteVisits() {

        return ResponseEntity.ok(
                agentSiteVisitService.getMySiteVisits()
        );
    }

    // Schedule a visit for an assigned property
    @PostMapping("/property/{propertyId}")
    public ResponseEntity<SiteVisit> scheduleVisit(
            @PathVariable Long propertyId,
            @RequestBody SiteVisit request) {

        SiteVisit savedVisit =
                agentSiteVisitService.scheduleVisit(
                        propertyId,
                        request
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedVisit);
    }

    // Confirm a scheduled visit
    @PatchMapping("/{visitId}/confirm")
    public ResponseEntity<SiteVisit> confirmVisit(
            @PathVariable Long visitId) {

        return ResponseEntity.ok(
                agentSiteVisitService.confirmVisit(visitId)
        );
    }
}
