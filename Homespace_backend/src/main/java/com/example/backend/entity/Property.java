
package com.example.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "properties")
public class Property {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Property name is required")
    @Size(max = 100, message = "Property name cannot exceed 100 characters")
    private String propertyName;

    @NotBlank(message = "Property type is required")
    private String propertyType;

    @Column(name = "intent", length = 50)
    private String intent;

    @NotBlank(message = "Address is required")
    private String address;

    @NotBlank(message = "State is required")
    @Column(name = "state")
    private String state;

    @NotBlank(message = "City is required")
    @Column(name = "city")
    private String city;

    @Column(name = "image_url", length = 2048)
    private String imageUrl;

    @NotNull(message = "Price is required")
    @DecimalMin(value = "0.0", message = "Price cannot be negative")
    private Double price;

    @NotBlank(message = "Status is required")
    private String status;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "owner_id")
    private Owner owner;

    // Apartment secretary or society representative
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "secretary_id")
    private Owner secretary;

     // One Manager or Agent can manage multiple properties.
    // Each property can have one assigned user at a time.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_user_id")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private AppUser assignedUser;

    @Column(name = "managing_manager_id")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Long managingManagerId;

    public Long getManagingManagerId() {
        return managingManagerId;
    }

    public void setManagingManagerId(Long managingManagerId) {
        this.managingManagerId = managingManagerId;
    }

    public Long assignmentManagerId() {
        if (managingManagerId != null || assignedUser == null) return managingManagerId;
        return "MANAGER".equals(assignedUser.getRole())
                ? assignedUser.getId() : assignedUser.getTeamManagerId();
    }

    // Additional property details

    private Double areaSqFt;

    private Integer bedrooms;

    private Integer bathrooms;

    private Integer balconies;

    private Integer parkingSpaces;

    private String furnishing;

    private Integer floorNumber;

    private Integer totalFloors;

    private Integer yearBuilt;

    @Column(length = 2000)
    private String amenities;

    @Column(name = "total_units")
    private Integer totalUnits;

    // Property verification status
    @Column(name = "verified", nullable = false)
    private boolean verified = false;

    public Property() {
    }

    public Property(
            Long id,
            String propertyName,
            String propertyType,
            String address,
            Double price,
            String status) {
        this.id = id;
        this.propertyName = propertyName;
        this.propertyType = propertyType;
        this.address = address;
        this.price = price;
        this.status = status;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getPropertyName() {
        return propertyName;
    }

    public void setPropertyName(String propertyName) {
        this.propertyName = propertyName;
    }

    public String getPropertyType() {
        return propertyType;
    }

    public void setPropertyType(String propertyType) {
        this.propertyType = propertyType;
    }

    public String getIntent() {
        return intent;
    }

    public void setIntent(String intent) {
        this.intent = intent;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getState() {
    return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    @Column(name = "locality")
    private String locality;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "territory_assignment")
    private Boolean territoryAssignment;

    public String getLocality() {
        return locality;
    }

    public void setLocality(String locality) {
        this.locality = locality == null || locality.isBlank() ? null : locality.strip();
    }

    public boolean isTerritoryAssignment() {
        return Boolean.TRUE.equals(territoryAssignment);
    }

    public void setTerritoryAssignment(boolean value) {
        territoryAssignment = value;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public Double getPrice() {
        return price;
    }

    public void setPrice(Double price) {
        this.price = price;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Owner getOwner() {
        return owner;
    }

    public void setOwner(Owner owner) {
        this.owner = owner;
    }

    public Double getAreaSqFt() {
        return areaSqFt;
    }

    public void setAreaSqFt(Double areaSqFt) {
        this.areaSqFt = areaSqFt;
    }

    public Integer getBedrooms() {
        return bedrooms;
    }

    public void setBedrooms(Integer bedrooms) {
        this.bedrooms = bedrooms;
    }

    public Integer getBathrooms() {
        return bathrooms;
    }

    public void setBathrooms(Integer bathrooms) {
        this.bathrooms = bathrooms;
    }

    public Integer getBalconies() {
        return balconies;
    }

    public void setBalconies(Integer balconies) {
        this.balconies = balconies;
    }

    public Integer getParkingSpaces() {
        return parkingSpaces;
    }

    public void setParkingSpaces(Integer parkingSpaces) {
        this.parkingSpaces = parkingSpaces;
    }

    public String getFurnishing() {
        return furnishing;
    }

    public void setFurnishing(String furnishing) {
        this.furnishing = furnishing;
    }

    public Integer getFloorNumber() {
        return floorNumber;
    }

    public void setFloorNumber(Integer floorNumber) {
        this.floorNumber = floorNumber;
    }

    public Integer getTotalFloors() {
        return totalFloors;
    }

    public void setTotalFloors(Integer totalFloors) {
        this.totalFloors = totalFloors;
    }

    public Integer getYearBuilt() {
        return yearBuilt;
    }

    public void setYearBuilt(Integer yearBuilt) {
        this.yearBuilt = yearBuilt;
    }

    public String getAmenities() {
        return amenities;
    }

    public void setAmenities(String amenities) {
        this.amenities = amenities;
    }
    public Integer getTotalUnits() {
        return totalUnits;
    }

    public void setTotalUnits(Integer totalUnits) {
        this.totalUnits = totalUnits;
    }

    // Get property verification status
    public boolean isVerified() {
        return verified;
    }

    // Update property verification status
    public void setVerified(boolean verified) {
        this.verified = verified;
    }

     // Return the currently assigned user.
    public AppUser getAssignedUser() {
        return assignedUser;
    }

    // SET ASSIGNED MANAGER OR AGENT
    // Assign, reassign, or remove a user.
    public void setAssignedUser(AppUser assignedUser) {
        this.assignedUser = assignedUser;
    }


    // GET APARTMENT SECRETARY
    public Owner getSecretary() {
        return secretary;
    }

    // SET APARTMENT SECRETARY
    public void setSecretary(Owner secretary) {
        this.secretary = secretary;
    }

    
    
}
