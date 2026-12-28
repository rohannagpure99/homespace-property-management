package com.example.backend.repository;

import com.example.backend.entity.PropertyUnit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

// Repository for managing individual apartment flats.
public interface PropertyUnitRepository
        extends JpaRepository<PropertyUnit, Long> {

    // Serialize reservations with edits and transactions for the same flat.
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select u from PropertyUnit u where u.id = :id")
    java.util.Optional<PropertyUnit> lockUnit(@org.springframework.data.repository.query.Param("id") Long id);

    // Get all flats belonging to one apartment.
    List<PropertyUnit> findByProperty_Id(Long propertyId);

    // Count all flats belonging to one apartment.
    long countByProperty_Id(Long propertyId);

    // Check whether a flat number already exists in an apartment.
    boolean existsByProperty_IdAndUnitNumberIgnoreCase(
            Long propertyId,
            String unitNumber);

    // Check duplicate flat numbers while excluding the current flat.
    boolean existsByProperty_IdAndUnitNumberIgnoreCaseAndIdNot(
            Long propertyId,
            String unitNumber,
            Long unitId);

    // Get flats by apartment, purpose and status.
    List<PropertyUnit> findByProperty_IdAndPurposeIgnoreCaseAndStatusIgnoreCase(
            Long propertyId,
            String purpose,
            String status);

    // MANAGER DASHBOARD STATISTICS Count available, sold or rented flats.
    long countByStatusIgnoreCase(String status);

    // Count flats available for sale or rent.
    long countByPurposeIgnoreCaseAndStatusIgnoreCase(
            String purpose,
            String status);

    // Get all rented flats for Tenant Management.
    List<PropertyUnit> findByStatusIgnoreCase(String status);
}