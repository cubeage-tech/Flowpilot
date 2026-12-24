package com.flowpilot.flowpilot.superadmin.repository;

import com.flowpilot.flowpilot.superadmin.model.SuperAdminSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SuperAdminSettingsRepository extends JpaRepository<SuperAdminSettings, Long> {
}
