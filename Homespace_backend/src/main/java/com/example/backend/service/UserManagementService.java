
package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Role;
import com.example.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import com.example.backend.repository.PropertyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import java.util.Locale;

@Service
public class UserManagementService {

    private final UserRepository userRepository;

    // Constructor injection for database operations.
    private final PasswordEncoder passwordEncoder;
    private final PropertyRepository propertyRepository;

    public UserManagementService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                                 PropertyRepository propertyRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.propertyRepository = propertyRepository;
    }

    @Transactional
    public UserSummary createStaff(String email, String password, String role, Long teamManagerId) {
        if (!List.of("MANAGER", "AGENT").contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select Manager or Agent");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account already uses this email");
        }
        AppUser user = new AppUser();
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        user.setTeamManagerId(validateTeam(role, teamManagerId));
        return toUserSummary(userRepository.save(user));
    }

    private Long validateTeam(String role, Long managerId) {
        if (!"AGENT".equals(role)) return null;
        if (managerId == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a team manager");
        AppUser manager = findUser(managerId);
        if (!"MANAGER".equals(manager.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a manager for this agent");
        }
        return manager.getId();
    }

    // Get all registered users.
    // Never return passwords or password hashes to the frontend.
    public List<UserSummary> getAllUsers() {
        return userRepository.findAll()
                .stream()
                .map(this::toUserSummary)
                .toList();
    }

    // Find a registered user by ID.
    public UserSummary getUserById(Long id) {
        AppUser user = findUser(id);
        return toUserSummary(user);
    }

    // Find a registered user by email.
    public UserSummary getUserByEmail(String email) {

        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException(
                    "Email is required."
            );
        }

        AppUser user = userRepository
                .findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "User not found."
                        )
                );

        return toUserSummary(user);
    }

    // Change a user's assigned role.
    // Only a verified Super Admin should be allowed to call this.
    @Transactional
    public UserSummary updateUserRole(Long userId, String roleName, Long teamManagerId) {

        if (roleName == null || roleName.isBlank()) {
            throw new IllegalArgumentException(
                    "Role is required."
            );
        }

        // Validate the role against the existing Role enum.
        Role newRole;

        try {
            newRole = Role.valueOf(
                    roleName.trim().toUpperCase(Locale.ROOT)
            );
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException(
                    "Invalid user role."
            );
        }

        // USER is the default registration role.
        // Privileged roles require explicit authorization.
        AppUser user = findUser(userId);

        Long managerId = validateTeam(newRole.name(), teamManagerId);
        if ("SUPER_ADMIN".equals(user.getRole()) && newRole != Role.SUPER_ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Super Admin accounts cannot be demoted here");
        }
        boolean firstAgentTeam = "AGENT".equals(user.getRole()) && newRole == Role.AGENT
                && user.getTeamManagerId() == null && managerId != null;
        if (!firstAgentTeam && (!user.getRole().equals(newRole.name()) || !Objects.equals(user.getTeamManagerId(), managerId))
                && (propertyRepository.findAll().stream().anyMatch(property ->
                        Objects.equals(property.assignmentManagerId(), userId)
                                || (property.getAssignedUser() != null
                                    && Objects.equals(property.getAssignedUser().getId(), userId)))
                    || userRepository.findByRoleIn(List.of("AGENT")).stream()
                            .anyMatch(agent -> Objects.equals(agent.getTeamManagerId(), userId)))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Move this user's properties or team before changing their role or team");
        }
        if (newRole != Role.MANAGER) user.getTerritories().clear();
        user.setRole(newRole.name());
        user.setTeamManagerId(managerId);

        AppUser updatedUser = userRepository.save(user);

        return toUserSummary(updatedUser);
    }

    // Internal helper to find a user.
    private AppUser findUser(Long id) {

        if (id == null) {
            throw new IllegalArgumentException(
                    "User ID is required."
            );
        }

        return userRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "User not found with ID: " + id
                        )
                );
    }

    // Convert the database entity to a safe response object.
    private UserSummary toUserSummary(AppUser user) {
        return new UserSummary(
                user.getId(),
                user.getEmail(),
                user.getRole(), user.getTeamManagerId()
        );
    }

    // Safe user information returned to the frontend.
    // The password field is intentionally excluded.
    public record UserSummary(
            Long id,
            String email,
            String role, Long teamManagerId
    ) {
    }
}
