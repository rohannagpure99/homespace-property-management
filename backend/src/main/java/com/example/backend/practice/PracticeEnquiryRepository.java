package com.example.backend.practice;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PracticeEnquiryRepository
        extends JpaRepository<PracticeEnquiry, Long> {

}