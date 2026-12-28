package com.example.backend.dto;

import com.example.backend.entity.AssignmentStatus;
import java.time.LocalDateTime;

public class AssignmentRequestDTO {

    private long id;
    private Long propertyId;
    private String propertyName;
    private Long agentId;
    private String agentEmail;
    private AssignmentStatus status;
    private String rejectionReason;
    private String remarks;
    private LocalDateTime requestedAt;
    private LocalDateTime reviewedAt;
    private Long reviewedById;
    private String reviewedByEmail;
    private String reviewedByRole;

    //Default Constructor
    public AssignmentRequestDTO() {
    }

    //Getter Setter Method
    public long getId() {
        return id;
    }

    public void setId(long id) {
        this.id = id;
    }

    public Long getPropertyId() {
        return propertyId;
    }

    public void setPropertyId(Long propertyId) {
        this.propertyId = propertyId;
    }

    public String getPropertyName() {
        return propertyName;
    }

    public void setPropertyName(String propertyName) {
        this.propertyName = propertyName;
    }

    public Long getAgentId() {
        return agentId;
    }

    public void setAgentId(Long agentId) {
        this.agentId = agentId;
    }

    public String getAgentEmail() {
        return agentEmail;
    }

    public void setAgentEmail(String agentEmail) {
        this.agentEmail = agentEmail;
    }

    public AssignmentStatus getStatus() {
        return status;
    }

    public void setStatus(AssignmentStatus status) {
        this.status = status;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public String getRemarks() {
        return remarks;
    }

    public void setRemarks(String remarks) {
        this.remarks = remarks;
    }

    public LocalDateTime getRequestedAt() {
        return requestedAt;
    }

    public void setRequestedAt(LocalDateTime requestedAt) {
        this.requestedAt = requestedAt;
    }

    public LocalDateTime getReviewedAt() {
        return reviewedAt;
    }

    public void setReviewedAt(LocalDateTime reviewedAt) {
        this.reviewedAt = reviewedAt;
    }

    public Long getReviewedById() {
        return reviewedById;
    }

    public void setReviewedById(Long reviewedById) {
        this.reviewedById = reviewedById;
    }

    public String getReviewedByEmail() {
        return reviewedByEmail;
    }

    public void setReviewedByEmail(String reviewedByEmail) {
        this.reviewedByEmail = reviewedByEmail;
    }

    public String getReviewedByRole() {
        return reviewedByRole;
    }

    public void setReviewedByRole(String reviewedByRole) {
        this.reviewedByRole = reviewedByRole;
    }
}
