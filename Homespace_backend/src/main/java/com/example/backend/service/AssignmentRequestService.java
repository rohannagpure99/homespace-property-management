
package com.example.backend.service;

import com.example.backend.dto.AssignmentRequestDTO;
import com.example.backend.entity.AppUser;
import com.example.backend.entity.AssignmentRequest;
import com.example.backend.entity.AssignmentStatus;
import com.example.backend.entity.Property;

import com.example.backend.repository.AssignmentRequestRepository;
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class AssignmentRequestService {

    private final AssignmentRequestRepository assignmentRequestRepository;
    private final PropertyRepository propertyRepository;
    private final TerritoryService territories;
    private final UserRepository userRepository;

    // Constructor injection
    public AssignmentRequestService(
            AssignmentRequestRepository assignmentRequestRepository,
            PropertyRepository propertyRepository, TerritoryService territories,
            UserRepository userRepository) {

        this.assignmentRequestRepository = assignmentRequestRepository;
        this.propertyRepository = propertyRepository;
        this.territories = territories;
        this.userRepository = userRepository;
    }

    // 1. GET CURRENT LOGGED-IN USER
    private AppUser getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder.getContext()
                        .getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please login first");
        }

        String email = authentication.getName();

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Logged-in user not found"));
    }

    // 2. VALIDATE AGENT ROLE
    private void validateAgent(AppUser user) {

        if (!"AGENT".equalsIgnoreCase(user.getRole())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only Agents can request property assignments");
        }
    }

    // 3. VALIDATE MANAGER OR SUPER ADMIN
    private void validateReviewer(AppUser user) {

        String role = user.getRole();

        if (!"MANAGER".equalsIgnoreCase(role)
                && !"SUPER_ADMIN".equalsIgnoreCase(role)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only Managers and Super Admin can review requests");
        }
    }

    private boolean canReview(AppUser reviewer, Property property, AppUser agent) {
        return "SUPER_ADMIN".equals(reviewer.getRole())
                || (territories.mayManage(reviewer, property, territories.managers())
                    && Objects.equals(agent.getTeamManagerId(), reviewer.getId()));
    }

    private void requireReviewAccess(AppUser reviewer, Property property, AppUser agent) {
        if (!canReview(reviewer, property, agent)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This request is outside your team");
        }
    }

    // 4. CREATE ASSIGNMENT REQUEST
    @Transactional
    public AssignmentRequestDTO createRequest(Long propertyId) {

        AppUser agent = getCurrentUser();

        validateAgent(agent);

        if (propertyId == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Property ID is required");
        }

        Property property = propertyRepository
                .findByIdForUpdate(propertyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"));

        Long managerId = territories.responsibleManager(property, territories.managers());
        if (managerId != null && !Objects.equals(managerId, agent.getTeamManagerId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This property belongs to another team");
        }
        if (property.getAssignedUser() != null && !"MANAGER".equals(property.getAssignedUser().getRole())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Property is already assigned to a user");
        }

        // Check property availability
        if (!"AVAILABLE".equalsIgnoreCase(property.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Property is not available for assignment");
        }

        // Prevent duplicate pending requests
        boolean alreadyRequested =
                assignmentRequestRepository
                        .existsByAgentIdAndPropertyIdAndStatus(
                                agent.getId(),
                                propertyId,
                                AssignmentStatus.PENDING);

        if (alreadyRequested) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You already have a pending request for this property");
        }

        AssignmentRequest request = new AssignmentRequest();

        request.setProperty(property);
        request.setAgent(agent);
        request.setStatus(AssignmentStatus.PENDING);
        request.setRequestedAt(LocalDateTime.now());

        AssignmentRequest savedRequest =
                assignmentRequestRepository.save(request);

        return convertToDTO(savedRequest);
    }

    // GET AGENT'S OWN REQUESTS
    @Transactional(readOnly = true)
    public List<AssignmentRequestDTO> getMyRequests() {

        AppUser agent = getCurrentUser();

        validateAgent(agent);

        return assignmentRequestRepository
                .findByAgentIdOrderByRequestedAtDesc(agent.getId())
                .stream()
                .map(this::convertToDTO)
                .toList();
    }


    // 6. GET ALL PENDING REQUESTS

    @Transactional(readOnly = true)
    public List<AssignmentRequestDTO> getPendingRequests() {

        AppUser reviewer = getCurrentUser();

        validateReviewer(reviewer);

        return assignmentRequestRepository
                .findByStatusOrderByRequestedAtDesc(
                        AssignmentStatus.PENDING)
                .stream()
                .filter(request -> canReview(reviewer, request.getProperty(), request.getAgent()))
                .map(this::convertToDTO)
                .toList();
    }

    // 7. GET COMPLETE REQUEST HISTORY
    @Transactional(readOnly = true)
    public List<AssignmentRequestDTO> getAllRequests() {

        AppUser reviewer = getCurrentUser();

        validateReviewer(reviewer);

        return assignmentRequestRepository
                .findAllByOrderByRequestedAtDesc()
                .stream()
                .filter(request -> canReview(reviewer, request.getProperty(), request.getAgent()))
                .map(this::convertToDTO)
                .toList();
    }

    // 8. APPROVE ASSIGNMENT REQUEST
    @Transactional
    public AssignmentRequestDTO approveRequest(
            Long requestId,
            String remarks) {

        AppUser reviewer = getCurrentUser();

        validateReviewer(reviewer);
        validateRemarks(remarks);

        AssignmentRequest request = findRequest(requestId);

        // Lock property to prevent conflicting assignments
        Property property = propertyRepository
                .findByIdForUpdate(request.getProperty().getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Property not found"));

        requireReviewAccess(reviewer, property, request.getAgent());
        validatePendingRequest(request);

        // Confirm requested user is still an Agent
        validateAgent(request.getAgent());

        // Prevent overwriting existing assignments
        if (property.getAssignedUser() != null && !"MANAGER".equals(property.getAssignedUser().getRole())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Property is already assigned to another user");
        }

        // Confirm property is still available
        if (!"AVAILABLE".equalsIgnoreCase(property.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Property is no longer available");
        }

        // Assign property to the Agent
        Long managerId = territories.responsibleManager(property, territories.managers());
        if (managerId != null && !Objects.equals(managerId, request.getAgent().getTeamManagerId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The agent is no longer on this property's team");
        }
        if (property.isTerritoryAssignment() || (property.assignmentManagerId() == null && managerId != null)) {
            property.setTerritoryAssignment(true);
            property.setManagingManagerId(null);
        } else {
            property.setManagingManagerId(managerId == null ? request.getAgent().getTeamManagerId() : managerId);
        }
        property.setAssignedUser(request.getAgent());

        propertyRepository.save(property);

        // Update request information
        request.setStatus(AssignmentStatus.APPROVED);
        request.setReviewedBy(reviewer);
        request.setReviewedAt(LocalDateTime.now());
        request.setRemarks(remarks);
        request.setRejectionReason(null);

        AssignmentRequest savedRequest =
                assignmentRequestRepository.saveAndFlush(request);

        return convertToDTO(savedRequest);
    }

    // 9. REJECT ASSIGNMENT REQUEST
    @Transactional
    public AssignmentRequestDTO rejectRequest(
            Long requestId,
            String rejectionReason,
            String remarks) {

        AppUser reviewer = getCurrentUser();

        validateReviewer(reviewer);

        // Rejection reason is mandatory
        if (rejectionReason == null
                || rejectionReason.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rejection reason is required");
        }

        rejectionReason = rejectionReason.trim();

        // Validate allowed rejection reasons
        List<String> allowedReasons = List.of(
                "Property already assigned",
                "Agent workload is too high",
                "Property is no longer available",
                "Agent location or territory mismatch",
                "Insufficient experience",
                "Other"
        );

        if (!allowedReasons.contains(rejectionReason)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid rejection reason");
        }

        // Explanation is mandatory for Other reason
        if ("Other".equals(rejectionReason)
                && (remarks == null || remarks.isBlank())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide an explanation for Other reason");
        }

        validateRemarks(remarks);

        AssignmentRequest request = findRequest(requestId);

        Property property = propertyRepository.findByIdForUpdate(request.getProperty().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found"));
        requireReviewAccess(reviewer, property, request.getAgent());
        validatePendingRequest(request);

        // Update request status
        request.setStatus(AssignmentStatus.REJECTED);
        request.setRejectionReason(rejectionReason);
        request.setRemarks(remarks);
        request.setReviewedBy(reviewer);
        request.setReviewedAt(LocalDateTime.now());

        AssignmentRequest savedRequest =
                assignmentRequestRepository.saveAndFlush(request);

        return convertToDTO(savedRequest);
    }

    // 10. FIND REQUEST BY ID
    private AssignmentRequest findRequest(Long requestId) {

        return assignmentRequestRepository
                .findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Assignment request not found"));
    }


    // 11. VALIDATE PENDING STATUS

    private void validatePendingRequest(
            AssignmentRequest request) {

        if (request.getStatus() != AssignmentStatus.PENDING) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This request has already been reviewed");
        }
    }

    // ==========================================
    // 12. VALIDATE REMARKS
    // ==========================================

    private void validateRemarks(String remarks) {

        if (remarks != null && remarks.length() > 2000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Remarks cannot exceed 2000 characters");
        }
    }

    // ==========================================
    // 13. CONVERT ENTITY TO DTO
    // ==========================================

    private AssignmentRequestDTO convertToDTO(
            AssignmentRequest request) {

        AssignmentRequestDTO dto =
                new AssignmentRequestDTO();

        dto.setId(request.getId());

        dto.setPropertyId(
                request.getProperty().getId());

        dto.setPropertyName(
                request.getProperty().getPropertyName());

        dto.setAgentId(
                request.getAgent().getId());

        dto.setAgentEmail(
                request.getAgent().getEmail());

        dto.setStatus(request.getStatus());

        dto.setRejectionReason(
                request.getRejectionReason());

        dto.setRemarks(request.getRemarks());

        dto.setRequestedAt(
                request.getRequestedAt());

        dto.setReviewedAt(
                request.getReviewedAt());

        if (request.getReviewedBy() != null) {

            dto.setReviewedById(
                    request.getReviewedBy().getId());

            dto.setReviewedByEmail(
                    request.getReviewedBy().getEmail());

            dto.setReviewedByRole(
                    request.getReviewedBy().getRole());
        }

        return dto;
    }
}
