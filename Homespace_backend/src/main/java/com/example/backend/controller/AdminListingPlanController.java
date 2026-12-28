package com.example.backend.controller;

import com.example.backend.entity.ListingPlan;
import com.example.backend.service.ListingPlanService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Handles property listing plans for the Super Admin dashboard.
@RestController
@RequestMapping("/api/admin/listing-plans")
public class AdminListingPlanController {

    private final ListingPlanService listingPlanService;

    // Connect the controller with our existing service.
    public AdminListingPlanController(
            ListingPlanService listingPlanService) {

        this.listingPlanService = listingPlanService;
    }

    // 1. Get all listing plans, including inactive plans.
    @GetMapping
    public ResponseEntity<List<ListingPlan>> getAllPlans() {

        return ResponseEntity.ok(
                listingPlanService.getAllPlans()
        );
    }

    // 2. Create a new property listing plan.
    @PostMapping
    public ResponseEntity<ListingPlan> createPlan(
            @RequestBody ListingPlan plan) {

        return ResponseEntity.ok(
                listingPlanService.createPlan(plan)
        );
    }

    // 3. Edit an existing listing plan.
    @PutMapping("/{id}")
    public ResponseEntity<ListingPlan> updatePlan(
            @PathVariable Long id,
            @RequestBody ListingPlan plan) {

        return ResponseEntity.ok(
                listingPlanService.updatePlan(id, plan)
        );
    }

    // 4. Activate or deactivate a listing plan.
    @PatchMapping("/{id}/status")
    public ResponseEntity<ListingPlan> updatePlanStatus(
            @PathVariable Long id,
            @RequestParam boolean active) {

        return ResponseEntity.ok(
                listingPlanService.updatePlanStatus(id, active)
        );
    }
}
