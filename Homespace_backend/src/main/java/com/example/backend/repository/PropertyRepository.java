package com.example.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
import com.example.backend.entity.Property;

public interface PropertyRepository extends JpaRepository<Property, Long> {

    // Find properties by their exact name, ignoring uppercase/lowercase.
    List<Property> findByPropertyNameIgnoreCase(String propertyName);

    // 2. SEARCH PROPERTIES USING OPTIONAL FILTERS
    @Query(value = """
        SELECT p.*
        FROM properties p
        WHERE
            (
                CAST(:keyword AS text) IS NULL
                OR LOWER(COALESCE(p.property_name, '')) LIKE
                   '%' || LOWER(CAST(:keyword AS text)) || '%'
                OR LOWER(COALESCE(p.address, '')) LIKE
                   '%' || LOWER(CAST(:keyword AS text)) || '%'
                OR LOWER(COALESCE(p.city, '')) LIKE
                   '%' || LOWER(CAST(:keyword AS text)) || '%'
            )
            AND (
                CAST(:city AS text) IS NULL
                OR LOWER(p.city) = LOWER(CAST(:city AS text))
            )
            AND (
                CAST(:propertyType AS text) IS NULL
                OR LOWER(p.property_type) = LOWER(CAST(:propertyType AS text))
            )
            AND (
                CAST(:bedrooms AS integer) IS NULL
                OR p.bedrooms = CAST(:bedrooms AS integer)
            )
            AND (
                CAST(:minPrice AS double precision) IS NULL
                OR p.price >= CAST(:minPrice AS double precision)
            )
            AND (
                CAST(:maxPrice AS double precision) IS NULL
                OR p.price <= CAST(:maxPrice AS double precision)
            )
            AND (
                CAST(:intent AS text) IS NULL
                OR LOWER(p.intent) = LOWER(CAST(:intent AS text))
            )
            AND (
                CAST(:status AS text) IS NULL
                OR LOWER(p.status) = LOWER(CAST(:status AS text))
            )
        ORDER BY p.price ASC
        """, nativeQuery = true)
    List<Property> searchProperties(
            @Param("keyword") String keyword,
            @Param("city") String city,
            @Param("propertyType") String propertyType,
            @Param("bedrooms") Integer bedrooms,
            @Param("minPrice") Double minPrice,
            @Param("maxPrice") Double maxPrice,
            @Param("intent") String intent,
            @Param("status") String status
    );

    //agent module role assigned
    List<Property> findByAssignedUser_Id(Long agentId);

    // Lock property during assignment operations
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Property p WHERE p.id = :id")
    Optional<Property> findByIdForUpdate(@Param("id") Long id);
}
