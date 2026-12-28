
package com.example.backend.controller;

import com.example.backend.service.SettingsService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

// HomeSpace Settings Management Controller
@RestController
@RequestMapping("/api/settings")
@CrossOrigin(origins = "http://localhost:5173")
public class SettingsController {

    // 1. Connect SettingsService
    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    // 2. GET API - Fetch settings from Supabase
    @GetMapping
    public Map<String, Object> getSettings() {
        return settingsService.getSettings();
    }

    // 3. PUT API - Update platform settings
    // Map allows updating only selected fields.
    @PutMapping
    public Map<String, Object> updateSettings(
            @RequestBody Map<String, Object> changes) {

        return settingsService.updateSettings(changes);
    }

    // 4. Handle invalid settings values
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleError(
            IllegalArgumentException exception) {

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of("error", exception.getMessage()));
    }
}
