package com.example.backend.controller;

import com.example.backend.entity.BusinessEvent;
import com.example.backend.entity.BusinessRecord;
import com.example.backend.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.security.Principal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import static java.util.Map.entry;

// The existing /api/users/** rule restricts this workspace to Super Admin.
@RestController
@RequestMapping("/api/users/business")
@Transactional
public class BusinessController {
    private final EntityManager db;
    private final UserRepository users;

    public BusinessController(EntityManager db, UserRepository users) {
        this.db = db;
        this.users = users;
    }

    private static final Map<String, List<String>> stages = Map.ofEntries(
        entry("Company", List.of("Active")),
        entry("Branch", List.of("Active")),
        entry("Member", List.of("Active")),
        entry("Lead", List.of("New", "Contacted", "Visit", "Negotiation", "Won", "Lost")),
        entry("Task", List.of("Open", "In progress", "Done")),
        entry("Document", List.of("Pending", "Verified", "Rejected")),
        entry("Invoice", List.of("Draft", "Issued", "Paid", "Cancelled")),
        entry("Expense", List.of("Submitted", "Approved", "Paid", "Rejected")),
        entry("Rent", List.of("Due", "Paid")),
        entry("Target", List.of("Open", "Achieved", "Missed")),
        entry("Campaign", List.of("Planned", "Running", "Finished")),
        entry("Ticket", List.of("Open", "In progress", "Resolved"))
    );

    public record Draft(Long parentId, @NotNull String kind, @NotBlank @Size(max=150) String title,
                        @NotBlank String status, Long staffId, LocalDate dueDate,
                        @DecimalMin("0") @Digits(integer=14, fraction=2) BigDecimal amount,
                        @Size(max=1500) String notes, Long revision) {}

    @GetMapping
    @Transactional(readOnly=true)
    public Map<String, Object> load() {
        return Map.of("stages", stages,
            "records", db.createQuery("from BusinessRecord order by id desc", BusinessRecord.class).getResultList(),
            "events", db.createQuery("from BusinessEvent order by id desc", BusinessEvent.class).getResultList());
    }

    @PostMapping
    public BusinessRecord create(@Valid @RequestBody Draft draft, Principal actor) {
        return save(new BusinessRecord(), draft, actor);
    }

    @PutMapping("/{id}")
    public BusinessRecord update(@PathVariable Long id, @Valid @RequestBody Draft draft, Principal actor) {
        BusinessRecord row = db.find(BusinessRecord.class, id);
        if (row == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        require(row.kind.equals(draft.kind()) && Objects.equals(row.parentId, draft.parentId()), "Cannot move records between branches.");
        if (!Objects.equals(row.revision, draft.revision()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Record changed. Refresh and try again.");
        if ("Member".equals(row.kind)) require(Objects.equals(row.staffId, draft.staffId()), "Cannot replace a member.");
        return save(row, draft, actor);
    }

    private BusinessRecord save(BusinessRecord row, Draft draft, Principal actor) {
        String kind = draft.kind();
        require(stages.getOrDefault(kind, List.of()).contains(draft.status()), "Unknown record type or status.");
        boolean company = kind.equals("Company");
        boolean branch = kind.equals("Branch");
        boolean member = kind.equals("Member");
        if (company) {
            require(draft.parentId() == null, "Company must be top level.");
        } else {
            require(draft.parentId() != null, "Choose a company or branch.");
            BusinessRecord parent = db.find(BusinessRecord.class, draft.parentId(), LockModeType.PESSIMISTIC_WRITE);
            require(parent != null && parent.kind.equals(branch ? "Company" : "Branch"), "Invalid company or branch.");
        }
        if (branch || company) require(draft.staffId() == null, "Assign staff through the branch.");
        if (member) {
            require(draft.staffId() != null, "Select a staff member.");
            var staff = users.findById(draft.staffId()).orElseThrow(() -> new IllegalArgumentException("Staff account missing."));
            require(Set.of("MANAGER", "AGENT").contains(staff.getRole()), "Select a manager or agent.");
            require(row.id != null || !belongsToBranch(draft), "Already in this branch.");
        } else if (draft.staffId() != null) {
            require(belongsToBranch(draft), "Select a member of this branch.");
        }
        if (Set.of("Rent","Invoice","Expense","Target").contains(kind))
            require(draft.amount() != null && draft.amount().signum() > 0, "Enter a positive amount.");
        if (Set.of("Task","Target","Rent").contains(kind)) require(draft.dueDate() != null, "Set a due date.");
        if ("Lost".equals(draft.status())) require(draft.notes() != null && !draft.notes().isBlank(), "Record the loss reason.");

        String change = row.id == null ? "Created" : row.status.equals(draft.status()) ? "Updated" : row.status + " → " + draft.status();
        row.parentId = draft.parentId();
        row.kind = kind;
        row.title = draft.title().trim();
        row.status = draft.status();
        row.staffId = draft.staffId();
        row.amount = draft.amount();
        row.dueDate = draft.dueDate();
        row.notes = draft.notes();
        if (row.id == null) db.persist(row);
        db.flush();
        BusinessEvent event = new BusinessEvent();
        event.recordId = row.id;
        event.actor = actor.getName();
        event.action = change;
        event.occurredAt = Instant.now();
        db.persist(event);
        return row;
    }

    private boolean belongsToBranch(Draft draft) {
        return db.createQuery("select count(r) from BusinessRecord r where r.kind='Member' and r.parentId=:branch and r.staffId=:staff", Long.class)
            .setParameter("branch", draft.parentId()).setParameter("staff", draft.staffId()).getSingleResult() > 0;
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new IllegalArgumentException(message);
    }
}
