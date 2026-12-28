
package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.Property;
import com.example.backend.entity.SiteVisit;

import com.example.backend.repository.PropertyRepository;
import com.example.backend.repository.SiteVisitRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
public class AgentSiteVisitService {

    private final AgentService agentService;
    private final PropertyRepository propertyRepository;
    private final SiteVisitRepository siteVisitRepository;

    // Constructor injection
    public AgentSiteVisitService(
            AgentService agentService,
            PropertyRepository propertyRepository,
            SiteVisitRepository siteVisitRepository) {

        this.agentService = agentService;
        this.propertyRepository = propertyRepository;
        this.siteVisitRepository = siteVisitRepository;
    }

    // Get visits belonging to the logged-in Agent
    @Transactional(readOnly = true)
    public List<SiteVisit> getMySiteVisits() {

        AppUser agent = agentService.getCurrentAgent();

        return siteVisitRepository.findByAssignedAgent_Id(
                agent.getId()
        );
    }

    // Schedule a visit for an assigned property
    @Transactional
    public SiteVisit scheduleVisit(
            Long propertyId,
            SiteVisit request) {

        AppUser agent = agentService.getCurrentAgent();

        // Check that the property belongs to this Agent
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Property not found"
                        )
                );

        if (property.getAssignedUser() == null ||
                !agent.getId().equals(
                        property.getAssignedUser().getId()
                )) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot schedule a visit for this property"
            );
        }

        // Do not schedule new visits for unavailable properties
        if (!"Available".equalsIgnoreCase(property.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This property is not available for a new visit"
            );
        }

        // Check required customer information
        if (request.getVisitorName() == null ||
                request.getVisitorName().isBlank() ||
                request.getPhone() == null ||
                request.getPhone().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Visitor name and phone are required"
            );
        }

        LocalDate date = request.getVisitDate();
        LocalTime time = request.getVisitTime();

        if (date == null || time == null ||
                date.atTime(time).isBefore(
                        java.time.LocalDateTime.now()
                )) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please select a valid future visit date and time"
            );
        }

        // Create a new visit instead of trusting client-supplied IDs
        SiteVisit visit = new SiteVisit();

        visit.setVisitorName(request.getVisitorName().trim());
        visit.setPhone(request.getPhone().trim());
        visit.setEmail(request.getEmail());
        visit.setVisitDate(date);
        visit.setVisitTime(time);
        visit.setNotes(request.getNotes());

        // Set trusted property and Agent relationships
        visit.setProperty(property);
        visit.setPropertyName(property.getPropertyName());
        visit.setAssignedAgent(agent);
        visit.setStatus("SCHEDULED");

        return siteVisitRepository.save(visit);
    }

    // Confirm an Agent's own scheduled visit
    @Transactional
    public SiteVisit confirmVisit(Long visitId) {

        AppUser agent = agentService.getCurrentAgent();

        SiteVisit visit = siteVisitRepository
                .findById(visitId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Site visit not found"
                        )
                );

        if (visit.getAssignedAgent() == null ||
                !agent.getId().equals(
                        visit.getAssignedAgent().getId()
                )) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot confirm this site visit"
            );
        }

        if (!"SCHEDULED".equalsIgnoreCase(
                visit.getStatus()
        )) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only scheduled visits can be confirmed"
            );
        }

        visit.setStatus("CONFIRMED");

        return siteVisitRepository.save(visit);
    }
}
