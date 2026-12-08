
package com.example.backend.controller;

import com.example.backend.entity.Property;
import com.example.backend.service.AgentService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

// Agent Controller
@RestController
@RequestMapping("/api/agent")
public class AgentController {

    private final AgentService agentService;

    // Constructor injection
    public AgentController(AgentService agentService) {
        this.agentService = agentService;
    }

    // Get dashboard statistics for logged-in Agent
    // GET /api/agent/dashboard
    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard() {

        Map<String, Object> statistics =
                agentService.getDashboardStatistics();

        return ResponseEntity.ok(statistics);
    }

    // Get properties assigned to logged-in Agent
    // GET /api/agent/properties
    @GetMapping("/properties")
    public ResponseEntity<List<Property>> getMyProperties() {

        List<Property> properties =
                agentService.getMyProperties();

        return ResponseEntity.ok(properties);
    }
}
