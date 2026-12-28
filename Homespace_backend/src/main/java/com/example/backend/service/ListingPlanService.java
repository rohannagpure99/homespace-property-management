package com.example.backend.service;

import com.example.backend.entity.ListingPlan;
import com.example.backend.repository.ListingPlanRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class ListingPlanService {

    private final ListingPlanRepository listingPlanRepository;

    // Constructor injection for database operations.
    public ListingPlanService(ListingPlanRepository listingPlanRepository) {
        this.listingPlanRepository = listingPlanRepository;
    }

    // Get all listing plans, including inactive plans.
    public List<ListingPlan> getAllPlans() {
        return listingPlanRepository.findAll();
    }

    // Get only active listing plans.
    public List<ListingPlan> getActivePlans() {
        return listingPlanRepository.findByActiveTrue();
    }

    // Find a listing plan using its ID.
    public ListingPlan getPlanById(Long id) {
        return listingPlanRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Listing plan not found with ID: " + id
                        )
                );
    }

    // Create a new property listing plan.
    @Transactional
    public ListingPlan createPlan(ListingPlan plan) {

        // Validate the request.
        validatePlan(plan);

        // Prevent duplicate plan names.
        if (listingPlanRepository.existsByNameIgnoreCase(
                plan.getName().trim())) {

            throw new IllegalArgumentException(
                    "A listing plan with this name already exists."
            );
        }

        // Always create a new record.
        plan.setId(null);
        plan.setName(plan.getName().trim());
        plan.setActive(true);

        return listingPlanRepository.save(plan);
    }

    // Update an existing listing plan.
    @Transactional
    public ListingPlan updatePlan(Long id, ListingPlan updatedPlan) {

        validatePlan(updatedPlan);

        ListingPlan existingPlan = getPlanById(id);

        String newName = updatedPlan.getName().trim();

        // Check whether another plan already uses this name.
        if (!existingPlan.getName().equalsIgnoreCase(newName)
                && listingPlanRepository.existsByNameIgnoreCase(newName)) {

            throw new IllegalArgumentException(
                    "A listing plan with this name already exists."
            );
        }

        // Update the editable plan details.
        existingPlan.setName(newName);
        existingPlan.setDescription(updatedPlan.getDescription());
        existingPlan.setPrice(updatedPlan.getPrice());
        existingPlan.setDurationDays(updatedPlan.getDurationDays());
        existingPlan.setListingLimit(updatedPlan.getListingLimit());

        return listingPlanRepository.save(existingPlan);
    }

    // Activate or deactivate a listing plan.
    @Transactional
    public ListingPlan updatePlanStatus(Long id, boolean active) {

        ListingPlan plan = getPlanById(id);

        plan.setActive(active);

        return listingPlanRepository.save(plan);
    }

    // Check the required fields before saving a plan.
    private void validatePlan(ListingPlan plan) {

        if (plan == null) {
            throw new IllegalArgumentException(
                    "Listing plan details are required."
            );
        }

        if (plan.getName() == null || plan.getName().isBlank()) {
            throw new IllegalArgumentException(
                    "Listing plan name is required."
            );
        }

        if (plan.getPrice() == null
                || plan.getPrice().compareTo(BigDecimal.ZERO) < 0) {

            throw new IllegalArgumentException(
                    "Listing plan price cannot be negative."
            );
        }

        if (plan.getDurationDays() == null
                || plan.getDurationDays() <= 0) {

            throw new IllegalArgumentException(
                    "Plan duration must be greater than zero."
            );
        }

        if (plan.getListingLimit() == null
                || plan.getListingLimit() <= 0) {

            throw new IllegalArgumentException(
                    "Listing limit must be greater than zero."
            );
        }
    }
}
