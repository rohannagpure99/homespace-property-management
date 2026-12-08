package com.example.backend.dto;

public class AgentDashboardResponse {

    private long totalAssignedProperties;
    private long availableProperties;
    private long rentedProperties;
    private long soldProperties;

    //requird for json serialization/deseralization

    public AgentDashboardResponse(){

    }
    //constructor for creating dashboard response
    public AgentDashboardResponse(
            long totalAssignedProperties,
            long availableProperties,
            long rentedProperties,
            long soldProperties){

        this.totalAssignedProperties = totalAssignedProperties;
        this.availableProperties = availableProperties;
        this.rentedProperties = rentedProperties;
        this.soldProperties = soldProperties;
    }

    public long getTotalAssignedProperties(){
        return totalAssignedProperties;
    }

    public void setTotalAssignedProperties(long totalAssignedProperties){
        this.totalAssignedProperties = totalAssignedProperties;
    }

    public long getAvailableProperties(){
        return availableProperties;
    }

    public void setAvailableProperties(long availableProperties){
        this.availableProperties = availableProperties;
    }

    public long getRentedProperties() {
        return rentedProperties;
    }

    public void setRentedProperties(long rentedProperties){
        this.rentedProperties = rentedProperties;
    }

    public long getSoldProperties(){
        return soldProperties;
    }

    public void setSoldProperties(long soldProperties){
        this.soldProperties = soldProperties;
    }
}
