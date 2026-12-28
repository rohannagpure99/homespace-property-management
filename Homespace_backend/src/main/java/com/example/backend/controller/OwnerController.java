package com.example.backend.controller;

import com.example.backend.entity.Owner;
import com.example.backend.service.OwnerService;
import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/owners")
@CrossOrigin(origins = "http://localhost:5173")
public class OwnerController {

    private final OwnerService ownerService;

    public OwnerController(OwnerService ownerService) {
        this.ownerService = ownerService;
    }

    @GetMapping
    public List<Owner> getAllOwners() {
        return ownerService.getAllOwners();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Owner> getOwnerById(
            @PathVariable Long id) {

        Owner owner = ownerService.getOwnerById(id);

        return owner == null
                ? ResponseEntity.notFound().build()
                : ResponseEntity.ok(owner);
    }

    @PostMapping
    public ResponseEntity<?> addOwner(
            @Valid @RequestBody Owner owner) {

        try {
            Owner saved = ownerService.addOwner(owner);

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(saved);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of("error", ex.getMessage()));

        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "Owner information conflicts with an existing record."
                    ));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateOwner(
            @PathVariable Long id,
            @Valid @RequestBody Owner owner) {

        try {
            Owner updated = ownerService.updateOwner(id, owner);

            return updated == null
                    ? ResponseEntity.notFound().build()
                    : ResponseEntity.ok(updated);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of("error", ex.getMessage()));

        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "Owner information conflicts with an existing record."
                    ));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteOwner(
            @PathVariable Long id) {

        try {
            boolean deleted = ownerService.deleteOwner(id);

            return deleted
                    ? ResponseEntity.noContent().build()
                    : ResponseEntity.notFound().build();

        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "This owner is assigned to a property, flat, or apartment and cannot be deleted."
                    ));
        }
    }
}
