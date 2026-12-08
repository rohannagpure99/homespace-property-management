package com.example.backend.security;

import com.example.backend.entity.AppUser;
import com.example.backend.repository.UserRepository;

import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import org.springframework.stereotype.Service;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    // Constructor injection for accessing registered users.
    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    // Load a registered user using their email address.
    @Override
    public UserDetails loadUserByUsername(String email)
            throws UsernameNotFoundException {

        // Find the user in PostgreSQL.
        AppUser appUser = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "User not found with email: " + email
                        )
                );

        // Read the user's role from the database.
        String role = appUser.getRole();

        // Use USER as the fallback for missing roles.
        if (role == null || role.isBlank()) {
            role = "USER";
        }

        // Build Spring Security user details.
        // Spring automatically adds ROLE_ when using roles().
        return User.builder()
                .username(appUser.getEmail())
                .password(appUser.getPassword())
                .roles(role)
                .build();
    }
}
