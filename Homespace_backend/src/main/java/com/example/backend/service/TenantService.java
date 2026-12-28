
package com.example.backend.service;

import com.example.backend.entity.Property;
import com.example.backend.entity.PropertyUnit;
import com.example.backend.entity.Tenant;

import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.PropertyUnitRepository;
import com.example.backend.repository.TenantRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@Service
public class TenantService {

    //DATABASE REPOSITORIES


    // Access tenant records in PostgreSQL.
    private final TenantRepository tenantRepository;

    // Access property records in PostgreSQL.
    private final PropertyRepository propertyRepository;

    // Access apartment flat records in PostgreSQL.
    private final PropertyUnitRepository propertyUnitRepository;

    //  CONSTRUCTOR INJECTION

    public TenantService(
            TenantRepository tenantRepository,
            PropertyRepository propertyRepository,
            PropertyUnitRepository propertyUnitRepository
    ) {
        this.tenantRepository = tenantRepository;
        this.propertyRepository = propertyRepository;
        this.propertyUnitRepository = propertyUnitRepository;
    }

    // GET ALL TENANTS
    // API: GET /api/tenants

    @Transactional(readOnly = true)
    public List<Tenant> findAll() {
        return tenantRepository.findAll();
    }

    //  GET TENANT BY ID
    // API: GET /api/tenants/{id}

    @Transactional(readOnly = true)
    public Tenant findById(Long id) {
        return tenantRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Tenant not found"
                        )
                );
    }

    // 6. CREATE NEW TENANT
    // API: POST /api/tenants

    @Transactional
    public Tenant create(Tenant tenant) {

        // Set the default tenant status.
        tenant.setStatus(normalizeStatus(tenant.getStatus()));

        // Verify property and flat IDs.
        // Automatically populate property and unit names.
        validateAndPopulateAssignment(tenant);

        // Validate tenant information and lease dates.
        validateTenant(tenant);

        // Prevent conflicting leases.
        validateLeaseConflict(tenant, null);

        // Ensure PostgreSQL generates a new tenant ID.
        tenant.setId(null);

        // Save the tenant record.
        return tenantRepository.save(tenant);
    }

    // UPDATE EXISTING TENANT
    // API: PUT /api/tenants/{id}

    @Transactional
    public Tenant update(Long id, Tenant incoming) {

        // Retrieve the existing tenant.
        Tenant current = findById(id);

        // Prevent accidental property or flat reassignment.
        if (!Objects.equals(
                current.getPropertyId(),
                incoming.getPropertyId()
        ) || !Objects.equals(
                current.getUnitId(),
                incoming.getUnitId()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Property and flat assignments cannot be changed while editing a tenant"
            );
        }

        // Update personal information.
        current.setFullName(incoming.getFullName());
        current.setPhone(incoming.getPhone());
        current.setEmail(incoming.getEmail());

        // Update financial information.
        current.setMonthlyRent(incoming.getMonthlyRent());
        current.setSecurityDeposit(incoming.getSecurityDeposit());

        // Update lease information.
        current.setLeaseStart(incoming.getLeaseStart());
        current.setLeaseEnd(incoming.getLeaseEnd());
        current.setStatus(normalizeStatus(incoming.getStatus()));

        // Update address and notes.
        current.setPermanentAddress(incoming.getPermanentAddress());
        current.setNotes(incoming.getNotes());

        // Verify the existing assignment against PostgreSQL.
        // Also correct property name and unit number if needed.
        validateAndPopulateAssignment(current);

        // Validate the updated information.
        validateTenant(current);

        // Exclude this tenant's own ID from conflict checking.
        validateLeaseConflict(current, id);

        // Save changes to the existing record.
        return tenantRepository.save(current);
    }

    //  DELETE TENANT
    // API: DELETE /api/tenants/{id}

    @Transactional
    public void delete(Long id) {

        // Find the tenant before deleting.
        Tenant tenant = findById(id);

        // Delete only the selected tenant.
        tenantRepository.delete(tenant);
    }

    // 9. NORMALIZE TENANT STATUS
    private String normalizeStatus(String status) {

        // Use PENDING when status is missing.
        if (status == null || status.isBlank()) {
            return "PENDING";
        }

        String normalized = status.trim().toUpperCase();

        // Allow only supported tenant statuses.
        if (!List.of(
                "PENDING",
                "ACTIVE",
                "EXPIRED",
                "TERMINATED"
        ).contains(normalized)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid tenant status"
            );
        }

        return normalized;
    }

    //  VALIDATE PROPERTY AND FLAT ASSIGNMENT

    private void validateAndPopulateAssignment(Tenant tenant) {

        Long propertyId = tenant.getPropertyId();
        Long unitId = tenant.getUnitId();

        // A flat cannot be selected without a property.
        if (unitId != null && propertyId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Select a property before selecting a flat"
            );
        }

        // Preserve support for tenants without a property.
        // Clear manually supplied property/flat names.
        if (propertyId == null) {
            tenant.setPropertyName(null);
            tenant.setUnitNumber(null);
            return;
        }

        // Retrieve the property using its database ID.
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Selected property does not exist"
                        )
                );

        // Property name always comes from PostgreSQL.
        tenant.setPropertyName(property.getPropertyName());

        // No flat selected: this is a whole-property assignment.
        if (unitId == null) {
            tenant.setUnitNumber(null);
            return;
        }

        // Retrieve the selected flat using its database ID.
        PropertyUnit unit = propertyUnitRepository.lockUnit(unitId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Selected flat does not exist"
                        )
                );

        // Verify that the flat belongs to the selected property.
        if (unit.getProperty() == null ||
                !Objects.equals(
                        unit.getProperty().getId(),
                        propertyId
                )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Selected flat does not belong to the selected property"
            );
        }

        if ("RESERVED".equals(unit.getStatus()))
            throw new IllegalArgumentException("Release the booking before assigning a tenant.");

        // Unit number always comes from PostgreSQL.
        tenant.setUnitNumber(unit.getUnitNumber());
    }

    // 11. VALIDATE TENANT DETAILS AND LEASE DATES

    private void validateTenant(Tenant tenant) {

        // Tenant name is required.
        if (tenant.getFullName() == null ||
                tenant.getFullName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tenant name is required"
            );
        }

        // Phone number is required.
        if (tenant.getPhone() == null ||
                tenant.getPhone().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Phone number is required"
            );
        }

        // Monthly rent must be zero or greater.
        if (tenant.getMonthlyRent() == null ||
                tenant.getMonthlyRent().signum() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Monthly rent must be zero or more"
            );
        }

        // Security deposit cannot be negative.
        if (tenant.getSecurityDeposit() != null &&
                tenant.getSecurityDeposit().signum() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Security deposit cannot be negative"
            );
        }

        // Both lease dates are required.
        if (tenant.getLeaseStart() == null ||
                tenant.getLeaseEnd() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Both lease dates are required"
            );
        }

        // Lease end date must be later than lease start date.
        if (!tenant.getLeaseEnd().isAfter(
                tenant.getLeaseStart()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Lease end date must be after lease start date"
            );
        }
    }

    //  PREVENT CONFLICTING TENANT LEASES

    private void validateLeaseConflict(
            Tenant tenant,
            Long editingId
    ) {

        // Expired or terminated tenants do not reserve a unit.
        if (isNotOccupyingStatus(tenant.getStatus())) {
            return;
        }

        // A tenant without a property has no assignment to check.
        if (tenant.getPropertyId() == null) {
            return;
        }

        // Check existing tenants for overlapping assignments.
        boolean conflict = tenantRepository.findAll()
                .stream()
                .anyMatch(existing -> {

                    // Ignore the tenant currently being edited.
                    if (editingId != null &&
                            editingId.equals(existing.getId())) {
                        return false;
                    }

                    // Only ACTIVE and PENDING leases reserve space.
                    if (isNotOccupyingStatus(existing.getStatus())) {
                        return false;
                    }

                    // Check whether lease dates overlap.
                    boolean datesOverlap =
                            !tenant.getLeaseEnd().isBefore(
                                    existing.getLeaseStart()
                            )
                                    &&
                                    !tenant.getLeaseStart().isAfter(
                                            existing.getLeaseEnd()
                                    );

                    if (!datesOverlap) {
                        return false;
                    }

                    // A whole-property lease conflicts with every
                    // unit lease for that property, and vice versa.
                    if (!Objects.equals(
                            tenant.getPropertyId(),
                            existing.getPropertyId()
                    )) {
                        return false;
                    }

                    // A whole-property lease conflicts with all
                    // other assignments in the same property.
                    if (tenant.getUnitId() == null ||
                            existing.getUnitId() == null) {
                        return true;
                    }

                    // Two flat leases conflict only if they refer
                    // to the same flat.
                    return Objects.equals(
                            tenant.getUnitId(),
                            existing.getUnitId()
                    );
                });

        if (conflict) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This property or flat already has an overlapping active or pending lease"
            );
        }
    }

// CHECK WHETHER TENANT STATUS DOES NOT RESERVE PROPERTY
    private boolean isNotOccupyingStatus(String status) {

        // ACTIVE and PENDING tenants reserve the property.
        // EXPIRED and TERMINATED tenants do not.

        return !"ACTIVE".equalsIgnoreCase(status)
                && !"PENDING".equalsIgnoreCase(status);
    }
}
