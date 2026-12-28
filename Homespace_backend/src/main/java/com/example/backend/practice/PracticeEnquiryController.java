package com.example.backend.practice;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController //Makes the class a REST API controller
@RequestMapping("/api/practice/enquiries")
public class PracticeEnquiryController {

    private final PracticeEnquiryService service;

    public PracticeEnquiryController(
            PracticeEnquiryService service) {
        this.service = service;
    }

    // Create enquiry
    @PostMapping //Handles HTTP POST requests
    public PracticeEnquiry createEnquiry(
            @RequestBody PracticeEnquiry enquiry) {

        return service.saveEnquiry(enquiry);
    }

    // Get all enquiries
    @GetMapping //Handles HTTP GET requests
    public List<PracticeEnquiry> getAllEnquiries() {

        return service.getAllEnquiries();
    }

    // Get enquiry by ID
    @GetMapping("/{id}")    //Handles HTTP GET requests
    public PracticeEnquiry getEnquiryById(
            @PathVariable Long id) {        //Reads a value from the URL

        return service.getEnquiryById(id);
    }

    // Delete enquiry
    @DeleteMapping("/{id}")     //Handles HTTP DELETE requests
    public void deleteEnquiry(
            @PathVariable Long id) {   //Reads a value from the URL

        service.deleteEnquiry(id);
    }
}