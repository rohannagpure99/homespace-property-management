package com.example.backend.repository;

import com.example.backend.entity.PropertyAssignmentEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PropertyAssignmentEventRepository extends JpaRepository<PropertyAssignmentEvent, Long> {
    List<PropertyAssignmentEvent> findByPropertyIdOrderByOccurredAtDescIdDesc(Long propertyId);
}
