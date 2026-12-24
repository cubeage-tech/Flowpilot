package com.flowpilot.flowpilot.admin.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowpilot.flowpilot.admin.model.AdminSettings;
import com.flowpilot.flowpilot.admin.repository.AdminSettingsRepository;
import com.flowpilot.flowpilot.superadmin.service.SuperAdminAuditLogsService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@Service
public class AdminSettingsService {

    private final AdminSettingsRepository adminSettingsRepository;
    private final SuperAdminAuditLogsService auditLogsService;
    private final ObjectMapper objectMapper;

    public AdminSettingsService(
            AdminSettingsRepository adminSettingsRepository,
            SuperAdminAuditLogsService auditLogsService,
            ObjectMapper objectMapper
    ) {
        this.adminSettingsRepository = adminSettingsRepository;
        this.auditLogsService = auditLogsService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AdminSettings getSettings() {
        AdminSettings settings = adminSettingsRepository.findAll()
                .stream()
                .findFirst()
                .orElseGet(this::createDefaultSettings);
        hydrateNotifications(settings);
        return settings;
    }

    @Transactional
    public AdminSettings updateSettings(AdminSettings settings) {
        AdminSettings existingSettings = adminSettingsRepository.findAll()
                .stream()
                .findFirst()
                .orElseGet(this::createDefaultSettings);

        if (settings.getPlatformName() != null) {
            existingSettings.setPlatformName(settings.getPlatformName());
            existingSettings.setTimezone(settings.getTimezone() != null ? settings.getTimezone() : existingSettings.getTimezone());
            existingSettings.setDateFormat(settings.getDateFormat() != null ? settings.getDateFormat() : existingSettings.getDateFormat());
            existingSettings.setLanguage(settings.getLanguage() != null ? settings.getLanguage() : existingSettings.getLanguage());
            existingSettings.setTwoFactorAuth(settings.isTwoFactorAuth());
            existingSettings.setPasswordExpiry(settings.isPasswordExpiry());
            existingSettings.setSessionTimeout(settings.isSessionTimeout());
            existingSettings.setAllowRegistration(settings.isAllowRegistration());
            existingSettings.setRequireApproval(settings.isRequireApproval());
            existingSettings.setAllowProfileChanges(settings.isAllowProfileChanges());
        }

        if (settings.getNotifications() != null) {
            try {
                existingSettings.setNotificationsJson(objectMapper.writeValueAsString(settings.getNotifications()));
            } catch (Exception ignored) {
                // Keep existing serialized notification settings on serialization edge cases
            }
        }

        AdminSettings saved = adminSettingsRepository.save(existingSettings);
        hydrateNotifications(saved);
        auditLogsService.recordQuietly("ADMIN_SETTINGS_UPDATED", "AdminSettings", String.valueOf(saved.getId()));
        return saved;
    }

    private void hydrateNotifications(AdminSettings settings) {
        if (settings.getNotificationsJson() == null || settings.getNotificationsJson().isBlank()) {
            settings.setNotifications(Collections.emptyList());
            return;
        }
        try {
            settings.setNotifications(objectMapper.readValue(
                    settings.getNotificationsJson(),
                    new TypeReference<List<Map<String, Object>>>() {}
            ));
        } catch (Exception ignored) {
            settings.setNotifications(Collections.emptyList());
        }
    }

    private AdminSettings createDefaultSettings() {

        AdminSettings settings = new AdminSettings();

        settings.setPlatformName("IPMT Platform");
        settings.setTimezone("Asia/Kolkata");
        settings.setDateFormat("DD/MM/YYYY");
        settings.setLanguage("English");

        settings.setTwoFactorAuth(true);
        settings.setPasswordExpiry(true);
        settings.setSessionTimeout(true);

        settings.setAllowRegistration(false);
        settings.setRequireApproval(true);
        settings.setAllowProfileChanges(true);

        return adminSettingsRepository.save(settings);
    }
}