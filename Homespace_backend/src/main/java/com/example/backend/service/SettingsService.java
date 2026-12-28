package com.example.backend.service;

import com.example.backend.entity.Settings;
import com.example.backend.repository.SettingsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Service
public class SettingsService {
    private final SettingsRepository repository;

    // 1. Only these frontend setting names may be updated.
    private static final Set<String> ALLOWED = Set.of(
        "platformName", "supportEmail", "supportPhone", "currency",
        "rentalRate", "saleRate", "rentalStaffPool", "saleStaffPool",
        "directAdmin", "managerAdmin", "managerShare", "agentAdmin",
        "agentManager", "agentShare", "paymentGateway",
        "allowManualVerification", "ownerSettlementMode",
        "newPropertyAlert", "newTransactionAlert", "paymentAlert",
        "commissionAlert", "maintenanceMode", "requireStrongPassword",
        "sessionTimeout"
    );

    public SettingsService(SettingsRepository repository) {
        this.repository = repository;
    }

    // 2. Load the single platform settings row, or create one if absent.
    @Transactional
    public Settings getSettingsEntity() {
        Settings settings = repository.findFirstByOrderByIdAsc();
        return settings == null ? repository.save(new Settings()) : settings;
    }

   // 3. Return frontend-friendly field names instead of raw entity names.
        @Transactional
        public Map<String, Object> getSettings() {

            // Fetch settings from Supabase and convert to frontend format.
            return toResponse(getSettingsEntity());
        }

        // 4. Convert database settings into frontend-friendly JSON.
        private Map<String, Object> toResponse(Settings s) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("platformName", s.getPlatformName());
        data.put("supportEmail", s.getSupportEmail());
        data.put("supportPhone", s.getSupportPhone());
        data.put("currency", s.getCurrency());
        data.put("rentalRate", s.getRentalBrokerageRate());
        data.put("saleRate", s.getSaleBrokerageRate());
        data.put("rentalStaffPool", s.getRentalStaffPool());
        data.put("saleStaffPool", s.getSaleStaffPool());
        data.put("directAdmin", s.getDirectAdmin());
        data.put("managerAdmin", s.getManagerAdmin());
        data.put("managerShare", s.getManagerShare());
        data.put("agentAdmin", s.getAgentAdmin());
        data.put("agentManager", s.getAgentManager());
        data.put("agentShare", s.getAgentShare());
        data.put("paymentGateway", s.getPaymentGateway());
        data.put("allowManualVerification", s.isManualPaymentVerification());
        data.put("ownerSettlementMode", s.getOwnerSettlementMode());
        data.put("newPropertyAlert", s.isNewPropertyAlerts());
        data.put("newTransactionAlert", s.isTransactionAlerts());
        data.put("paymentAlert", s.isPaymentAlerts());
        data.put("commissionAlert", s.isCommissionAlerts());
        data.put("maintenanceMode", s.isMaintenanceMode());
        data.put("requireStrongPassword", s.isRequireStrongPassword());
        data.put("sessionTimeout", s.getSessionTimeout());
        return data;
    }

    // 4. Validate all submitted values before modifying the database row.
    @Transactional
    public Map<String, Object> updateSettings(Map<String, Object> changes) {
        if (changes == null || changes.isEmpty())
            throw new IllegalArgumentException("No settings were provided.");
        for (String key : changes.keySet())
            if (!ALLOWED.contains(key))
                throw new IllegalArgumentException("Unsupported setting: " + key);

        Settings s = getSettingsEntity();
        if (changes.containsKey("platformName")) s.setPlatformName(readText(changes, "platformName"));
        if (changes.containsKey("supportEmail")) s.setSupportEmail(readText(changes, "supportEmail"));
        if (changes.containsKey("supportPhone")) s.setSupportPhone(readText(changes, "supportPhone"));
        if (changes.containsKey("currency")) s.setCurrency(readText(changes, "currency"));
        if (changes.containsKey("rentalRate")) s.setRentalBrokerageRate(readPercent(changes, "rentalRate"));
        if (changes.containsKey("saleRate")) s.setSaleBrokerageRate(readPercent(changes, "saleRate"));
        if (changes.containsKey("rentalStaffPool")) s.setRentalStaffPool(readPercent(changes, "rentalStaffPool"));
        if (changes.containsKey("saleStaffPool")) s.setSaleStaffPool(readPercent(changes, "saleStaffPool"));
        if (changes.containsKey("directAdmin")) s.setDirectAdmin(readPercent(changes, "directAdmin"));
        if (changes.containsKey("managerAdmin")) s.setManagerAdmin(readPercent(changes, "managerAdmin"));
        if (changes.containsKey("managerShare")) s.setManagerShare(readPercent(changes, "managerShare"));
        if (changes.containsKey("agentAdmin")) s.setAgentAdmin(readPercent(changes, "agentAdmin"));
        if (changes.containsKey("agentManager")) s.setAgentManager(readPercent(changes, "agentManager"));
        if (changes.containsKey("agentShare")) s.setAgentShare(readPercent(changes, "agentShare"));
        if (changes.containsKey("paymentGateway")) s.setPaymentGateway(readText(changes, "paymentGateway"));
        if (changes.containsKey("allowManualVerification")) s.setManualPaymentVerification(readBoolean(changes, "allowManualVerification"));
        if (changes.containsKey("ownerSettlementMode")) s.setOwnerSettlementMode(readText(changes, "ownerSettlementMode"));
        if (changes.containsKey("newPropertyAlert")) s.setNewPropertyAlerts(readBoolean(changes, "newPropertyAlert"));
        if (changes.containsKey("newTransactionAlert")) s.setTransactionAlerts(readBoolean(changes, "newTransactionAlert"));
        if (changes.containsKey("paymentAlert")) s.setPaymentAlerts(readBoolean(changes, "paymentAlert"));
        if (changes.containsKey("commissionAlert")) s.setCommissionAlerts(readBoolean(changes, "commissionAlert"));
        if (changes.containsKey("maintenanceMode")) s.setMaintenanceMode(readBoolean(changes, "maintenanceMode"));
        if (changes.containsKey("requireStrongPassword")) s.setRequireStrongPassword(readBoolean(changes, "requireStrongPassword"));
        if (changes.containsKey("sessionTimeout")) s.setSessionTimeout(readTimeout(changes, "sessionTimeout"));

        // 5. Validate commission distribution totals.
        requireTotal("Direct deal", s.getDirectAdmin());
        requireTotal("Manager deal", s.getManagerAdmin(), s.getManagerShare());
        requireTotal("Agent deal", s.getAgentAdmin(), s.getAgentManager(), s.getAgentShare());
        if (s.getPlatformName().isBlank())
            throw new IllegalArgumentException("Platform name is required.");
        if (!"INR".equals(s.getCurrency()))
            throw new IllegalArgumentException("Only INR is supported.");
        if (!Set.of("NOT_CONFIGURED", "RAZORPAY_PLANNED", "CASHFREE_PLANNED").contains(s.getPaymentGateway()))
            throw new IllegalArgumentException("Unsupported payment gateway option.");
        if (!Set.of("TRACKING_ONLY", "PROVIDER_PLANNED").contains(s.getOwnerSettlementMode()))
            throw new IllegalArgumentException("Unsupported settlement mode.");

        // 6. Save the database row and return the current values.
        return toResponse(repository.save(s));
    }

    private void requireTotal(String label, BigDecimal... values) {
        BigDecimal total = BigDecimal.ZERO;
        for (BigDecimal value : values) total = total.add(value);
        if (total.subtract(new BigDecimal("100")).abs().compareTo(new BigDecimal("0.001")) > 0)
            throw new IllegalArgumentException(label + " shares must total 100%.");
    }

    private String readText(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (!(value instanceof String text))
            throw new IllegalArgumentException(key + " must be text.");
        return text.trim();
    }

    private boolean readBoolean(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (!(value instanceof Boolean enabled))
            throw new IllegalArgumentException(key + " must be true or false.");
        return enabled;
    }

    private BigDecimal readPercent(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (!(value instanceof Number) && !(value instanceof String))
            throw new IllegalArgumentException(key + " must be numeric.");
        try {
            BigDecimal number = new BigDecimal(value.toString());
            if (number.compareTo(BigDecimal.ZERO) < 0 || number.compareTo(new BigDecimal("100")) > 0)
                throw new IllegalArgumentException(key + " must be between 0 and 100.");
            if (number.scale() > 6)
                throw new IllegalArgumentException(key + " supports up to 6 decimal places.");
            return number;
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException(key + " must be numeric.");
        }
    }

    private int readTimeout(Map<String, Object> data, String key) {
        Object value = data.get(key);
        try {
            int minutes = Integer.parseInt(value.toString());
            if (minutes < 5 || minutes > 240)
                throw new IllegalArgumentException("Session timeout must be between 5 and 240 minutes.");
            return minutes;
        } catch (NullPointerException | NumberFormatException ex) {
            throw new IllegalArgumentException("Session timeout must be a whole number.");
        }
    }
}
