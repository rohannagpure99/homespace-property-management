package com.example.backend.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
public class PropertyAssignmentEvent {
    @Id @GeneratedValue
    private Long id;
    private Long propertyId;
    private String action;
    private String actor;
    private String previousAssignee;
    private String newAssignee;
    private Instant occurredAt;

    protected PropertyAssignmentEvent() {}

    public PropertyAssignmentEvent(Long propertyId, String action, String actor,
                                   String previousAssignee, String newAssignee) {
        this.propertyId = propertyId;
        this.action = action;
        this.actor = actor;
        this.previousAssignee = previousAssignee;
        this.newAssignee = newAssignee;
        this.occurredAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getPropertyId() { return propertyId; }
    public String getAction() { return action; }
    public String getActor() { return actor; }
    public String getPreviousAssignee() { return previousAssignee; }
    public String getNewAssignee() { return newAssignee; }
    public Instant getOccurredAt() { return occurredAt; }
}
