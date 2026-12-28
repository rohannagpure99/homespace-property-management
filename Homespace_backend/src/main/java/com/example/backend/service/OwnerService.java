package com.example.backend.service;

import com.example.backend.entity.Owner;
import com.example.backend.repository.OwnerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class OwnerService {

    private final OwnerRepository ownerRepository;

    public OwnerService(OwnerRepository ownerRepository) {
        this.ownerRepository = ownerRepository;
    }

    public List<Owner> getAllOwners() {
        return ownerRepository.findAll();
    }

    public Owner getOwnerById(Long id) {
        return ownerRepository.findById(id).orElse(null);
    }

    // ADD OWNER - PREVENT DUPLICATE EMAIL AND PHONE
    @Transactional
    public Owner addOwner(Owner owner) {

        String email = owner.getEmail().trim();
        String phone = owner.getPhone().trim();

        if (ownerRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException(
                    "An owner with this email already exists."
            );
        }

        if (ownerRepository.existsByPhone(phone)) {
            throw new IllegalArgumentException(
                    "An owner with this phone number already exists."
            );
        }

        owner.setId(null);
        owner.setEmail(email);
        owner.setPhone(phone);

        return ownerRepository.save(owner);
    }

    // UPDATE OWNER - EXCLUDE CURRENT OWNER FROM DUPLICATE CHECK
    @Transactional
    public Owner updateOwner(Long id, Owner updatedOwner) {

        Optional<Owner> result = ownerRepository.findById(id);

        if (result.isEmpty()) {
            return null;
        }

        String email = updatedOwner.getEmail().trim();
        String phone = updatedOwner.getPhone().trim();

        if (ownerRepository.existsByEmailIgnoreCaseAndIdNot(
                email, id)) {
            throw new IllegalArgumentException(
                    "Another owner already uses this email."
            );
        }

        if (ownerRepository.existsByPhoneAndIdNot(phone, id)) {
            throw new IllegalArgumentException(
                    "Another owner already uses this phone number."
            );
        }

        Owner existing = result.get();

        existing.setName(updatedOwner.getName());
        existing.setEmail(email);
        existing.setPhone(phone);
        existing.setAddress(updatedOwner.getAddress());

        return ownerRepository.save(existing);
    }

    // DELETE OWNER
    @Transactional
    public boolean deleteOwner(Long id) {

        if (!ownerRepository.existsById(id)) {
            return false;
        }

        ownerRepository.deleteById(id);
        ownerRepository.flush();

        return true;
    }
}
