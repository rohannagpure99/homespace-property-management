package com.example.backend.repository;

import com.example.backend.entity.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TenantRepository extends JpaRepository<Tenant, Long> {

    // Existing method
    boolean existsByUnitIdAndStatusIgnoreCase(
            Long unitId,
            String status
    );

    // Get tenants assigned to a property.
    List<Tenant> findByPropertyId(Long propertyId);

    // Get tenants assigned to a flat.
    List<Tenant> findByUnitId(Long unitId);
}