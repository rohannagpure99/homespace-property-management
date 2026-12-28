package com.example.backend;

import com.example.backend.controller.BusinessController;
import com.example.backend.controller.BusinessController.Draft;
import com.example.backend.entity.BusinessEvent;
import com.example.backend.entity.BusinessRecord;
import com.example.backend.repository.UserRepository;
import jakarta.persistence.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BusinessControllerTest {
    private final EntityManager db = mock(EntityManager.class);
    private final BusinessController api = new BusinessController(db, mock(UserRepository.class));

    private Draft lead(Long staff) {
        return new Draft(3L, "Lead", "Buyer", "New", staff, null, null, "", 0L);
    }

    private void branch() {
        BusinessRecord branch = new BusinessRecord();
        branch.kind = "Branch";
        when(db.find(BusinessRecord.class, 3L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(branch);
    }

    @Test void branchRequired() {
        assertThrows(IllegalArgumentException.class, () -> api.create(lead(null), () -> "admin"));
        verify(db, never()).persist(any());
    }

    @Test void logsCreation() {
        branch();
        var row = api.create(lead(null), () -> "admin");
        verify(db).persist(row);
        verify(db).persist(argThat(value -> value instanceof BusinessEvent event
            && "admin".equals(event.actor) && "Created".equals(event.action)));
    }

    @Test void rejectsOtherTeam() {
        branch();
        TypedQuery<Long> query = mock(TypedQuery.class, RETURNS_SELF);
        when(db.createQuery(anyString(), eq(Long.class))).thenReturn(query);
        when(query.getSingleResult()).thenReturn(0L);
        assertThrows(IllegalArgumentException.class, () -> api.create(lead(11L), () -> "admin"));
        verify(db, never()).persist(any());
    }

    @Test void rejectsStaleChanges() {
        var row = new BusinessRecord();
        row.kind = "Lead";
        row.parentId = 3L;
        row.revision = 2L;
        when(db.find(BusinessRecord.class, 7L)).thenReturn(row);
        assertThrows(ResponseStatusException.class, () -> api.update(7L, lead(null), () -> "admin"));
    }
}
