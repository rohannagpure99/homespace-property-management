
package com.example.backend.service;

// Import the existing entity classes.
import com.example.backend.entity.AppUser;
import com.example.backend.entity.Property;

// Import the existing repositories.
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.UserRepository;

// Spring Boot imports.
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Java utility imports.
import java.util.List;

@Service
public class PropertyAssignmentService {

    // Repository for property database operations.
    private final PropertyRepository propertyRepository;

    // Repository for registered users.
    private final UserRepository userRepository;

    // Constructor injection.
    public PropertyAssignmentService(
            PropertyRepository propertyRepository,
            UserRepository userRepository) {

        this.propertyRepository = propertyRepository;
        this.userRepository = userRepository;
    }

    // ==========================================
    // 1. GET MANAGERS AND AGENTS
    // ==========================================

    // Return registered users eligible for assignment.
    @Transactional(readOnly = true)
    public List<AssignableUserResponse> getAssignableUsers() {

        return userRepository
                .findByRoleIn(List.of("MANAGER", "AGENT"))
                .stream()
                .map(user -> new AssignableUserResponse(
                        user.getId(),
                        user.getEmail(),
                        user.getRole()))
                .toList();
    }

    // ==========================================
    // 2. ASSIGN OR REASSIGN PROPERTY
    // ==========================================

    @Transactional
    public PropertyAssignmentResponse assignProperty(
            Long propertyId,
            Long userId) {

        // Check whether the property exists.
        Property property = propertyRepository
                .findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"));

        // Check whether the selected user exists.
        AppUser user = userRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"));

        // Allow only Managers and Agents.
        if (!List.of("MANAGER", "AGENT")
                .contains(user.getRole())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only Managers and Agents can be assigned");
        }

        // Save the assigned user in the property.
        property.setAssignedUser(user);

        propertyRepository.save(property);

        // Return the saved assignment details.
        return new PropertyAssignmentResponse(
                property.getId(),
                user.getId(),
                user.getEmail(),
                user.getRole());
    }

    // ==========================================
    // 3. REMOVE PROPERTY ASSIGNMENT
    // ==========================================

    @Transactional
    public void removeAssignment(Long propertyId) {

        // Find the existing property.
        Property property = propertyRepository
                .findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"));

        // Remove the current assignment.
        property.setAssignedUser(null);

        // Save the updated property.
        propertyRepository.save(property);
    }

    // ==========================================
    // 4. RESPONSE DATA
    // ==========================================

    // Return only safe user information.
    public record AssignableUserResponse(
            Long id,
            String email,
            String role) {
    }

    // Return the assigned property and user details.
    public record PropertyAssignmentResponse(
            Long propertyId,
            Long assignedUserId,
            String assignedUserEmail,
            String assignedUserRole) {
    }
}
