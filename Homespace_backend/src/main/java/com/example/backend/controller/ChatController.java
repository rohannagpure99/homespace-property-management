
package com.example.backend.controller;

import com.example.backend.service.GroqChatService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@CrossOrigin(origins = "http://localhost:5173")
public class ChatController {

    private final GroqChatService groqChatService;

    public ChatController(GroqChatService groqChatService) {
        this.groqChatService = groqChatService;
    }

    @PostMapping
    public ResponseEntity<Map<String, String>> chat(
            @RequestBody Map<String, Object> request) {

        // Validate request message
        Object messageObject = request.get("message");

        if (!(messageObject instanceof String)) {
            return ResponseEntity.badRequest().body(
                    Map.of("error", "Message must be a valid string.")
            );
        }

        String message = ((String) messageObject).trim();

        if (message.isBlank()) {
            return ResponseEntity.badRequest().body(
                    Map.of("error", "Message cannot be empty.")
            );
        }

        if (message.length() > 2000) {
            return ResponseEntity.badRequest().body(
                    Map.of("error",
                            "Message cannot exceed 2000 characters.")
            );
        }

        // Call GroqChatService
        String answer = groqChatService.chat(message);

        // Return response to React frontend
        return ResponseEntity.ok(
                Map.of("reply", answer)
        );
    }
}
