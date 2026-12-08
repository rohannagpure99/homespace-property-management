
package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Property;

import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.UserRepository;

import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;


// 2. AGENT SERVICE

@Service
public class AgentService {

    private final PropertyRepository propertyRepository;
    private final UserRepository userRepository;

    // 3. CONSTRUCTOR INJECTION
    public AgentService(
            PropertyRepository propertyRepository,
            UserRepository userRepository) {

        this.propertyRepository = propertyRepository;
        this.userRepository = userRepository;
    }

    // 4. IDENTIFY THE LOGGED-IN AGENT
    // Never accept an agent ID directly from React.
    // Identify the user from Spring Security authentication.
    // Verify their current role from PostgreSQL.

    @Transactional(readOnly = true)
    public AppUser getCurrentAgent() {

        Authentication authentication =
                SecurityContextHolder.getContext()
                        .getAuthentication();

        // Reject requests without a valid authenticated user.
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getPrincipal() == null
                || "anonymousUser".equals(
                authentication.getPrincipal())) {

            throw new AuthenticationCredentialsNotFoundException(
                    "Please log in to access the Agent Dashboard."
            );
        }

        // JwtAuthenticationFilter stores the user's email
        // as the authenticated principal.
        String email = authentication.getName();

        AppUser user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new AuthenticationCredentialsNotFoundException(
                                "Authenticated user not found."
                        )
                );

        // Only users with the AGENT role can use this service.
        if (!"AGENT".equals(user.getRole())) {
            throw new AccessDeniedException(
                    "Only Agents can access this resource."
            );
        }

        return user;
    }

    // 5. GET PROPERTIES ASSIGNED TO THE LOGGED-IN AGENT

    @Transactional(readOnly = true)
    public List<Property> getMyProperties() {

        AppUser agent = getCurrentAgent();

        // Retrieve only properties assigned to this agent.
        return propertyRepository.findByAssignedUser_Id(
                agent.getId()
        );
    }

    // 6. GET AGENT DASHBOARD STATISTICS
    @Transactional(readOnly = true)
    public Map<String, Object> getDashboardStatistics() {

        AppUser agent = getCurrentAgent();

        // Retrieve only this agent's assigned properties.
        List<Property> properties =
                propertyRepository.findByAssignedUser_Id(
                        agent.getId()
                );

        // Count assigned properties.
        long totalAssignedProperties = properties.size();

        // Count available assigned properties.
        long availableProperties = properties.stream()
                .filter(property ->
                        "Available".equalsIgnoreCase(
                                property.getStatus()
                        )
                )
                .count();

        // Count rented assigned properties.
        long rentedProperties = properties.stream()
                .filter(property ->
                        "Rented".equalsIgnoreCase(
                                property.getStatus()
                        )
                )
                .count();

        // Count sold assigned properties.
        long soldProperties = properties.stream()
                .filter(property ->
                        "Sold".equalsIgnoreCase(
                                property.getStatus()
                        )
                )
                .count();

        // Store dashboard statistics.
        Map<String, Object> statistics =
                new LinkedHashMap<>();

        statistics.put(
                "totalAssignedProperties",
                totalAssignedProperties
        );

        statistics.put(
                "availableProperties",
                availableProperties
        );

        statistics.put(
                "rentedProperties",
                rentedProperties
        );

        statistics.put(
                "soldProperties",
                soldProperties
        );

        return statistics;
    }
}
