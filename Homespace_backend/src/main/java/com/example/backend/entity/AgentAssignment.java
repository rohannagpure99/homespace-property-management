
package com.example.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

// =====================================================
// AGENT ASSIGNMENT ENTITY
// Stores property assignments made to agents
// =====================================================

@Entity
@Table(
        name = "agent_assignments",
        uniqueConstraints = @UniqueConstraint(
                columnNames = {"agent_id", "property_id"}
        )
)
public class AgentAssignment {

    // 1. PRIMARY KEY
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // 2. ASSIGNED AGENT
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "agent_id", nullable = false)
    private AppUser agent;

    // 3. ASSIGNED PROPERTY
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "property_id", nullable = false)
    private Property property;

    // 4. ASSIGNMENT DATE
    @Column(name = "assigned_at", nullable = false)
    private LocalDateTime assignedAt;

    // 5. DEFAULT CONSTRUCTOR
    public AgentAssignment() {
    }

    // 6. CONSTRUCTOR
    public AgentAssignment(AppUser agent, Property property) {
        this.agent = agent;
        this.property = property;
    }

    // 7. SET ASSIGNMENT DATE BEFORE INSERT
    @PrePersist
    public void onCreate() {
        if (assignedAt == null) {
            assignedAt = LocalDateTime.now();
        }
    }

    // 8. GETTERS AND SETTERS

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public AppUser getAgent() {
        return agent;
    }

    public void setAgent(AppUser agent) {
        this.agent = agent;
    }

    public Property getProperty() {
        return property;
    }

    public void setProperty(Property property) {
        this.property = property;
    }

    public LocalDateTime getAssignedAt() {
        return assignedAt;
    }

    public void setAssignedAt(LocalDateTime assignedAt) {
        this.assignedAt = assignedAt;
    }
}
