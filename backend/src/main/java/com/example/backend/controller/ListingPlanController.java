package com.example.backend.controller;

import com.example.backend.entity.ListingPlan;
import com.example.backend.service.ListingPlanService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Handles requests for viewing property listing plans.
@RestController
@RequestMapping("/api/listing-plans")
public class ListingPlanController {

    private final ListingPlanService listingPlanService;

    // Constructor injection for listing plan operations.
    public ListingPlanController(
            ListingPlanService listingPlanService) {

        this.listingPlanService = listingPlanService;
    }

    // Get only active listing plans.
    // This endpoint can be used on the public pricing page.
    @GetMapping
    public ResponseEntity<List<ListingPlan>> getActivePlans() {

        return ResponseEntity.ok(
                listingPlanService.getActivePlans()
        );
    }

    // Get details of an active listing plan by ID.
    @GetMapping("/{id}")
    public ResponseEntity<ListingPlan> getPlanById(
            @PathVariable Long id) {

        ListingPlan plan = listingPlanService.getPlanById(id);

        // Do not expose inactive plans through the public endpoint.
        if (!plan.isActive()) {
            return ResponseEntity.notFound().build();
        }

        return ResponseEntity.ok(plan);
    }

    // Get all listing plans for the Super Admin dashboard.
// This includes both active and inactive plans.
@GetMapping("/admin/all")
public ResponseEntity<List<ListingPlan>> getAllPlans() {

    return ResponseEntity.ok(
        listingPlanService.getAllPlans()
    );
}


// Create a new property listing plan.
@PostMapping("/admin/create")
public ResponseEntity<ListingPlan> createPlan(
        @RequestBody ListingPlan plan) {

    return ResponseEntity.ok(
        listingPlanService.createPlan(plan)
    );
}


// Update an existing listing plan.
@PutMapping("/admin/{id}")
public ResponseEntity<ListingPlan> updatePlan(
        @PathVariable Long id,
        @RequestBody ListingPlan plan) {

    return ResponseEntity.ok(
        listingPlanService.updatePlan(id, plan)
    );
    }

    // Activate or deactivate a listing plan.
    @PatchMapping("/admin/{id}/status")
    public ResponseEntity<ListingPlan> updatePlanStatus(
            @PathVariable Long id,
            @RequestParam boolean active) {

        return ResponseEntity.ok(
            listingPlanService.updatePlanStatus(id, active)
        );
    }
}
