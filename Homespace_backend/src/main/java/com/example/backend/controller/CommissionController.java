
package com.example.backend.controller;

import com.example.backend.entity.Commission;
import com.example.backend.service.CommissionService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Handles requests for viewing property agent commissions.
// These endpoints must be secured before public deployment.
@RestController
@RequestMapping("/api/commissions")
public class CommissionController {

    private final CommissionService commissionService;

    // Constructor injection for commission operations.
    public CommissionController(
            CommissionService commissionService) {

        this.commissionService = commissionService;
    }

    // Get all commission records.
    @GetMapping
    public ResponseEntity<List<Commission>> getAllCommissions() {

        return ResponseEntity.ok(
                commissionService.getAllCommissions()
        );
    }

    // Get a commission using its ID.
    @GetMapping("/{id}")
    public ResponseEntity<Commission> getCommissionById(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                commissionService.getCommissionById(id)
        );
    }

    // Get all commissions belonging to an agent.
    @GetMapping("/agent/{agentId}")
    public ResponseEntity<List<Commission>> getCommissionsByAgent(
            @PathVariable Long agentId) {

        return ResponseEntity.ok(
                commissionService.getCommissionsByAgent(agentId)
        );
    }


    // Get commissions for Super Admin, Manager or Agent.
    // Access must be restricted to authorized users.
    @GetMapping("/recipient/{userId}")
    public ResponseEntity<List<Commission>> getCommissionsByRecipient(
            @PathVariable Long userId) {

        return ResponseEntity.ok(
                commissionService.getCommissionsByRecipient(userId));
    }

    // Get the commission records for a property transaction.
    // This requires a matching service method.
    @GetMapping("/transaction/{transactionId}")
    public ResponseEntity<List<Commission>> getCommissionsByTransaction(
            @PathVariable Long transactionId) {

        return ResponseEntity.ok(
                commissionService.getCommissionsByTransaction(transactionId));
    }

}
