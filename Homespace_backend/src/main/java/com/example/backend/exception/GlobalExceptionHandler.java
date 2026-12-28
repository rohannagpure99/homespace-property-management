package com.example.backend.exception;

// 1. IMPORT SPRING HTTP CLASSES

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;

// 2. IMPORT SPRING VALIDATION AND EXCEPTION CLASSES
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

// Handles custom HTTP exceptions thrown by service classes.
import org.springframework.web.server.ResponseStatusException;

// Handles simultaneous updates to the same database record.
import org.springframework.dao.OptimisticLockingFailureException;


// 3. IMPORT SPRING SECURITY EXCEPTIONS

import org.springframework.security.core.AuthenticationException;
import org.springframework.security.access.AccessDeniedException;


// 4. IMPORT LOGGING CLASSES

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;


// 5. IMPORT JAVA UTILITY CLASSES

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;


// GLOBAL EXCEPTION HANDLER
// Handles exceptions thrown by controllers throughout
// the HomeSpace application.

@RestControllerAdvice
public class GlobalExceptionHandler {

    // Logger used to display unexpected backend errors
    // in the IntelliJ IDEA console.

    private static final Logger logger =
            LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // 1. HANDLE VALIDATION ERRORS - HTTP 400
    // Handles invalid request fields checked using @Valid.
    // Example: Missing property name or invalid price.

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(
            MethodArgumentNotValidException ex) {

        Map<String, Object> errors = new LinkedHashMap<>();

        errors.put("timestamp", LocalDateTime.now());
        errors.put("status", 400);
        errors.put("error", "Validation Failed");

        // Collect all field validation messages.

        errors.put("message", ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(e -> e.getField() + ": " + e.getDefaultMessage())
                .toList());

        return ResponseEntity.badRequest().body(errors);
    }


    // 2. HANDLE INVALID JSON REQUEST BODY - HTTP 400
    // Handles malformed or missing JSON request bodies.

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidBody(
            HttpMessageNotReadableException ex) {

        return buildError(
                HttpStatus.BAD_REQUEST,
                "Invalid or missing JSON request body"
        );
    }

    // 3. HANDLE INVALID SERVICE INPUT - HTTP 400
    // Handles invalid values passed to service methods.

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgument(
            IllegalArgumentException ex) {

        return buildError(
                HttpStatus.BAD_REQUEST,
                ex.getMessage()
        );
    }

    // 4. HANDLE RESOURCE NOT FOUND - HTTP 404
    // Handles requests for unavailable URLs or resources.

    @ExceptionHandler({
            NoResourceFoundException.class,
            NoHandlerFoundException.class
    })
    public ResponseEntity<Map<String, Object>> handleNotFound(
            Exception ex) {

        return buildError(
                HttpStatus.NOT_FOUND,
                "The requested resource was not found."
        );
    }

    // 5. HANDLE INVALID URL PARAMETERS - HTTP 400
    // Example: Passing text instead of a numeric property ID.

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidParameter(
            MethodArgumentTypeMismatchException ex) {

        return buildError(
                HttpStatus.BAD_REQUEST,
                "Invalid value for parameter: " + ex.getName()
        );
    }

    // 6. HANDLE AUTHENTICATION ERRORS - HTTP 401
    // Handles requests without valid authentication.

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Map<String, Object>> handleAuthenticationError(
            AuthenticationException ex) {

        return buildError(
                HttpStatus.UNAUTHORIZED,
                "Please log in to access this resource."
        );
    }


    // 7. HANDLE ACCESS DENIED ERRORS - HTTP 403

    // Handles users without the required role or permissions.

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleAccessDenied(
            AccessDeniedException ex) {

        return buildError(
                HttpStatus.FORBIDDEN,
                "You do not have permission to access this resource."
        );
    }


    // 8. HANDLE CUSTOM HTTP EXCEPTIONS - NEW
    // Handles ResponseStatusException thrown by service classes.
    // Examples from AssignmentRequestService:
    // HTTP 400 - Invalid assignment request.
    // HTTP 401 - User is not authenticated.
    // HTTP 403 - User does not have permission.
    // HTTP 404 - Property or request not found.
    // HTTP 409 - Property already assigned.
    // HTTP 409 - Assignment request already pending.

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatus(
            ResponseStatusException ex) {

        // Get the original HTTP status from the exception.

        HttpStatusCode status = ex.getStatusCode();

        // Get the original validation message.

        String message = ex.getReason();

        // Do not expose internal server error details to clients.

        if (status.is5xxServerError()) {

            logger.error("Server-side HTTP exception", ex);

            message = "An unexpected server error occurred";

        } else {

            if (message == null || message.isBlank()) {
                message = "The request could not be completed.";
            }

            logger.debug(
                    "Request failed with HTTP status {}: {}",
                    status.value(),
                    message
            );
        }

        // Return the original HTTP status instead of HTTP 500.

        return buildError(status, message);
    }

    // 9. HANDLE SIMULTANEOUS DATABASE UPDATES - HTTP 409
    // Handles optimistic locking conflicts.
    // Example:
    // Manager and Super Admin try to approve or reject
    // the same assignment request at the same time.

    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, Object>> handleConcurrentUpdate(
            OptimisticLockingFailureException ex) {

        logger.warn("Concurrent database update detected", ex);

        return buildError(
                HttpStatus.CONFLICT,
                "This record was updated by another user. "
                        + "Please refresh the page and try again."
        );
    }

    // 10. HANDLE UNEXPECTED SERVER ERRORS - HTTP 500
    // Handles unexpected backend exceptions.
    // Logs the actual exception in the backend console
    // without exposing internal details to the frontend.

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleOtherErrors(
            Exception ex) {

        // Print the complete exception and stack trace.

        logger.error("Unexpected server error occurred", ex);

        return buildError(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "An unexpected server error occurred"
        );
    }

    // 11. BUILD CONSISTENT JSON ERROR RESPONSE
    // Reusable helper method for creating API error responses.

    private ResponseEntity<Map<String, Object>> buildError(
            HttpStatusCode status,
            String message) {

        Map<String, Object> error = new LinkedHashMap<>();

        // Find the standard HTTP status name.

        HttpStatus httpStatus = HttpStatus.resolve(status.value());

        // Store the current timestamp.

        error.put("timestamp", LocalDateTime.now());

        // Store the HTTP status code.

        error.put("status", status.value());

        // Store the HTTP error name.

        error.put(
                "error",
                httpStatus != null
                        ? httpStatus.getReasonPhrase()
                        : "HTTP Error"
        );

        // Store the user-friendly error message.

        error.put("message", message);

        // Return the response with the correct HTTP status.

        return ResponseEntity.status(status).body(error);
    }
}