package com.example.backend.repository;

import com.example.backend.entity.Owner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface OwnerRepository extends JpaRepository<Owner, Long> {

    // Find an existing owner by email
    Optional<Owner> findByEmailIgnoreCase(String email);

    // Find an existing owner by phone number
    Optional<Owner> findByPhone(String phone);

    // Check duplicate email
    boolean existsByEmailIgnoreCase(String email);

    // Check duplicate phone number
    boolean existsByPhone(String phone);

    // Check duplicate email when editing an owner
    boolean existsByEmailIgnoreCaseAndIdNot(
            String email,
            Long ownerId
    );

    // Check duplicate phone when editing an owner
    boolean existsByPhoneAndIdNot(
            String phone,
            Long ownerId
    );
}
