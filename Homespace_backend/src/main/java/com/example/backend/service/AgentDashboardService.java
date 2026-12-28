package com.example.backend.service;

import com.example.backend.dto.AgentDashboardResponse;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import  java.util.Map;

//agent dashboard service
@Service
public class AgentDashboardService {

    private final AgentService agentService;

    //constructor injection
    public AgentDashboardService(AgentService agentService){
        this.agentService = agentService;
    }
     //Get Dashboard Statistics

    @Transactional(readOnly = true)
    public AgentDashboardResponse getDashboardStatics(){

        //Resuse authenticted agent logic

        Map<String, Object> stats =
                agentService.getDashboardStatistics();

        //convert existing dashboard into current DTO

        return new AgentDashboardResponse(

                ((Number) stats.get("totalAssignedProperties")).longValue(),
                ((Number) stats.get("AvailableProperties")).longValue(),
                ((Number) stats.get("rentedProperties")).longValue(),
                ((Number) stats.get("soldproperties")).longValue()
        );
    }
}
