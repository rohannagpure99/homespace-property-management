package com.example.backend.service;
// Import Property entity to work with property records.
import com.example.backend.entity.Property;

// Repository imports for property management.
import com.example.backend.repository.PropertyRepository;

// Repository imports for Manager Dashboard statistics.
import com.example.backend.repository.PropertyUnitRepository;
import com.example.backend.repository.OwnerRepository;
import com.example.backend.repository.TenantRepository;
import com.example.backend.repository.EnquiryRepository;
import com.example.backend.repository.SiteVisitRepository;

// Spring Boot service annotation.
import org.springframework.stereotype.Service;

// Java utility imports.
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.LinkedHashMap;


import com.example.backend.entity.Owner;
// @Service tells Spring Boot that this class contains business logic.
@Service
public class PropertyService {

    // REPOSITORY DECLARATIONS
    // Repository for managing property records.
    private final PropertyRepository propertyRepository;

    // Repository for managing individual apartment flats.
    private final PropertyUnitRepository propertyUnitRepository;

    // Repository for property owners.
    private final OwnerRepository ownerRepository;

    // Repository for tenant records.
    private final TenantRepository tenantRepository;

    // Repository for customer enquiries.
    private final EnquiryRepository enquiryRepository;

    // Repository for scheduled site visits.
    private final SiteVisitRepository siteVisitRepository;

    // CONSTRUCTOR INJECTION
    // Spring Boot automatically provides all required repositories.
    public PropertyService(
            PropertyRepository propertyRepository,
            PropertyUnitRepository propertyUnitRepository,
            OwnerRepository ownerRepository,
            TenantRepository tenantRepository,
            EnquiryRepository enquiryRepository,
            SiteVisitRepository siteVisitRepository) {

        this.propertyRepository = propertyRepository;
        this.propertyUnitRepository = propertyUnitRepository;
        this.ownerRepository = ownerRepository;
        this.tenantRepository = tenantRepository;
        this.enquiryRepository = enquiryRepository;
        this.siteVisitRepository = siteVisitRepository;
    }

    //  GET ALL PROPERTIES
    // Retrieves all property records from PostgreSQL.
    public List<Property> getAllProperties() {

        return propertyRepository.findAll();
    }

    //  ADD NEW PROPERTY
    // Saves a new property in the database.

    public Property addProperty(Property property) {

        Owner owner = requireExistingOwner(
                property.getOwner(),
                "Property owner"
        );

        property.setOwner(owner);

        if (isApartment(property.getPropertyType())) {
            Owner secretary = requireExistingOwner(
                    property.getSecretary(),
                    "Apartment secretary"
            );
            property.setSecretary(secretary);
        } else {
            property.setSecretary(null);
        }

        property.setId(null);

        return propertyRepository.save(property);
    }

    // GET PROPERTY BY ID
    // Finds one property using its unique ID.
    public Property getPropertyById(Long id) {

        // Return the property if found.
        // Otherwise, return null.
        return propertyRepository.findById(id).orElse(null);
    }

    // 4. UPDATE EXISTING PROPERTY
    // Updates the details of an existing property.
    public Property updateProperty(Long id, Property updated) {

        // Find the existing property.
        Property existing = getPropertyById(id);

        // If the property does not exist, return null.
        if (existing == null) {
            return null;
        }

        // Update basic property information.
        existing.setPropertyName(updated.getPropertyName());
        existing.setPropertyType(updated.getPropertyType());
        existing.setIntent(updated.getIntent());
        existing.setAddress(updated.getAddress());
        existing.setLocality(updated.getLocality());
        if (updated.getState() != null) existing.setState(updated.getState());
        if (updated.getCity() != null) existing.setCity(updated.getCity());
        existing.setImageUrl(updated.getImageUrl());
        existing.setPrice(updated.getPrice());
        existing.setStatus(updated.getStatus());

        // Update total flats or units.
        existing.setTotalUnits(updated.getTotalUnits());

        // UPDATE ADDITIONAL PROPERTY DETAILS
        // Update property area.
        existing.setAreaSqFt(updated.getAreaSqFt());

        // Update bedroom and bathroom information.
        existing.setBedrooms(updated.getBedrooms());
        existing.setBathrooms(updated.getBathrooms());

        // Update balcony and parking information.
        existing.setBalconies(updated.getBalconies());
        existing.setParkingSpaces(updated.getParkingSpaces());

        // Update furnishing information.
        existing.setFurnishing(updated.getFurnishing());

        // Update floor information.
        existing.setFloorNumber(updated.getFloorNumber());
        existing.setTotalFloors(updated.getTotalFloors());

        // Update construction year and amenities.
        existing.setYearBuilt(updated.getYearBuilt());
        existing.setAmenities(updated.getAmenities());

        // Validate owner when supplied.
        // Keep existing owner if omitted from an older update request.
        if (updated.getOwner() != null) {
            existing.setOwner(
                    requireExistingOwner(
                            updated.getOwner(),
                            "Property owner"
                    )
            );
        }

// Validate apartment secretary when supplied.
        if (isApartment(existing.getPropertyType())) {

            if (updated.getSecretary() != null) {
                existing.setSecretary(
                        requireExistingOwner(
                                updated.getSecretary(),
                                "Apartment secretary"
                        )
                );
            }

        } else {
            existing.setSecretary(null);
        }

    // Require valid assignments before saving.
    // Existing unassigned records can be completed through editing.
        if (existing.getOwner() == null) {
            throw new IllegalArgumentException(
                    "Property owner is required"
            );
        }

        if (isApartment(existing.getPropertyType())
                && existing.getSecretary() == null) {
            throw new IllegalArgumentException(
                    "Apartment secretary is required"
            );
        }


        // Save the updated property in PostgreSQL.
        return propertyRepository.save(existing);
    }

    // 5. DELETE PROPERTY
    // Deletes a property using its ID.
    public boolean deleteProperty(Long id) {

        // Check whether the property exists.
        if (!propertyRepository.existsById(id)) {
            return false;
        }

        // Delete the property from the database.
        propertyRepository.deleteById(id);

        // Return true when deletion is completed.
        return true;
    }

    // 6. VERIFY OR UNVERIFY PROPERTY
    // Updates only the verification status of a property.
    public Property updateVerificationStatus(
            Long id, boolean verified) {

        // Find the property.
        Property property = propertyRepository
                .findById(id)
                .orElse(null);

        // Return null if property does not exist.
        if (property == null) {
            return null;
        }

        // Update property verification status.
        property.setVerified(verified);

        // Save the change to PostgreSQL.
        return propertyRepository.save(property);
    }

    // 7. SEARCH PROPERTIES USING OPTIONAL FILTERS
    // Searches properties directly in PostgreSQL.
    // All filters are optional.
    // Users can search using one or multiple filters.

    // Example:
    // City = Nagpur
    // Type = Apartment
    // Bedrooms = 2
    // Maximum Price = 5000000

    // Unused filters will be passed as null.
    public List<Property> searchProperties(
            String keyword,
            String city,
            String type,
            Integer bedrooms,
            Double minPrice,
            Double maxPrice,
            String intent,
            String status) {

        // Convert empty strings into null.
        // This allows PostgreSQL to ignore unused filters.
        keyword = normalizeFilter(keyword);
        city = normalizeFilter(city);
        type = normalizeFilter(type);
        intent = normalizeFilter(intent);
        status = normalizeFilter(status);

        // Validate all search filters before database query.
        validateSearchFilters(
                keyword,
                city,
                type,
                bedrooms,
                minPrice,
                maxPrice
        );

        // Execute the repository search query.
        // Actual property filtering happens in PostgreSQL.
        return propertyRepository.searchProperties(
                keyword,
                city,
                type,
                bedrooms,
                minPrice,
                maxPrice,
                intent,
                status
        );
    }

    //  VALIDATE SEARCH FILTERS
    // Validates user input before performing a property search.
    private void validateSearchFilters(
            String keyword,
            String city,
            String type,
            Integer bedrooms,
            Double minPrice,
            Double maxPrice) {

        // Validate keyword length.
        if (keyword != null && keyword.length() > 100) {

            throw new IllegalArgumentException(
                    "Search keyword cannot exceed 100 characters");
        }

        // Validate city length.
        if (city != null && city.length() > 100) {

            throw new IllegalArgumentException(
                    "City name cannot exceed 100 characters");
        }

        // Validate property type length.
        if (type != null && type.length() > 50) {

            throw new IllegalArgumentException(
                    "Property type cannot exceed 50 characters");
        }

        // Validate number of bedrooms.
        if (bedrooms != null && bedrooms <= 0) {

            throw new IllegalArgumentException(
                    "Bedrooms must be greater than zero");
        }

        // Validate minimum property price.
        if (minPrice != null && minPrice < 0) {

            throw new IllegalArgumentException(
                    "Minimum price cannot be negative");
        }

        // Validate maximum property price.
        if (maxPrice != null && maxPrice < 0) {

            throw new IllegalArgumentException(
                    "Maximum price cannot be negative");
        }

        // Validate minimum and maximum price range.
        if (minPrice != null
                && maxPrice != null
                && minPrice > maxPrice) {

            throw new IllegalArgumentException(
                    "Minimum price cannot exceed maximum price");
        }
    }

    // 9. NORMALIZE SEARCH FILTERS
    // Removes unnecessary spaces from search values.
    // Converts null or empty strings into null.

    // Example:
    // "   " becomes null.
    // " Nagpur " becomes "Nagpur".

    private String normalizeFilter(String value) {

        // Return null for empty or blank values.
        if (value == null || value.isBlank()) {
            return null;
        }

        // Remove unnecessary spaces.
        return value.trim();
    }

    //   MANAGER DASHBOARD STATISTICS
    // Retrieves current dashboard statistics from PostgreSQL.
    // Used by the Manager Dashboard overview page.

    public Map<String, Object> getDashboardStatistics() {

        // Retrieve all registered properties.
        List<Property> properties =
                propertyRepository.findAll();

        // LinkedHashMap maintains the order of statistics.
        Map<String, Object> stats = new LinkedHashMap<>();

        // A. PROPERTY STATISTICS
        // Count all registered properties.
        long totalProperties = properties.size();

        // Count properties having Available status.
        long availableProperties = properties.stream()
                .filter(p -> "Available"
                        .equalsIgnoreCase(p.getStatus()))
                .count();

        // Count properties having Rented status.
        long rentedProperties = properties.stream()
                .filter(p -> "Rented"
                        .equalsIgnoreCase(p.getStatus()))
                .count();

        // Count properties having Sold status.
        long soldProperties = properties.stream()
                .filter(p -> "Sold"
                        .equalsIgnoreCase(p.getStatus()))
                .count();

        // Count all registered apartment buildings.
        long totalApartments = properties.stream()
                .filter(p -> p.getPropertyType() != null
                        && p.getPropertyType()
                        .toLowerCase(Locale.ROOT)
                        .contains("apartment"))
                .count();

        // B. INDIVIDUAL FLAT STATISTICS
        // Count all registered individual flats.
        long totalFlats = propertyUnitRepository.count();

        // Count all available flats.
        long availableFlats =
                propertyUnitRepository
                        .countByStatusIgnoreCase("AVAILABLE");

        // Count all sold flats.
        long soldFlats =
                propertyUnitRepository
                        .countByStatusIgnoreCase("SOLD");

        // Count all rented flats.
        long rentedFlats =
                propertyUnitRepository
                        .countByStatusIgnoreCase("RENTED");

        // Count available flats listed for sale.
        long flatsForSale =
                propertyUnitRepository
                        .countByPurposeIgnoreCaseAndStatusIgnoreCase(
                                "SALE",
                                "AVAILABLE"
                        );

        // Count available flats listed for rent.
        long flatsForRent =
                propertyUnitRepository
                        .countByPurposeIgnoreCaseAndStatusIgnoreCase(
                                "RENT",
                                "AVAILABLE"
                        );

        //  OWNER AND TENANT STATISTICS
        // Count all registered property owners.
        long totalOwners = ownerRepository.count();

        // Count all registered tenants.
        long totalTenants = tenantRepository.count();

        // D. ENQUIRY AND SITE VISIT STATISTICS

        // Count all registered customer enquiries.
        long totalEnquiries = enquiryRepository.count();

        // Count all registered site visits.
        long totalSiteVisits = siteVisitRepository.count();

        // E. TOTAL LISTED PROPERTY VALUE

        // Existing calculation retained temporarily
        // for compatibility with the current frontend.
        // Properties having null prices are ignored.

        double totalValue = properties.stream()

                .filter(p -> p.getPrice() != null)

                .mapToDouble(p -> {

                    // Convert property type into lowercase.
                    String type = p.getPropertyType() == null
                            ? ""
                            : p.getPropertyType()
                            .trim()
                            .toLowerCase(Locale.ROOT);

                    // For apartment buildings, multiply
                    // the property price by total units.
                    if (type.equals("apartment")
                            || type.equals("apartments")) {

                        // Get total number of flats.
                        int units = p.getTotalUnits() == null
                                ? 0
                                : Math.max(0, p.getTotalUnits());

                        return p.getPrice() * units;
                    }

                    // For other property types,
                    // return the individual property price.
                    return p.getPrice();
                })

                // Calculate the final total listed value.
                .sum();

        // F. STORE PROPERTY STATISTICS
        stats.put("totalProperties", totalProperties);
        stats.put("availableProperties", availableProperties);
        stats.put("rentedProperties", rentedProperties);
        stats.put("soldProperties", soldProperties);
        stats.put("totalApartments", totalApartments);
        stats.put("totalListedValue", totalValue);

        // G. STORE FLAT STATISTICS
        stats.put("totalFlats", totalFlats);
        stats.put("availableFlats", availableFlats);
        stats.put("soldFlats", soldFlats);
        stats.put("rentedFlats", rentedFlats);
        stats.put("flatsForSale", flatsForSale);
        stats.put("flatsForRent", flatsForRent);

        // H. STORE MANAGEMENT STATISTICS
        stats.put("totalOwners", totalOwners);
        stats.put("totalTenants", totalTenants);
        stats.put("totalEnquiries", totalEnquiries);
        stats.put("totalSiteVisits", totalSiteVisits);

        // Return all 16 dashboard statistics to React.
        return stats;
    }

    private boolean isApartment(String propertyType) {
        return propertyType != null
                && propertyType.toLowerCase(Locale.ROOT)
                .contains("apartment");
    }

    private Owner requireExistingOwner(
            Owner suppliedOwner,
            String fieldName) {

        if (suppliedOwner == null
                || suppliedOwner.getId() == null) {
            throw new IllegalArgumentException(
                    fieldName + " is required"
            );
        }

        return ownerRepository.findById(suppliedOwner.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                fieldName + " does not exist"
                        )
                );
    }

}