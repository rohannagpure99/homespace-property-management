
package com.example.backend.controller;

import com.example.backend.service.UserManagementService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import com.example.backend.entity.ManagerTerritory;
import com.example.backend.service.TerritoryService;

// Handles Super Admin user management operations.
@RestController
@RequestMapping("/api/users")
public class UserManagementController {

    private final UserManagementService userManagementService;
    private final TerritoryService territories;

    @GetMapping("/{id}/territories")
    public TerritoryService.TerritoryEditor getTerritories(@PathVariable Long id) {
        return territories.editor(id);
    }

    @PutMapping("/{id}/territories")
    public TerritoryService.TerritoryEditor saveTerritories(
            @PathVariable Long id, @RequestBody List<ManagerTerritory> grants) {
        return territories.save(id, grants);
    }

    // Constructor injection.
    public UserManagementController(
            UserManagementService userManagementService, TerritoryService territories) {
        this.territories = territories;
        this.userManagementService = userManagementService;
    }

    @PostMapping
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public UserManagementService.UserSummary createStaff(@jakarta.validation.Valid @RequestBody StaffRequest request) {
        return userManagementService.createStaff(request.email(), request.password(), request.role(), request.teamManagerId());
    }

    @PutMapping("/{id}/role")
    public UserManagementService.UserSummary updateRole(@PathVariable Long id, @RequestBody RoleRequest request) {
        return userManagementService.updateUserRole(id, request.role(), request.teamManagerId());
    }

    public record StaffRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Email String email,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min = 8, max = 64) String password,
            @jakarta.validation.constraints.NotBlank String role, Long teamManagerId) {}

    public record RoleRequest(String role, Long teamManagerId) {}

    // Get all registered HomeSpace users.
    // Access is restricted to SUPER_ADMIN in SecurityConfig.
    @GetMapping
    public List<UserManagementService.UserSummary> getAllUsers() {
        return userManagementService.getAllUsers();
    }
}
