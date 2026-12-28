package com.example.backend.controller;

import com.example.backend.entity.PropertyUnit;
import com.example.backend.entity.UnitBooking;
import com.example.backend.repository.PropertyUnitRepository;
import jakarta.persistence.EntityManager;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/users/inventory")
@Transactional
public class InventoryController {
    private final EntityManager db;
    private final PropertyUnitRepository units;

    public InventoryController(EntityManager db, PropertyUnitRepository units) {
        this.db = db;
        this.units = units;
    }

    public record UnitView(Long id, Long projectId, String project, String number, String purpose, Double price, String status) {}
    public record Inventory(List<UnitView> units, List<UnitBooking> bookings) {}
    public record Request(@NotBlank @Size(max=120) String reference) {}

    @GetMapping
    @Transactional(readOnly=true)
    public Inventory inventory() {
        var flats = db.createQuery("select u from PropertyUnit u join fetch u.property order by u.property.id, u.unitNumber", PropertyUnit.class)
            .getResultList().stream().map(u -> new UnitView(u.getId(), u.getProperty().getId(),
                u.getProperty().getPropertyName(), u.getUnitNumber(), u.getPurpose(), u.getPrice(), u.getStatus())).toList();
        return new Inventory(flats, db.createQuery("from UnitBooking order by id desc", UnitBooking.class).getResultList());
    }

    @PostMapping("/{unitId}")
    public UnitBooking reserve(@PathVariable Long unitId, @Valid @RequestBody Request request, Principal actor) {
        var unit = units.lockUnit(unitId).orElseThrow(() -> new IllegalArgumentException("Flat missing."));
        if (!"AVAILABLE".equalsIgnoreCase(unit.getStatus()) || !"AVAILABLE".equalsIgnoreCase(unit.getProperty().getStatus()))
            throw new IllegalArgumentException("This property or flat is unavailable.");
        if (db.createQuery("select count(t) from PropertyTransaction t where t.propertyUnitId=:unit and t.status='PENDING'", Long.class)
                .setParameter("unit",unitId).getSingleResult() > 0)
            throw new IllegalArgumentException("Resolve the pending transaction first.");
        var booking = new UnitBooking();
        booking.unitId = unitId;
        booking.reference = request.reference().trim();
        booking.createdBy = actor.getName();
        booking.createdAt = Instant.now();
        unit.setStatus("RESERVED");
        db.persist(booking);
        return booking;
    }

    @PostMapping("/{unitId}/release/{bookingId}")
    public UnitBooking release(@PathVariable Long unitId, @PathVariable Long bookingId, Principal actor) {
        var unit = units.lockUnit(unitId).orElseThrow(() -> new IllegalArgumentException("Flat missing."));
        var booking = db.find(UnitBooking.class, bookingId);
        if (booking == null || !unitId.equals(booking.unitId) || booking.releasedAt != null || !"RESERVED".equals(unit.getStatus()))
            throw new IllegalArgumentException("Booking changed. Refresh inventory.");
        booking.releasedBy = actor.getName();
        booking.releasedAt = Instant.now();
        unit.setStatus("AVAILABLE");
        return booking;
    }
}
