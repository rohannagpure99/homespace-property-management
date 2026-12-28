package com.example.backend.controller;

import com.example.backend.entity.PropertyUnit;
import com.example.backend.service.PropertyUnitService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/properties/{propertyId}/units")
public class PropertyUnitController {

    private final PropertyUnitService unitService;

    // Constructor injection for PropertyUnitService.
    public PropertyUnitController(PropertyUnitService unitService) {
        this.unitService = unitService;
    }

    // 1. Get all flats belonging to a particular apartment.
    @GetMapping
    public ResponseEntity<List<PropertyUnit>> getUnits(
            @PathVariable Long propertyId) {

        List<PropertyUnit> units =
                unitService.getUnitsByProperty(propertyId);

        return ResponseEntity.ok(units);
    }

    // 2. Get available flats for SALE or RENT.
    @GetMapping("/available")
    public ResponseEntity<List<PropertyUnit>> getAvailableUnits(
            @PathVariable Long propertyId,
            @RequestParam String purpose) {

        // Accept only SALE or RENT.
        if (!"SALE".equalsIgnoreCase(purpose)
                && !"RENT".equalsIgnoreCase(purpose)) {

            return ResponseEntity.badRequest().build();
        }

        List<PropertyUnit> units =
                unitService.getAvailableUnitsByPurpose(
                        propertyId, purpose);

        return ResponseEntity.ok(units);
    }

    // 3. Add a new flat to an existing apartment.
    @PostMapping
    public ResponseEntity<?> addUnit(
            @PathVariable Long propertyId,
            @Valid @RequestBody PropertyUnit unit) {

        try {
            PropertyUnit savedUnit =
                    unitService.addUnit(propertyId, unit);

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(savedUnit);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", ex.getMessage()));
        }
    }

    // 4. Update an existing flat.
    @PutMapping("/{unitId}")
    public ResponseEntity<?> updateUnit(
            @PathVariable Long propertyId,
            @PathVariable Long unitId,
            @Valid @RequestBody PropertyUnit unit) {

        try {
            PropertyUnit updatedUnit =
                    unitService.updateUnit(
                            propertyId, unitId, unit);

            return ResponseEntity.ok(updatedUnit);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", ex.getMessage()));
        }
    }

    // 5. Delete a flat from an apartment.
    @DeleteMapping("/{unitId}")
    public ResponseEntity<Map<String, String>> deleteUnit(
            @PathVariable Long propertyId,
            @PathVariable Long unitId) {

        // Get all flats belonging to this apartment.
        List<PropertyUnit> units =
                unitService.getUnitsByProperty(propertyId);

        // Check whether the requested flat belongs to this apartment.
        boolean belongsToProperty = units.stream()
                .anyMatch(unit ->
                        unit.getId().equals(unitId));

        if (!belongsToProperty) {
            return ResponseEntity.notFound().build();
        }

        // Delete the flat.
        unitService.deleteUnit(unitId);

        return ResponseEntity.ok(
                Map.of("message", "Flat deleted successfully"));
    }


    // Get rented flats belonging to the selected property.
    @GetMapping("/rented")
    public ResponseEntity<List<PropertyUnit>> getRentedUnits(
            @PathVariable Long propertyId) {

        List<PropertyUnit> rentedUnits =
                unitService.getUnitsByProperty(propertyId)
                        .stream()
                        .filter(unit ->
                                "RENTED".equalsIgnoreCase(unit.getStatus()))
                        .toList();

        return ResponseEntity.ok(rentedUnits);
    }
}
