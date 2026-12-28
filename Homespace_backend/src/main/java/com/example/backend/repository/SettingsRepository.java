
package com.example.backend.repository;

import com.example.backend.entity.Settings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SettingsRepository
        extends JpaRepository<Settings, Long> {

    // Find the first settings record.
    // HomeSpace currently uses one global settings record.
    Settings findFirstByOrderByIdAsc();
}
