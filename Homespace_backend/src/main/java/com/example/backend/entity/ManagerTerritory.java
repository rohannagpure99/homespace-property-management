package com.example.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public record ManagerTerritory(
        @Column(name = "state_name", nullable = false) String state,
        @Column(name = "city_name", nullable = false) String city,
        @Column(name = "locality_name", nullable = false) String locality) {}
