package com.example.backend.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="unit_bookings")
public class UnitBooking {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    public Long id;
    public Long unitId;
    public String reference;
    public String createdBy;
    public Instant createdAt;
    public String releasedBy;
    public Instant releasedAt;
}
