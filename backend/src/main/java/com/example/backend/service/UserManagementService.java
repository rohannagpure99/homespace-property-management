
package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Role;
import com.example.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class UserManagementService {

    private final UserRepository userRepository;

    // Constructor injection for database operations.
    public UserManagementService(UserRepository userRepository) {
        this.userRepository = userRepository;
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
    public UserSummary updateUserRole(Long userId, String roleName) {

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

        user.setRole(newRole.name());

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
                user.getRole()
        );
    }

    // Safe user information returned to the frontend.
    // The password field is intentionally excluded.
    public record UserSummary(
            Long id,
            String email,
            String role
    ) {
    }
}
