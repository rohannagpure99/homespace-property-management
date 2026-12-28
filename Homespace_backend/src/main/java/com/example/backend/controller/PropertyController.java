package com.example.backend.controller;
import com.example.backend.entity.Property;
import com.example.backend.service.PropertyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/properties")
@CrossOrigin(origins = "http://localhost:5173")
public class PropertyController {

    private final PropertyService propertyService;
    public PropertyController(PropertyService propertyService) {
        this.propertyService = propertyService;
    }

    @GetMapping
            public List<Property> getAllProperties(

                    @RequestParam(required = false) String keyword,
                    @RequestParam(required = false) String city,
                    @RequestParam(required = false) String type,
                    @RequestParam(required = false) Integer bedrooms,
                    @RequestParam(required = false) Double minPrice,
                    @RequestParam(required = false) Double maxPrice,
                    @RequestParam(required = false) String intent,
                    @RequestParam(required = false) String status) {

                // Check whether at least one filter is provided.
                boolean hasFilters =
                        (keyword != null && !keyword.isBlank())
                        || (city != null && !city.isBlank())
                        || (type != null && !type.isBlank())
                        || bedrooms != null
                        || minPrice != null
                        || maxPrice != null
                        || (intent != null && !intent.isBlank())
                        || (status != null && !status.isBlank());

                // Search properties when filters are provided.
                if (hasFilters) {
                    return propertyService.searchProperties(
                            keyword,
                            city,
                            type,
                            bedrooms,
                            minPrice,
                            maxPrice,
                            intent,
                            status
                    );
                }

                // Return all properties when no filters are provided.
                return propertyService.getAllProperties();
            }

    @PostMapping
    public ResponseEntity<Property> addProperty(
            @Valid @RequestBody Property property) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(propertyService.addProperty(property));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Property> getPropertyById(
            @PathVariable Long id) {
        Property property = propertyService.getPropertyById(id);
        return property == null
                ? ResponseEntity.notFound().build()
                : ResponseEntity.ok(property);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Property> updateProperty(
            @PathVariable Long id,
            @Valid @RequestBody Property property) {
        Property updated = propertyService.updateProperty(id, property);
        return updated == null
                ? ResponseEntity.notFound().build()
                : ResponseEntity.ok(updated);
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProperty(
            @PathVariable Long id) {
        boolean deleted = propertyService.deleteProperty(id);
        return deleted
                ? ResponseEntity.noContent().build()
                : ResponseEntity.notFound().build();
    }
    @PatchMapping("/{id}/verification")
        public ResponseEntity<Property> updateVerificationStatus(
                @PathVariable Long id,
                @RequestParam boolean verified) {

        Property updated = propertyService.updateVerificationStatus(
                id,
                verified
        );

        return updated == null
                ? ResponseEntity.notFound().build()
                : ResponseEntity.ok(updated);
        }
}