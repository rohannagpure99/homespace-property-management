
package com.example.backend.service;

import com.example.backend.entity.Property;
import com.example.backend.repository.PropertyRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class GroqChatService {

    private final PropertyRepository propertyRepository;
    private final RestClient groqClient;

    private static final String MODEL = "openai/gpt-oss-120b";

    public GroqChatService(
            PropertyRepository propertyRepository,
            @Value("${groq.api.key}") String apiKey) {

        this.propertyRepository = propertyRepository;

        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException(
                    "GROQ_API_KEY environment variable is missing"
            );
        }

        this.groqClient = RestClient.builder()
                .baseUrl("https://api.groq.com/openai/v1")
                .defaultHeader(
                        "Authorization",
                        "Bearer " + apiKey
                )
                .build();
    }

    public String chat(String userMessage) {

        if (userMessage == null || userMessage.isBlank()) {
            return "Please enter your property question.";
        }

        String message = userMessage.trim();
        String normalized = message.toLowerCase(Locale.ROOT);

        // Get matching properties from local PostgreSQL.
        List<Property> properties = findMatchingProperties(normalized);

        // Convert database properties to text.
        String propertyContext = buildPropertyContext(properties);

        String systemPrompt = """
You are HomeSpace Assistant, a real estate chatbot.

Answer the user's questions using ONLY property information
provided from the HomeSpace PostgreSQL database.

RESPONSE FORMAT:
1. Reply in a short, natural paragraph of 2 to 3 lines.
2. Do not generate Markdown tables.
3. Do not generate HTML tables.
4. Do not use bullet points unless explicitly requested.
5. Mention only the most relevant property names, locations,
   prices, and availability.
6. Keep answers concise and easy to read on mobile screens.
7. If there are many matching properties, summarize them
   and offer to provide more details.
8. Never invent properties, prices, or availability.
9. If the requested information is not available in the
   database, clearly say so.
   
   PRICE FORMATTING RULES:
                   1. Always display property prices in Indian Rupees (₹).
                   2. Always follow the Indian numbering system.
                   3. Never use million, billion, or INR.
                   4. Display property sale prices in lakh and crore.
                   5. Display monthly rental prices in ₹ per month.
                   6. Never change the actual price stored in the database.
                   7. Always mention the correct property availability status.
                
                   PRICE FORMATTING EXAMPLES:
                   35000 = ₹35,000
                   3800000 = ₹38 lakh
                   4800000 = ₹48 lakh
                   8500000 = ₹85 lakh
                   9500000 = ₹95 lakh
                   10000000 = ₹1 crore
                   12500000 = ₹1.25 crore
                   15000000 = ₹1.5 crore
""" + "\n" + propertyContext;

        Map<String, Object> requestBody = Map.of(
                "model", MODEL,
                "temperature", 0.2,
                "messages", List.of(
                        Map.of(
                                "role", "system",
                                "content", systemPrompt
                        ),
                        Map.of(
                                "role", "user",
                                "content", message
                        )
                )
        );

        try {
            Map<String, Object> response = groqClient.post()
                    .uri("/chat/completions")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(new ParameterizedTypeReference<
                            Map<String, Object>>() {});

            if (response == null) {
                return "The chatbot returned an empty response.";
            }

            Object choicesObject = response.get("choices");

            if (!(choicesObject instanceof List<?> choices)
                    || choices.isEmpty()) {
                return "The chatbot could not generate a response.";
            }

            Object firstChoice = choices.get(0);

            if (!(firstChoice instanceof Map<?, ?> choiceMap)) {
                return "Invalid response received from Groq.";
            }

            Object messageObject = choiceMap.get("message");

            if (!(messageObject instanceof Map<?, ?> messageMap)) {
                return "Invalid chatbot message received.";
            }

            Object content = messageMap.get("content");

            if (content instanceof String reply && !reply.isBlank()) {
                return reply;
            }

            return "No chatbot reply was generated.";

        } catch (Exception exception) {
            // Avoid exposing API keys or sensitive details to users.
            System.err.println(
                    "Groq request failed: "
                            + exception.getClass().getSimpleName()
            );

            return "Sorry, I am unable to connect to the AI service "
                    + "right now. Please try again.";
        }
    }

    private List<Property> findMatchingProperties(String message) {

        String city = extractCity(message);
        String propertyType = extractPropertyType(message);
        String intent = extractIntent(message);
        String status = extractStatus(message);

        boolean propertyQuestion =
                message.contains("property")
                        || message.contains("properties")
                        || message.contains("home")
                        || message.contains("house")
                        || message.contains("flat")
                        || message.contains("apartment")
                        || message.contains("villa")
                        || message.contains("bungalow")
                        || message.contains("land")
                        || message.contains("plot")
                        || message.contains("pg")
                        || message.contains("rent")
                        || message.contains("buy")
                        || city != null;

        if (!propertyQuestion) {
            return List.of();
        }

        return propertyRepository.searchProperties(
                null,
                city,
                propertyType,
                null,
                null,
                null,
                intent,
                status
        );
    }

    private String extractCity(String message) {

        if (message.contains("nagpur")) return "Nagpur";
        if (message.contains("mumbai")) return "Mumbai";
        if (message.contains("pune")) return "Pune";
        if (message.contains("bhopal")) return "Bhopal";
        if (message.contains("ahmedabad")) return "Ahmedabad";
        if (message.contains("panaji")) return "Panaji";
        if (message.contains("jaipur")) return "Jaipur";
        if (message.contains("bengaluru")
                || message.contains("bangalore")) return "Bengaluru";
        if (message.contains("hyderabad")) return "Hyderabad";
        if (message.contains("lucknow")) return "Lucknow";
        if (message.contains("nashik")
                || message.contains("nasik")) return "Nashik";
        if (message.contains("delhi")) return "New Delhi";

        return null;
    }

    private String extractPropertyType(String message) {

        if (message.contains("apartment")
                || message.contains("flat")) {
            return "Apartment";
        }

        if (message.contains("villa")) return "Villa";
        if (message.contains("bungalow")) return "Bungalow";
        if (message.contains("house")) return "House";
        if (message.contains("plot")
                || message.contains("land")) return "Land";

        if (message.matches(".*\\bpg\\b.*")
                || message.contains("paying guest")) {
            return "PG";
        }

        return null;
    }

    private String extractIntent(String message) {

        if (message.contains("rent")
                || message.contains("rental")
                || message.contains("lease")) {
            return "RENT_HOME";
        }

        if (message.contains("buy land")
                || message.contains("buy plot")
                || message.contains("purchase land")
                || message.contains("purchase plot")) {
            return "BUY_LAND";
        }

        if (message.contains("buy")
                || message.contains("purchase")) {
            return "BUY_HOME";
        }

        return null;
    }

    private String extractStatus(String message) {

        if (message.contains("already rented")) {
            return "Rented";
        }

        if (message.contains("sold")) {
            return "Sold";
        }

        if (message.contains("available")) {
            return "Available";
        }

        return null;
    }

    private String buildPropertyContext(List<Property> properties) {

        if (properties == null || properties.isEmpty()) {
            return "No matching property records were found "
                    + "in the HomeSpace database.";
        }

        return properties.stream()
                .limit(30)
                .map(property -> """
                        Property ID: %s
                        Name: %s
                        Type: %s
                        City: %s
                        State: %s
                        Address: %s
                        Price: %s
                        Status: %s
                        Intent: %s
                        Bedrooms: %s
                        Bathrooms: %s
                        Area (sq ft): %s
                        Furnishing: %s
                        Amenities: %s
                        """.formatted(
                        property.getId(),
                        safe(property.getPropertyName()),
                        safe(property.getPropertyType()),
                        safe(property.getCity()),
                        safe(property.getState()),
                        safe(property.getAddress()),
                        property.getPrice() == null
                                ? "Not available"
                                : "INR " + property.getPrice(),
                        safe(property.getStatus()),
                        safe(property.getIntent()),
                        safe(property.getBedrooms()),
                        safe(property.getBathrooms()),
                        safe(property.getAreaSqFt()),
                        safe(property.getFurnishing()),
                        safe(property.getAmenities())
                ))
                .collect(Collectors.joining("\n---\n"));
    }

    private String safe(Object value) {
        return value == null ? "Not available" : value.toString();
    }
}
