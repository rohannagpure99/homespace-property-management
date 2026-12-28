package com.example.backend.controller;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Property;
import com.example.backend.repository.EnquiryRepository;
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.SiteVisitRepository;
import com.example.backend.repository.TenantRepository;
import com.example.backend.service.TerritoryService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/users/operations")
@Transactional(readOnly = true)
public class OperationsController {
    private final EnquiryRepository enquiries;
    private final SiteVisitRepository visits;
    private final TenantRepository tenants;
    private final PropertyRepository properties;
    private final TerritoryService territories;

    public OperationsController(EnquiryRepository enquiries, SiteVisitRepository visits, TenantRepository tenants,
                                PropertyRepository properties, TerritoryService territories) {
        this.enquiries = enquiries;
        this.visits = visits;
        this.tenants = tenants;
        this.properties = properties;
        this.territories = territories;
    }

    @GetMapping
    public Overview overview() {
        List<AppUser> managers = territories.managers();
        Map<String, List<Property>> byName = properties.findAll().stream()
                .filter(property -> property.getPropertyName() != null)
                .collect(Collectors.groupingBy(property -> property.getPropertyName().strip().toLowerCase(Locale.ROOT)));
        return new Overview(
                enquiries.findAll().stream().map(enquiry -> row(enquiry.getId(), enquiry.getFullName(),
                        enquiry.getPropertyName(), uniqueProperty(byName, enquiry.getPropertyName()),
                        enquiry.getAssignedAgent(), enquiry.getStatus(),
                        enquiry.getCreatedAt() == null ? null : enquiry.getCreatedAt().toString(), managers)).toList(),
                visits.findAll().stream().map(visit -> row(visit.getId(), visit.getVisitorName(), visit.getPropertyName(),
                        visit.getProperty() == null ? uniqueProperty(byName, visit.getPropertyName()) : visit.getProperty(),
                        visit.getAssignedAgent(), visit.getStatus(),
                        visit.getVisitDate() == null ? null : visit.getVisitDate() + (visit.getVisitTime() == null
                                ? "" : "T" + visit.getVisitTime()), managers)).toList());
    }

    @GetMapping("/properties/{id}/contacts")
    public Contacts contacts(@PathVariable Long id) {
        Property property = properties.findById(id).orElseThrow(() ->
                new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Property not found"));
        var owner = property.getOwner();
        Contact ownerContact = owner == null ? null : new Contact(owner.getName(), owner.getEmail(), owner.getPhone());
        List<Contact> tenantContacts = tenants.findAll().stream()
                .filter(tenant -> id.equals(tenant.getPropertyId()))
                .map(tenant -> new Contact(tenant.getFullName(), tenant.getEmail(), tenant.getPhone())).toList();
        return new Contacts(ownerContact, tenantContacts);
    }

    private Property uniqueProperty(Map<String, List<Property>> index, String name) {
        if (name == null) return null;
        List<Property> matches = index.getOrDefault(name.strip().toLowerCase(Locale.ROOT), List.of());
        return matches.size() == 1 ? matches.get(0) : null;
    }

    private Row row(Long id, String name, String propertyName, Property property, AppUser agent,
                    String status, String date, List<AppUser> managers) {
        Long managerId = property == null ? null : territories.responsibleManager(property, managers);
        if (managerId == null && agent != null) managerId = agent.getTeamManagerId();
        Long responsibleId = managerId;
        String manager = managers.stream().filter(user -> user.getId().equals(responsibleId))
                .map(AppUser::getEmail).findFirst().orElse(null);
        return new Row(id, name, property == null ? propertyName : property.getPropertyName(),
                property == null ? null : property.getId(), property == null ? null : property.getCity(),
                manager, agent == null ? null : agent.getEmail(), status, date);
    }

    public record Row(Long id, String name, String propertyName, Long propertyId, String city,
                      String manager, String agent, String status, String date) {}
    public record Overview(List<Row> enquiries, List<Row> visits) {}
    public record Contact(String name, String email, String phone) {}
    public record Contacts(Contact owner, List<Contact> tenants) {}
}
