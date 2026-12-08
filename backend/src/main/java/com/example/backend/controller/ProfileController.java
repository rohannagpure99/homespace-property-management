package com.example.backend.controller;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.RegistrationProfile;
import com.example.backend.repository.UserRepository;
import com.example.backend.repository.RegistrationProfileRepository;
import com.example.backend.service.JwtService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/settings/profile")
public class ProfileController {

    private final UserRepository userRepository;
    private final RegistrationProfileRepository profileRepository;
    private final JwtService jwtService;

    public ProfileController(
            UserRepository userRepository,
            RegistrationProfileRepository profileRepository,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.jwtService = jwtService;
    }

    private AppUser getLoggedInUser(String authorization) {
        if (authorization == null ||
                !authorization.startsWith("Bearer ")) {
            throw new IllegalArgumentException("Missing authentication token.");
        }

        String token = authorization.substring(7);
        String email = jwtService.extractEmail(token);

        return userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found."));
    }

    @GetMapping
    public ResponseEntity<?> getProfile(
            @RequestHeader(value = "Authorization", required = false)
            String authorization) {
        try {
            AppUser user = getLoggedInUser(authorization);

            RegistrationProfile profile =
                    profileRepository.findByUserId(user.getId())
                            .orElse(null);

            return ResponseEntity.ok(Map.of(
                    "email", user.getEmail(),
                    "name", profile != null && profile.getName() != null
                            ? profile.getName() : "",
                    "phone", profile != null && profile.getPhone() != null
                            ? profile.getPhone() : "",
                    "role", user.getRole()
            ));
        } catch (io.jsonwebtoken.JwtException |
                 IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message",
                            "Your session is invalid or has expired."));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message",
                            "Authentication configuration error."));
        }
    }

    @PutMapping
    public ResponseEntity<?> updateProfile(
            @RequestHeader(value = "Authorization", required = false)
            String authorization,
            @RequestBody Map<String, String> request) {
        try {
            AppUser user = getLoggedInUser(authorization);

            String name = request.getOrDefault("name", "").trim();
            String phone = request.getOrDefault("phone", "").trim();

            if (name.isBlank() || phone.isBlank()) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message",
                                "Name and phone number are required."));
            }


            RegistrationProfile profile =
                    profileRepository.findByUserId(user.getId())
                            .orElseGet(() -> {
                                RegistrationProfile newProfile =
                                        new RegistrationProfile();
                                newProfile.setUser(user);
                                return newProfile;
                            });

            profile.setName(name);
            profile.setPhone(phone);
            profileRepository.save(profile);

            return ResponseEntity.ok(Map.of(
                    "message", "Profile updated successfully.",
                    "name", profile.getName(),
                    "email", user.getEmail(),
                    "phone", profile.getPhone(),
                    "role", user.getRole()
            ));
        } catch (io.jsonwebtoken.JwtException |
                 IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message",
                            "Your session is invalid or the profile could not be found."));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message",
                            "Authentication configuration error."));
        }
    }
}