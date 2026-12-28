package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.ManagerTerritory;
import com.example.backend.entity.Property;
import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

@Service
public class TerritoryService {
    private final UserRepository users;
    private final PropertyRepository properties;

    public TerritoryService(UserRepository users, PropertyRepository properties) {
        this.users = users;
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    public TerritoryEditor editor(Long id) {
        AppUser manager = managers().stream().filter(user -> user.getId().equals(id)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Manager not found"));
        return new TerritoryEditor(Set.copyOf(manager.getTerritories()), locations());
    }

    @Transactional
    public TerritoryEditor save(Long id, List<ManagerTerritory> requested) {
        List<AppUser> managers = users.lockManagers();
        AppUser manager = managers.stream().filter(user -> user.getId().equals(id)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Manager not found"));
        Set<ManagerTerritory> locations = locations();
        Set<ManagerTerritory> grants = new LinkedHashSet<>();
        for (ManagerTerritory territory : requested) {
            if (territory == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a valid location");
            ManagerTerritory grant = location(territory.state(), territory.city(), territory.locality());
            if (!locations.contains(grant) && !manager.getTerritories().contains(grant)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a location from the property catalogue");
            }
            for (AppUser other : managers) {
                if (!other.getId().equals(id) && other.getTerritories().stream().anyMatch(existing -> overlaps(existing, grant))) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "This territory overlaps a grant for " + other.getEmail());
                }
            }
            grants.add(grant);
        }
        manager.getTerritories().clear();
        manager.getTerritories().addAll(grants);
        return new TerritoryEditor(Set.copyOf(grants), locations);
    }

    public List<AppUser> managers() {
        return users.findByRoleIn(List.of("MANAGER"));
    }

    public Long responsibleManager(Property property, List<AppUser> managers) {
        Long explicit = property.isTerritoryAssignment() ? null : property.assignmentManagerId();
        if (explicit != null) return explicit;
        ManagerTerritory location = location(property.getState(), property.getCity(), property.getLocality());
        return managers.stream()
                .filter(manager -> manager.getTerritories().stream().anyMatch(grant -> sameCity(grant, location)
                        && (grant.locality().isEmpty() || grant.locality().equals(location.locality()))))
                .map(AppUser::getId).findFirst().orElse(null);
    }

    public boolean mayManage(AppUser manager, Property property, List<AppUser> managers) {
        if (!Objects.equals(responsibleManager(property, managers), manager.getId())) return false;
        AppUser agent = property.getAssignedUser();
        return !property.isTerritoryAssignment() || agent == null
                || Objects.equals(agent.getTeamManagerId(), manager.getId());
    }

    private Set<ManagerTerritory> locations() {
        Set<ManagerTerritory> locations = new LinkedHashSet<>();
        for (Property property : properties.findAll()) {
            ManagerTerritory entry = location(property.getState(), property.getCity(), property.getLocality());
            if (entry.state().isEmpty() || entry.city().isEmpty()) continue;
            locations.add(location(entry.state(), entry.city(), ""));
            if (!entry.locality().isEmpty()) locations.add(entry);
        }
        return locations;
    }

    private static boolean overlaps(ManagerTerritory first, ManagerTerritory second) {
        return sameCity(first, second) && (first.locality().isEmpty() || second.locality().isEmpty()
                || first.locality().equals(second.locality()));
    }

    private static boolean sameCity(ManagerTerritory first, ManagerTerritory second) {
        return first.state().equals(second.state()) && first.city().equals(second.city());
    }

    private static ManagerTerritory location(String state, String city, String locality) {
        return new ManagerTerritory(key(state), key(city), key(locality));
    }

    private static String key(String value) {
        return value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
    }

    public record TerritoryEditor(Set<ManagerTerritory> grants, Set<ManagerTerritory> locations) {}
}
