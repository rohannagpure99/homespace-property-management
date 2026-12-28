
package com.example.backend;

import com.example.backend.security.JwtAuthenticationFilter;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;


import java.util.List;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http)
            throws Exception {

        http
            .csrf(csrf -> csrf.disable())
            .cors(Customizer.withDefaults())
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            
               /*  .authorizeHttpRequests(auth -> auth
            .requestMatchers("/api/auth/**").permitAll()
            .requestMatchers(
             org.springframework.http.HttpMethod.GET,
             "/api/properties/**",
                "/api/owners/**"
                ).permitAll() 
                .anyRequest().authenticated()) */

                //trial basis allow to create a record
                .authorizeHttpRequests(auth -> auth

                .requestMatchers(HttpMethod.GET, "/api/property-assignments/managed").hasRole("MANAGER")

                .requestMatchers(HttpMethod.POST, "/api/assignment-requests").hasRole("AGENT")
                .requestMatchers(HttpMethod.GET, "/api/assignment-requests/my").hasRole("AGENT")
                .requestMatchers(HttpMethod.GET, "/api/assignment-requests", "/api/assignment-requests/pending").hasAnyRole("SUPER_ADMIN", "MANAGER")
                .requestMatchers(HttpMethod.PATCH, "/api/assignment-requests/*/approve", "/api/assignment-requests/*/reject").hasAnyRole("SUPER_ADMIN", "MANAGER")

                //protect user management api
                .requestMatchers("/api/users", "/api/users/**")
                .hasRole("SUPER_ADMIN")

                // Managers can view their team agents.
                    .requestMatchers(
                        HttpMethod.GET,
                        "/api/property-assignees"
                    ).hasAnyRole("SUPER_ADMIN", "MANAGER")

                    // Managers can assign properties within their team.
                    .requestMatchers(
                        HttpMethod.PATCH,
                        "/api/properties/*/assign"
                    ).hasAnyRole("SUPER_ADMIN", "MANAGER")

                    // Managers can remove the working assignee from their properties.
                    .requestMatchers(
                        HttpMethod.DELETE,
                        "/api/properties/*/assignment"
                    ).hasAnyRole("SUPER_ADMIN", "MANAGER")

                    // Only Super Admin can create and manage transactions.
                        .requestMatchers(
                            HttpMethod.POST,
                            "/api/transactions"
                        ).hasRole("SUPER_ADMIN")

                        // Only Super Admin can view all transactions for now.
                        .requestMatchers(
                            HttpMethod.GET,
                            "/api/transactions",
                            "/api/transactions/*"
                        ).hasRole("SUPER_ADMIN")

                        // Agent transaction access will be implemented
                        // when the Agent Dashboard is created.
                        .requestMatchers(
                            HttpMethod.GET,
                            "/api/transactions/agent/**"
                        ).hasRole("SUPER_ADMIN")

                .anyRequest().permitAll()
            )

                .addFilterBefore(
                jwtAuthenticationFilter,
                UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(List.of(
            "http://localhost:5173",
            "https://frontend-rho-sand-51.vercel.app"
        ));

        configuration.setAllowedMethods(List.of(
            "GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"
        ));

        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(false);

        UrlBasedCorsConfigurationSource source =
            new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }
}
