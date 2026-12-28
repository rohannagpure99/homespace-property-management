
package com.example.backend.controller;

import com.example.backend.dto.AssignmentRequestDTO;
import com.example.backend.service.AssignmentRequestService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/assignment-requests")
public class AssignmentRequestController {

    private final AssignmentRequestService assignmentRequestService;

    // Constructor injection
    public AssignmentRequestController(
            AssignmentRequestService assignmentRequestService) {

        this.assignmentRequestService = assignmentRequestService;
    }

    // 1. AGENT RAISES ASSIGNMENT REQUEST
    @PostMapping
    public ResponseEntity<AssignmentRequestDTO> createRequest(
            @RequestBody Map<String, Long> request) {

        Long propertyId = request.get("propertyId");

        if (propertyId == null || propertyId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid property ID is required");
        }

        AssignmentRequestDTO response =
                assignmentRequestService.createRequest(propertyId);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }


    // 2. GET AGENT'S OWN REQUESTS

    @GetMapping("/my")
    public ResponseEntity<List<AssignmentRequestDTO>> getMyRequests() {

        return ResponseEntity.ok(
                assignmentRequestService.getMyRequests());
    }


    // 3. GET ALL PENDING REQUESTS
    // MANAGER AND SUPER ADMIN
    @GetMapping("/pending")
    public ResponseEntity<List<AssignmentRequestDTO>> getPendingRequests() {

        return ResponseEntity.ok(
                assignmentRequestService.getPendingRequests());
    }


    // 4. GET ALL ASSIGNMENT REQUESTS
    // MANAGER AND SUPER ADMIN

    @GetMapping
    public ResponseEntity<List<AssignmentRequestDTO>> getAllRequests() {

        return ResponseEntity.ok(
                assignmentRequestService.getAllRequests());
    }


    // 5. APPROVE ASSIGNMENT REQUEST
    @PatchMapping("/{id}/approve")
    public ResponseEntity<AssignmentRequestDTO> approveRequest(
            @PathVariable Long id,
            @RequestBody(required = false)
            Map<String, String> request) {

        String remarks = request != null
                ? request.get("remarks")
                : null;

        AssignmentRequestDTO response =
                assignmentRequestService.approveRequest(
                        id,
                        remarks);

        return ResponseEntity.ok(response);
    }

    // 6. REJECT ASSIGNMENT REQUEST
    @PatchMapping("/{id}/reject")
    public ResponseEntity<AssignmentRequestDTO> rejectRequest(
            @PathVariable Long id,
            @RequestBody Map<String, String> request) {

        String rejectionReason =
                request.get("rejectionReason");

        String remarks =
                request.get("remarks");

        if (rejectionReason == null
                || rejectionReason.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rejection reason is required");
        }

        AssignmentRequestDTO response =
                assignmentRequestService.rejectRequest(
                        id,
                        rejectionReason,
                        remarks);

        return ResponseEntity.ok(response);
    }
}
