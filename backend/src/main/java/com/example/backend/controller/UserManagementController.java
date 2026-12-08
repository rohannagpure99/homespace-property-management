
package com.example.backend.controller;

import com.example.backend.service.UserManagementService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Handles Super Admin user management operations.
@RestController
@RequestMapping("/api/users")
public class UserManagementController {

    private final UserManagementService userManagementService;

    // Constructor injection.
    public UserManagementController(
            UserManagementService userManagementService) {
        this.userManagementService = userManagementService;
    }

    // Get all registered HomeSpace users.
    // Access is restricted to SUPER_ADMIN in SecurityConfig.
    @GetMapping
    public List<UserManagementService.UserSummary> getAllUsers() {
        return userManagementService.getAllUsers();
    }
}
