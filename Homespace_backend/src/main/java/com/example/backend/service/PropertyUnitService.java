
package com.example.backend.service;

import com.example.backend.entity.Property;
import com.example.backend.entity.PropertyUnit;
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.PropertyUnitRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import com.example.backend.entity.Owner;
import com.example.backend.repository.OwnerRepository;

@Service
public class PropertyUnitService {

    private final PropertyUnitRepository unitRepository;
    private final PropertyRepository propertyRepository;
    private final OwnerRepository ownerRepository;

    // Constructor injection for repositories.

    public PropertyUnitService(
            PropertyUnitRepository unitRepository,
            PropertyRepository propertyRepository,
            OwnerRepository ownerRepository) {

        this.unitRepository = unitRepository;
        this.propertyRepository = propertyRepository;
        this.ownerRepository = ownerRepository;
    }

    // Validate the owner of an individual flat.
    private Owner requireFlatOwner(Owner suppliedOwner) {

        if (suppliedOwner == null
                || suppliedOwner.getId() == null) {
            throw new IllegalArgumentException(
                    "Flat owner is required"
            );
        }

        return ownerRepository.findById(suppliedOwner.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Selected flat owner does not exist"
                        )
                );
    }

    // Get all flats belonging to one apartment.
    public List<PropertyUnit> getUnitsByProperty(Long propertyId) {

        if (!propertyRepository.existsById(propertyId)) {
            throw new IllegalArgumentException("Property not found");
        }

        return unitRepository.findByProperty_Id(propertyId);
    }

    // Get available flats for SALE or RENT.
    public List<PropertyUnit> getAvailableUnitsByPurpose(
            Long propertyId, String purpose) {

        if (!propertyRepository.existsById(propertyId)) {
            throw new IllegalArgumentException("Property not found");
        }

        validatePurpose(purpose);

        return unitRepository
                .findByProperty_IdAndPurposeIgnoreCaseAndStatusIgnoreCase(
                        propertyId, purpose.trim(), "AVAILABLE");
    }

    // Validate flat purpose.
    private void validatePurpose(String purpose) {

        if (purpose == null
                || (!"SALE".equalsIgnoreCase(purpose.trim())
                && !"RENT".equalsIgnoreCase(purpose.trim()))) {

            throw new IllegalArgumentException(
                    "Purpose must be SALE or RENT");
        }
    }

    // Validate flat status.
    private void validateStatus(String status) {

        if (status == null
                || (!"AVAILABLE".equalsIgnoreCase(status.trim())
                && !"SOLD".equalsIgnoreCase(status.trim())
                && !"RENTED".equalsIgnoreCase(status.trim()))) {

            throw new IllegalArgumentException(
                    "Status must be AVAILABLE, SOLD or RENTED");
        }
    }

    // Keep the apartment's total flat count synchronized.
    private void updateTotalUnits(Property property) {

        long count = unitRepository.countByProperty_Id(
                property.getId());

        property.setTotalUnits((int) count);

        propertyRepository.save(property);
    }

    // Add a flat to an existing apartment.
    @Transactional
    public PropertyUnit addUnit(Long propertyId, PropertyUnit unit) {

        // Find the apartment.
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Property not found"));

        // Only apartments can contain individually managed flats.
        if (property.getPropertyType() == null
                || !property.getPropertyType().toLowerCase(Locale.ROOT)
                        .contains("apartment")) {

            throw new IllegalArgumentException(
                    "Individual units can only be added to apartments");
        }

        // Validate purpose and status.
        validatePurpose(unit.getPurpose());
        validateStatus(unit.getStatus());

        // Check duplicate flat number within this apartment.
        boolean duplicate = unitRepository
                .existsByProperty_IdAndUnitNumberIgnoreCase(
                        propertyId, unit.getUnitNumber().trim());

        if (duplicate) {
            throw new IllegalArgumentException(
                    "This flat number already exists in this apartment");
        }
        // Validate and assign the registered flat owner.
        unit.setOwner(requireFlatOwner(unit.getOwner()));

        // Connect the new flat to its apartment.
        unit.setId(null);
        unit.setProperty(property);
        unit.setUnitNumber(unit.getUnitNumber().trim());
        unit.setPurpose(unit.getPurpose().trim().toUpperCase(Locale.ROOT));
        unit.setStatus(unit.getStatus().trim().toUpperCase(Locale.ROOT));

        // Save the flat.
        PropertyUnit savedUnit = unitRepository.save(unit);

        // Update the apartment's total flat count.
        updateTotalUnits(property);

        return savedUnit;
    }

    // Update an existing flat belonging to a specific apartment.
    @Transactional
    public PropertyUnit updateUnit(
            Long propertyId,
            Long unitId,
            PropertyUnit updated) {

        // Find the existing flat.
        PropertyUnit existing = unitRepository.lockUnit(unitId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Flat not found"));
        if ("RESERVED".equals(existing.getStatus()))
            throw new IllegalArgumentException("Release the booking before editing or deleting this flat.");

        // Verify that the flat belongs to the requested apartment.
        if (!existing.getProperty().getId().equals(propertyId)) {
            throw new IllegalArgumentException(
                    "Flat does not belong to this apartment");
        }

        // Validate purpose and status.
        validatePurpose(updated.getPurpose());
        validateStatus(updated.getStatus());

        // Check whether another flat in this apartment uses this number.
        boolean duplicate = unitRepository
                .existsByProperty_IdAndUnitNumberIgnoreCaseAndIdNot(
                        propertyId,
                        updated.getUnitNumber().trim(),
                        unitId);

        if (duplicate) {
            throw new IllegalArgumentException(
                    "This flat number already exists in this apartment");
        }

        // Update flat information.
        existing.setUnitNumber(updated.getUnitNumber().trim());

        existing.setPurpose(
                updated.getPurpose().trim().toUpperCase(Locale.ROOT));

        existing.setPrice(updated.getPrice());

        existing.setStatus(
                updated.getStatus().trim().toUpperCase(Locale.ROOT));

        // Update flat owner if a new owner is selected.
        if (updated.getOwner() != null) {
            existing.setOwner(
                    requireFlatOwner(updated.getOwner())
            );
        }

        // Every flat must have a registered owner.
        if (existing.getOwner() == null) {
            throw new IllegalArgumentException(
                    "Flat owner is required"
            );
        }
        // Update flat owner if a new owner is selected.
        if (updated.getOwner() != null) {
            existing.setOwner(
                    requireFlatOwner(updated.getOwner())
            );
        }

    // Every flat must have a registered owner.
        if (existing.getOwner() == null) {
            throw new IllegalArgumentException(
                    "Flat owner is required"
            );
        }
        // Save updated flat.
        PropertyUnit savedUnit = unitRepository.save(existing);

        // Refresh the apartment's total flat count.
        updateTotalUnits(existing.getProperty());

        return savedUnit;
    }

    // Delete a flat.
    @Transactional
    public void deleteUnit(Long unitId) {

        // Find the flat.
        PropertyUnit existing = unitRepository.lockUnit(unitId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Flat not found"));
        if ("RESERVED".equals(existing.getStatus()))
            throw new IllegalArgumentException("Release the booking before editing or deleting this flat.");

        // Store the apartment before deleting the flat.
        Property property = existing.getProperty();

        // Delete the flat.
        unitRepository.delete(existing);
        unitRepository.flush();

        // Update the apartment's total flat count.
        updateTotalUnits(property);
    }
}
