
package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

// Stores HomeSpace platform settings in PostgreSQL.
@Entity
@Table(name = "settings")
public class Settings {

    // 1. Primary key
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // 2. Super Admin profile settings
    private String profileName;
    private String email;
    private String phone;

    // 3. Company information
    private String companyName;
    private String companyAddress;
    private String companyPhone;

    // 4. General preferences
    private String theme = "LIGHT";
    private String language = "English";

    // 5. Brokerage percentages
    // Store percentages, not decimal fractions.
    @Column(precision = 12, scale = 6)
    private BigDecimal rentalBrokerageRate =
            new BigDecimal("5.000000");

    @Column(precision = 12, scale = 6)
    private BigDecimal saleBrokerageRate =
            new BigDecimal("0.500000");

    // 6. Percentage of brokerage allocated to staff
    @Column(precision = 12, scale = 6)
    private BigDecimal rentalStaffPool =
            new BigDecimal("33.333333");

    @Column(precision = 12, scale = 6)
    private BigDecimal saleStaffPool =
            new BigDecimal("66.666667");

    // 7. Notification preferences
    private boolean emailNotifications = true;
    private boolean smsNotifications = false;

    private boolean newPropertyAlerts = true;
    private boolean transactionAlerts = true;
    private boolean paymentAlerts = true;
    private boolean commissionAlerts = true;

    // 8. Payment preferences
    private String paymentGateway = "NOT_CONFIGURED";
    private boolean manualPaymentVerification = true;

    // 9. Security and maintenance preferences
    private boolean maintenanceMode = false;

    public Settings() {
    }

    // 10. Primary key
    public Long getId() {
        return id;
    }

    // 11. Profile getters and setters
    public String getProfileName() {
        return profileName;
    }

    public void setProfileName(String profileName) {
        this.profileName = profileName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    // 12. Company getters and setters
    public String getCompanyName() {
        return companyName;
    }

    public void setCompanyName(String companyName) {
        this.companyName = companyName;
    }

    public String getCompanyAddress() {
        return companyAddress;
    }

    public void setCompanyAddress(String companyAddress) {
        this.companyAddress = companyAddress;
    }

    public String getCompanyPhone() {
        return companyPhone;
    }

    public void setCompanyPhone(String companyPhone) {
        this.companyPhone = companyPhone;
    }

    // 13. General preferences
    public String getTheme() {
        return theme;
    }

    public void setTheme(String theme) {
        this.theme = theme;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    // 14. Brokerage rates
    public BigDecimal getRentalBrokerageRate() {
        return rentalBrokerageRate;
    }

    public void setRentalBrokerageRate(
            BigDecimal rentalBrokerageRate) {
        this.rentalBrokerageRate = rentalBrokerageRate;
    }

    public BigDecimal getSaleBrokerageRate() {
        return saleBrokerageRate;
    }

    public void setSaleBrokerageRate(
            BigDecimal saleBrokerageRate) {
        this.saleBrokerageRate = saleBrokerageRate;
    }

    // 15. Staff pool percentages
    public BigDecimal getRentalStaffPool() {
        return rentalStaffPool;
    }

    public void setRentalStaffPool(
            BigDecimal rentalStaffPool) {
        this.rentalStaffPool = rentalStaffPool;
    }

    public BigDecimal getSaleStaffPool() {
        return saleStaffPool;
    }

    public void setSaleStaffPool(
            BigDecimal saleStaffPool) {
        this.saleStaffPool = saleStaffPool;
    }

    // 16. Email and SMS notification switches
    public boolean isEmailNotifications() {
        return emailNotifications;
    }

    public void setEmailNotifications(
            boolean emailNotifications) {
        this.emailNotifications = emailNotifications;
    }

    public boolean isSmsNotifications() {
        return smsNotifications;
    }

    public void setSmsNotifications(
            boolean smsNotifications) {
        this.smsNotifications = smsNotifications;
    }

    // 17. Dashboard notification switches
    public boolean isNewPropertyAlerts() {
        return newPropertyAlerts;
    }

    public void setNewPropertyAlerts(
            boolean newPropertyAlerts) {
        this.newPropertyAlerts = newPropertyAlerts;
    }

    public boolean isTransactionAlerts() {
        return transactionAlerts;
    }

    public void setTransactionAlerts(
            boolean transactionAlerts) {
        this.transactionAlerts = transactionAlerts;
    }

    public boolean isPaymentAlerts() {
        return paymentAlerts;
    }

    public void setPaymentAlerts(
            boolean paymentAlerts) {
        this.paymentAlerts = paymentAlerts;
    }

    public boolean isCommissionAlerts() {
        return commissionAlerts;
    }

    public void setCommissionAlerts(
            boolean commissionAlerts) {
        this.commissionAlerts = commissionAlerts;
    }

    // 18. Payment preferences
    public String getPaymentGateway() {
        return paymentGateway;
    }

    public void setPaymentGateway(
            String paymentGateway) {
        this.paymentGateway = paymentGateway;
    }

    public boolean isManualPaymentVerification() {
        return manualPaymentVerification;
    }

    public void setManualPaymentVerification(
            boolean manualPaymentVerification) {
        this.manualPaymentVerification =
                manualPaymentVerification;
    }

    // 19. Maintenance mode
    public boolean isMaintenanceMode() {
        return maintenanceMode;
    }

    public void setMaintenanceMode(
            boolean maintenanceMode) {
        this.maintenanceMode = maintenanceMode;
    }

    // 20. Additional Settings fields used by the Super Admin React page.
    private String platformName = "HomeSpace";
    private String supportEmail = "";
    private String supportPhone = "";
    private String currency = "INR";
    @Column(precision = 12, scale = 6)
    private BigDecimal directAdmin = new BigDecimal("100");
    @Column(precision = 12, scale = 6)
    private BigDecimal managerAdmin = new BigDecimal("20");
    @Column(precision = 12, scale = 6)
    private BigDecimal managerShare = new BigDecimal("80");
    @Column(precision = 12, scale = 6)
    private BigDecimal agentAdmin = new BigDecimal("20");
    @Column(precision = 12, scale = 6)
    private BigDecimal agentManager = new BigDecimal("20");
    @Column(precision = 12, scale = 6)
    private BigDecimal agentShare = new BigDecimal("60");
    private String ownerSettlementMode = "TRACKING_ONLY";
    private boolean requireStrongPassword = true;
    private int sessionTimeout = 30;

    // 21. Accessors for the additional fields.
    public String getPlatformName() { return platformName; }
    public void setPlatformName(String value) { this.platformName = value; }
    public String getSupportEmail() { return supportEmail; }
    public void setSupportEmail(String value) { this.supportEmail = value; }
    public String getSupportPhone() { return supportPhone; }
    public void setSupportPhone(String value) { this.supportPhone = value; }
    public String getCurrency() { return currency; }
    public void setCurrency(String value) { this.currency = value; }
    public BigDecimal getDirectAdmin() { return directAdmin; }
    public void setDirectAdmin(BigDecimal value) { this.directAdmin = value; }
    public BigDecimal getManagerAdmin() { return managerAdmin; }
    public void setManagerAdmin(BigDecimal value) { this.managerAdmin = value; }
    public BigDecimal getManagerShare() { return managerShare; }
    public void setManagerShare(BigDecimal value) { this.managerShare = value; }
    public BigDecimal getAgentAdmin() { return agentAdmin; }
    public void setAgentAdmin(BigDecimal value) { this.agentAdmin = value; }
    public BigDecimal getAgentManager() { return agentManager; }
    public void setAgentManager(BigDecimal value) { this.agentManager = value; }
    public BigDecimal getAgentShare() { return agentShare; }
    public void setAgentShare(BigDecimal value) { this.agentShare = value; }
    public String getOwnerSettlementMode() { return ownerSettlementMode; }
    public void setOwnerSettlementMode(String value) { this.ownerSettlementMode = value; }
    public boolean isRequireStrongPassword() { return requireStrongPassword; }
    public void setRequireStrongPassword(boolean value) { this.requireStrongPassword = value; }
    public int getSessionTimeout() { return sessionTimeout; }
    public void setSessionTimeout(int value) { this.sessionTimeout = value; }
}
