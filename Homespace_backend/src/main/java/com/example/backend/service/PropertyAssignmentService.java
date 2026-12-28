package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Property;
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import com.example.backend.entity.PropertyAssignmentEvent;
import com.example.backend.repository.PropertyAssignmentEventRepository;

@Service
public class PropertyAssignmentService {
    private final PropertyRepository propertyRepository;
    private final UserRepository userRepository;

    private final TerritoryService territories;
    private final PropertyAssignmentEventRepository events;

    public PropertyAssignmentService(PropertyRepository propertyRepository, UserRepository userRepository,
                                     TerritoryService territories, PropertyAssignmentEventRepository events) {
        this.territories = territories;
        this.events = events;
        this.propertyRepository = propertyRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<AssignableUserResponse> getAssignableUsers() {
        Long managerId = manager() ? currentUser().getId() : null;
        return userRepository.findByRoleIn(List.of("MANAGER", "AGENT")).stream()
                .filter(user -> managerId == null || ("AGENT".equals(user.getRole())
                        && Objects.equals(user.getTeamManagerId(), managerId)))
                .map(user -> new AssignableUserResponse(user.getId(), user.getEmail(), user.getRole()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PropertyAssignmentResponse> getManagedAssignments() {
        AppUser manager = currentUser();
        List<AppUser> managers = territories.managers();
        return propertyRepository.findAll().stream()
                .filter(property -> territories.mayManage(manager, property, managers))
                .map(property -> summary(property, managers))
                .toList();
    }

    @Transactional
    public PropertyAssignmentResponse assignProperty(Long propertyId, Long userId) {
        Property property = findForUpdate(propertyId);
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (!List.of("MANAGER", "AGENT").contains(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a manager or agent");
        }
        AppUser previous = property.getAssignedUser();
        AppUser reviewer = currentUser();
        if (manager()) {
            if (!"AGENT".equals(user.getRole()) || !Objects.equals(user.getTeamManagerId(), reviewer.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Select an agent on your team");
            }
            if (property.isTerritoryAssignment() || property.assignmentManagerId() == null) {
                property.setTerritoryAssignment(true);
                property.setManagingManagerId(null);
            } else {
                property.setManagingManagerId(reviewer.getId());
            }
        } else {
            property.setTerritoryAssignment(false);
            property.setManagingManagerId("MANAGER".equals(user.getRole()) ? user.getId() : user.getTeamManagerId());
        }
        property.setAssignedUser(user);
        recordChange(property, "ASSIGNED", reviewer, previous, user);
        return summary(property, territories.managers());
    }

    @Transactional
    public void removeAssignment(Long propertyId) {
        Property property = findForUpdate(propertyId);
        AppUser previous = property.getAssignedUser();
        AppUser reviewer = currentUser();
        boolean territoryAssignment = manager() && (property.isTerritoryAssignment() || property.assignmentManagerId() == null);
        property.setTerritoryAssignment(territoryAssignment);
        property.setManagingManagerId(manager() && !territoryAssignment ? reviewer.getId() : null);
        property.setAssignedUser(null);
        if (previous != null) recordChange(property, "REMOVED", reviewer, previous, null);
    }

    private Property findForUpdate(Long id) {
        Property property = propertyRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found"));
        if (manager() && !territories.mayManage(currentUser(), property, territories.managers())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This property belongs to another team or has no manager");
        }
        return property;
    }

    private boolean manager() {
        return SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_MANAGER"));
    }

    private AppUser currentUser() {
        return userRepository.findByEmail(SecurityContextHolder.getContext().getAuthentication().getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    @Transactional(readOnly = true)
    public List<PropertyAssignmentResponse> getAllAssignments() {
        List<AppUser> managers = territories.managers();
        return propertyRepository.findAll().stream().map(property -> summary(property, managers)).toList();
    }

    @Transactional(readOnly = true)
    public List<PropertyAssignmentEvent> history(Long propertyId) {
        return events.findByPropertyIdOrderByOccurredAtDescIdDesc(propertyId);
    }

    private void recordChange(Property property, String action, AppUser actor, AppUser previous, AppUser next) {
        events.save(new PropertyAssignmentEvent(property.getId(), action, actor.getEmail(),
                previous == null ? null : previous.getEmail(), next == null ? null : next.getEmail()));
    }

    private PropertyAssignmentResponse summary(Property property, List<AppUser> managers) {
        Long managerId = territories.responsibleManager(property, managers);
        String managerEmail = managers.stream().filter(user -> user.getId().equals(managerId))
                .map(AppUser::getEmail).findFirst().orElse(null);
        AppUser assignee = property.getAssignedUser();
        return new PropertyAssignmentResponse(property.getId(), assignee == null ? null : assignee.getId(),
                assignee == null ? null : assignee.getEmail(), assignee == null ? null : assignee.getRole(), managerId, managerEmail);
    }

    public record AssignableUserResponse(Long id, String email, String role) {}
    public record PropertyAssignmentResponse(Long propertyId, Long assignedUserId, String assignedUserEmail,
                                             String assignedUserRole, Long responsibleManagerId, String responsibleManagerEmail) {}
}
