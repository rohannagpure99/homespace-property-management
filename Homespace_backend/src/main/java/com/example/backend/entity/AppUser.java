
package com.example.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_users")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String role = "USER";

    @Column(name = "team_manager_id")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Long teamManagerId;

    public Long getTeamManagerId() {
        return teamManagerId;
    }

    public void setTeamManagerId(Long teamManagerId) {
        this.teamManagerId = teamManagerId;
    }

    @jakarta.persistence.ElementCollection
    @jakarta.persistence.CollectionTable(name = "manager_territories",
            joinColumns = @jakarta.persistence.JoinColumn(name = "manager_id"))
    @com.fasterxml.jackson.annotation.JsonIgnore
    private java.util.Set<ManagerTerritory> territories = new java.util.HashSet<>();

    public java.util.Set<ManagerTerritory> getTerritories() {
        return territories;
    }

    public AppUser() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }
}
