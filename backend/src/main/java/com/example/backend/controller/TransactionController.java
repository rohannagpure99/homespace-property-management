package com.example.backend.controller;

import com.example.backend.dto.TransactionRequest;
import com.example.backend.entity.PropertyTransaction;
import com.example.backend.service.TransactionService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionService transactionService;

    // Inject the transaction service.
    public TransactionController(
            TransactionService transactionService) {

        this.transactionService = transactionService;
    }

    // API 1: Get all property transactions.
    @GetMapping
    public ResponseEntity<List<PropertyTransaction>> getAllTransactions() {

        return ResponseEntity.ok(
                transactionService.getAllTransactions());
    }

    // API 2: Get transactions handled by an Agent/Manager.
    @GetMapping("/agent/{agentId}")
    public ResponseEntity<List<PropertyTransaction>> getTransactionsByAgent(
            @PathVariable Long agentId) {

        return ResponseEntity.ok(
                transactionService.getTransactionsByAgent(agentId));
    }

    // API 3: Get a transaction using its ID.
    @GetMapping("/{id}")
    public ResponseEntity<PropertyTransaction> getTransactionById(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                transactionService.getTransactionById(id));
    }

    // API 4: Create a new pending property transaction.
    // Only authenticated Super Admin users should access this endpoint.
    @PostMapping
    public ResponseEntity<PropertyTransaction> createTransaction(
            @RequestBody TransactionRequest request) {

        PropertyTransaction transaction =
                transactionService.createTransaction(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(transaction);
    }



    // API 5: Update a transaction's status.
    // Must be restricted to authorized users.
    @PatchMapping("/{id}/status")
    public ResponseEntity<PropertyTransaction> updateTransactionStatus(
            @PathVariable Long id,
            @RequestBody TransactionStatusRequest request) {

        PropertyTransaction transaction =
                transactionService.updateTransactionStatus(
                        id,
                        request.status());

        return ResponseEntity.ok(transaction);
    }

    // Request body for changing transaction status.
    public record TransactionStatusRequest(String status) {
    }

}