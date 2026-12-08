package com.example.backend.repository;

import com.example.backend.entity.ListingPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

// Handles listing plans available in HomeSpace.
public interface ListingPlanRepository
        extends JpaRepository<ListingPlan, Long> {

    // Retrieve plans that are currently active.
    List<ListingPlan> findByActiveTrue();

    // Check whether a plan already exists with this name.
    boolean existsByNameIgnoreCase(String name);
}
