package com.example.backend.dto;

// Represents the response returned after successful authentication.
public class AuthResponse {

    // JWT token used for authenticated API requests.
    private String token;

    // Email address of the logged-in user.
    private String email;

    // User's role, such as SUPER_ADMIN, MANAGER or USER.
    private String role;

    // Required for JSON serialization and deserialization.
    public AuthResponse() {
    }

    // Creates an authentication response with user details.
    public AuthResponse(String token, String email, String role) {
        this.token = token;
        this.email = email;
        this.role = role;
    }

    // Returns the JWT token.
    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    // Returns the user's email.
    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    // Returns the user's assigned role.
    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }
}
