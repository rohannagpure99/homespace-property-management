
package com.example.backend.repository;

// Import the AppUser entity.
import com.example.backend.entity.AppUser;

// Import Spring Data JPA repository.
import org.springframework.data.jpa.repository.JpaRepository;

// Import Java utility classes.
import java.util.Optional;
import java.util.List;
import java.util.Collection;

public interface UserRepository extends JpaRepository<AppUser, Long> {

    // ==========================================
    // 1. FIND USER BY EMAIL
    // ==========================================

    // Retrieve a registered user using their email.
    Optional<AppUser> findByEmail(String email);


    // ==========================================
    // 2. CHECK IF EMAIL ALREADY EXISTS
    // ==========================================

    // Prevent duplicate email registrations.
    boolean existsByEmail(String email);


    // ==========================================
    // 3. FIND USERS BY ROLE
    // ==========================================

    // Retrieve users matching the provided roles.
    // Used to load Managers and Agents for property assignment.
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select u from AppUser u where u.role = 'MANAGER' order by u.id")
    List<AppUser> lockManagers();

    List<AppUser> findByRoleIn(Collection<String> roles);

}
