
package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "listing_plans")
public class ListingPlan {

    // Unique ID for the listing plan.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Example: Basic, Premium or Featured.
    @Column(nullable = false)
    private String name;

    // Plan description.
    @Column(length = 1000)
    private String description;

    // Price of the listing plan.
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    // Number of days the plan remains active.
    @Column(nullable = false)
    private Integer durationDays;

    // Maximum number of property listings allowed.
    @Column(nullable = false)
    private Integer listingLimit;

    // Whether the plan is currently available.
    @Column(nullable = false)
    private boolean active = true;

    public ListingPlan() {
    }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public Integer getDurationDays() {
        return durationDays;
    }

    public void setDurationDays(Integer durationDays) {
        this.durationDays = durationDays;
    }

    public Integer getListingLimit() {
        return listingLimit;
    }

    public void setListingLimit(Integer listingLimit) {
        this.listingLimit = listingLimit;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
