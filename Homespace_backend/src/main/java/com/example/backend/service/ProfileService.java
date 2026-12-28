
package com.example.backend.service;

import com.example.backend.entity.AppUser;
import com.example.backend.entity.RegistrationProfile;
import com.example.backend.repository.UserRepository;
import com.example.backend.repository.RegistrationProfileRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
public class ProfileService {

    private final UserRepository userRepository;
    private final RegistrationProfileRepository profileRepository;

    public ProfileService(
            UserRepository userRepository,
            RegistrationProfileRepository profileRepository) {

        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getProfile(String email) {

        AppUser user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found."));

        RegistrationProfile profile = profileRepository
                .findByUserId(user.getId())
                .orElse(null);

        return Map.of(
                "name", profile != null && profile.getName() != null
                        ? profile.getName() : "",
                "email", user.getEmail(),
                "phone", profile != null && profile.getPhone() != null
                        ? profile.getPhone() : "",
                "role", user.getRole()
        );
    }

    @Transactional
    public Map<String, Object> updateProfile(
            String email,
            String name,
            String phone) {

        if (name == null || name.isBlank()
                || phone == null || phone.isBlank()) {
            throw new IllegalArgumentException(
                    "Name and phone number are required.");
        }

        AppUser user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found."));

        RegistrationProfile profile = profileRepository
                .findByUserId(user.getId())
                .orElseGet(() -> {
                    RegistrationProfile newProfile =
                            new RegistrationProfile();
                    newProfile.setUser(user);
                    return newProfile;
                });

        profile.setName(name.trim());
        profile.setPhone(phone.trim());

        profileRepository.save(profile);

        return getProfile(user.getEmail());
    }
}
