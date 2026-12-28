
package com.example.backend.entity;

// Roles available in the HomeSpace application.
public enum Role {

    // Full control over the application.
    SUPER_ADMIN,

    // Manages administrative operations.
    ADMIN,

    // Manages teams, agents and assigned properties.
    MANAGER,

    // Handles assigned properties, leads and site visits.
    AGENT,

    // Can view permitted information without editing it.
    VIEWER,

    // Default role for customers who register publicly.
    USER
}
