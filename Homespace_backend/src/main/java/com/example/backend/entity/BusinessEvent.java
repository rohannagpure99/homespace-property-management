package com.example.backend.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="business_events")
public class BusinessEvent {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    public Long id;
    public Long recordId;
    public String actor;
    public String action;
    public Instant occurredAt;
}
