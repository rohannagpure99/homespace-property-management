
package com.example.backend.dto;

// Stores the login details received from the frontend.
public class LoginRequest {

    // Email address entered by the user.
    private String email;

    // Password entered by the user.
    private String password;

    // Required for converting JSON into a Java object.
    public LoginRequest() {
    }

    // Returns the user's email.
    public String getEmail() {
        return email;
    }

    // Sets the user's email.
    public void setEmail(String email) {
        this.email = email;
    }

    // Returns the user's password.
    public String getPassword() {
        return password;
    }

    // Sets the user's password.
    public void setPassword(String password) {
        this.password = password;
    }
}
