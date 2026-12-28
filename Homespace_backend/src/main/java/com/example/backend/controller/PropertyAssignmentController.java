
package com.example.backend.controller;

// Import the assignment service.
import com.example.backend.service.PropertyAssignmentService;

// Import the response records.
import com.example.backend.service.PropertyAssignmentService.AssignableUserResponse;
import com.example.backend.service.PropertyAssignmentService.PropertyAssignmentResponse;

// Spring Boot imports.
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

// Validation imports.
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

// Java utility imports.
import java.util.List;

@RestController
@RequestMapping("/api")
public class PropertyAssignmentController {

    // Service for handling property assignments.
    private final PropertyAssignmentService assignmentService;

    // Constructor injection.
    public PropertyAssignmentController(
            PropertyAssignmentService assignmentService) {

        this.assignmentService = assignmentService;
    }
    // 1. GET MANAGERS AND AGENTS
    // GET /api/property-assignees
    @GetMapping("/property-assignees")
    public ResponseEntity<List<AssignableUserResponse>>
            getAssignableUsers() {
        return ResponseEntity.ok(
                assignmentService.getAssignableUsers());
    }
    @GetMapping("/users/property-assignments")
    public List<PropertyAssignmentResponse> getAllAssignments() {
        return assignmentService.getAllAssignments();
    }

    @GetMapping("/users/property-assignments/{propertyId}/history")
    public List<com.example.backend.entity.PropertyAssignmentEvent> history(@PathVariable Long propertyId) {
        return assignmentService.history(propertyId);
    }

    @GetMapping("/property-assignments/managed")
    public List<PropertyAssignmentResponse> getManagedAssignments() {
        return assignmentService.getManagedAssignments();
    }

    // 2. ASSIGN OR REASSIGN PROPERTY
    // PATCH /api/properties/{propertyId}/assign
    @PatchMapping("/properties/{propertyId}/assign")
    public ResponseEntity<PropertyAssignmentResponse>
            assignProperty(
                    @PathVariable Long propertyId,
                    @Valid @RequestBody AssignPropertyRequest request) {

        // Send property ID and user ID to the service.
        PropertyAssignmentResponse response =
                assignmentService.assignProperty(
                        propertyId,
                        request.userId());
        return ResponseEntity.ok(response);
    }
    // 3. REMOVE PROPERTY ASSIGNMENT
    // DELETE /api/properties/{propertyId}/assignment
    @DeleteMapping("/properties/{propertyId}/assignment")
    public ResponseEntity<Void> removeAssignment(
            @PathVariable Long propertyId) {

        assignmentService.removeAssignment(propertyId);
        return ResponseEntity.noContent().build();
    }
    // 4. REQUEST DATA
    // Request body used when assigning a property.
    public record AssignPropertyRequest(
            @NotNull(message = "User ID is required")
            Long userId) {
    }
}
