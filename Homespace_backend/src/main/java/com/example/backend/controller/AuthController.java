
package com.example.backend.controller;

import com.example.backend.entity.AppUser;
import com.example.backend.repository.UserRepository;
import com.example.backend.service.AuthService;
import com.example.backend.service.JwtService;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.Map;

// Handles user registration, login and password changes.
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger logger =
            LoggerFactory.getLogger(AuthController.class);

    private final AuthService authService;
    private final JwtService jwtService;
    private final UserRepository userRepository;

    // Inject the services and repository needed for authentication.
    public AuthController(
            AuthService authService,
            JwtService jwtService,
            UserRepository userRepository) {

        this.authService = authService;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    // Register a new user with their personal and property details.
    @PostMapping("/register")
    public ResponseEntity<?> register(
            @RequestBody Map<String, String> request) {

        try {
            String email = request.get("email");
            String password = request.get("password");
            String name = request.get("name");
            String phone = request.get("phone");
            String intent = request.get("intent");

            // Check that the email address is provided.
            if (email == null || email.isBlank()
                    || !email.contains("@")) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Please enter a valid email address."
                        )
                );
            }

            // Require a password with at least 8 characters.
            if (password == null || password.length() < 8) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Password must contain at least 8 characters."
                        )
                );
            }

            // Check the required registration fields.
            if (name == null || name.isBlank()
                    || phone == null || phone.isBlank()
                    || intent == null || intent.isBlank()
                    || request.get("propertyType") == null
                    || request.get("state") == null
                    || request.get("city") == null) {

                return ResponseEntity.badRequest().body(
                        Map.of(
                                "message",
                                "Please complete all required registration fields."
                        )
                );
            }

            // AuthService saves the user with the default USER role.
            AppUser user = authService.register(request);

            return ResponseEntity.status(HttpStatus.CREATED).body(
                    Map.of(
                            "message", "Registration successful.",
                            "email", user.getEmail()
                    )
            );

        } catch (IllegalArgumentException ex) {

            return ResponseEntity.badRequest().body(
                    Map.of("message", ex.getMessage())
            );

        } catch (Exception ex) {

            logger.error("Registration failed", ex);

            return ResponseEntity
                    .status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of(
                            "message",
                            "Registration failed. Check backend logs."
                    ));
        }
    }

    // Check login credentials and return the user's JWT and role.
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        String password = request.get("password");

        // Reject missing or incorrect login credentials.
        if (email == null || password == null
                || !authService.verifyPassword(email, password)) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "message", "Invalid email or password."
                    ));
        }

        // Use the same email format stored during registration.
        String normalizedEmail = email.trim()
                .toLowerCase(Locale.ROOT);

        // Read the user's assigned role from the database.
        AppUser user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new IllegalStateException(
                        "Authenticated user was not found."
                ));

        // Generate the JWT after verifying the password.
        String token = jwtService.generateToken(normalizedEmail);

        // The frontend uses the role to select the right dashboard.
        return ResponseEntity.ok(
                Map.of(
                        "message", "Login successful.",
                        "token", token,
                        "email", user.getEmail(),
                        "role", user.getRole()
                )
        );
    }

    // Change the password for an authenticated user.
    @PutMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization,
            @RequestBody Map<String, String> request) {

        try {

            // A valid Bearer token is required for password changes.
            if (authorization == null
                    || !authorization.startsWith("Bearer ")) {

                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of(
                                "message", "Please log in again."
                        ));
            }

            String token = authorization.substring(7);
            String email = jwtService.extractEmail(token);

            String currentPassword = request.get("currentPassword");
            String newPassword = request.get("newPassword");
            String confirmPassword = request.get("confirmPassword");

            // Make sure all password fields have been completed.
            if (currentPassword == null || currentPassword.isBlank()
                    || newPassword == null || newPassword.isBlank()
                    || confirmPassword == null
                    || confirmPassword.isBlank()) {

                return ResponseEntity.badRequest()
                        .body(Map.of(
                                "message",
                                "Please complete all password fields."
                        ));
            }

            // Apply the minimum password length.
            if (newPassword.length() < 8) {

                return ResponseEntity.badRequest()
                        .body(Map.of(
                                "message",
                                "New password must contain at least 8 characters."
                        ));
            }

            // Both new password fields must match.
            if (!newPassword.equals(confirmPassword)) {

                return ResponseEntity.badRequest()
                        .body(Map.of(
                                "message",
                                "New password and confirmation do not match."
                        ));
            }

            // Do not allow the user to reuse their current password.
            if (currentPassword.equals(newPassword)) {

                return ResponseEntity.badRequest()
                        .body(Map.of(
                                "message",
                                "New password must be different from your current password."
                        ));
            }

            // AuthService verifies the old password and saves the new one.
            authService.changePassword(
                    email,
                    currentPassword,
                    newPassword
            );

            return ResponseEntity.ok(
                    Map.of(
                            "message", "Password changed successfully."
                    )
            );

        } catch (io.jsonwebtoken.JwtException
                | IllegalArgumentException ex) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "message",
                            "Your session is invalid or has expired."
                    ));

        } catch (IllegalStateException ex) {

            logger.error("Password change failed", ex);

            return ResponseEntity
                    .status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of(
                            "message",
                            "Authentication configuration error."
                    ));
        }
    }
}
