package com.example.backend.practice;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class PracticeEnquiryService {
    public PracticeEnquiryRepository getRepository() {
        return repository;
    }

    private final PracticeEnquiryRepository repository;

    public PracticeEnquiryService(
            PracticeEnquiryRepository repository) {
        this.repository = repository;
    }

    // Save an enquiry
    public PracticeEnquiry saveEnquiry(
            PracticeEnquiry enquiry) {

        return repository.save(enquiry);
    }

    // Get all enquiries
    public List<PracticeEnquiry> getAllEnquiries() {

        return repository.findAll();
    }

    // Get enquiry by ID
    public PracticeEnquiry getEnquiryById(Long id) {

        return repository.findById(id).orElse(null);
    }

    // Delete enquiry
    public void deleteEnquiry(Long id) {

        repository.deleteById(id);
    }
}