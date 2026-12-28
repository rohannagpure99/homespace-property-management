
package com.example.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "listing_subscriptions")
public class ListingSubscription {

    // Unique subscription ID.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // User who purchased the plan.
    @Column(nullable = false)
    private Long userId;

    // Listing plan selected by the user.
    @Column(nullable = false)
    private Long planId;

    // Subscription validity.
    private LocalDateTime startDate;
    private LocalDateTime endDate;

    // PENDING, ACTIVE, EXPIRED or CANCELLED.
    @Column(nullable = false)
    private String status = "PENDING";

    public ListingSubscription() {
    }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public Long getPlanId() {
        return planId;
    }

    public void setPlanId(Long planId) {
        this.planId = planId;
    }

    public LocalDateTime getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDateTime startDate) {
        this.startDate = startDate;
    }

    public LocalDateTime getEndDate() {
        return endDate;
    }

    public void setEndDate(LocalDateTime endDate) {
        this.endDate = endDate;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
