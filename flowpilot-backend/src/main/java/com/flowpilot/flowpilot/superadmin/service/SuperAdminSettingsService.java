package com.flowpilot.flowpilot.superadmin.service;

import com.flowpilot.flowpilot.superadmin.dto.SuperAdminSettingsDto;
import com.flowpilot.flowpilot.superadmin.model.SuperAdminSettings;
import com.flowpilot.flowpilot.superadmin.repository.SuperAdminSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SuperAdminSettingsService {

    private final SuperAdminSettingsRepository settingsRepository;
    private final SuperAdminAuditLogsService auditLogsService;

    @Transactional
    protected SuperAdminSettings loadOrCreate() {
        return settingsRepository.findAll()
                .stream()
                .findFirst()
                .orElseGet(() -> settingsRepository.save(new SuperAdminSettings()));
    }

    @Transactional
    public SuperAdminSettingsDto getSettings() {
        return toDto(loadOrCreate());
    }

    public int getSessionTimeoutMinutes() {
        return loadOrCreate().getSessionTimeoutMinutes();
    }

    public boolean isAutomaticSessionTimeout() {
        return loadOrCreate().isAutomaticSessionTimeout();
    }

    public int getMaximumLoginAttempts() {
        return loadOrCreate().getMaximumLoginAttempts();
    }

    public boolean isEmailNotifications() {
        return loadOrCreate().isEmailNotifications();
    }

    public boolean isSecurityAlerts() {
        return loadOrCreate().isSecurityAlerts();
    }

    public String getNotificationEmail() {
        return loadOrCreate().getNotificationEmail();
    }

    public boolean isMaintenanceMode() {
        return loadOrCreate().isMaintenanceMode();
    }

    public boolean isTwoFactorAuth() {
        return loadOrCreate().isTwoFactorAuth();
    }

    @Transactional
    public SuperAdminSettingsDto updateSettings(
            Boolean maintenanceMode,
            Boolean twoFactorAuth,
            Boolean automaticSessionTimeout,
            Integer sessionTimeoutMinutes,
            Integer maximumLoginAttempts,
            Boolean emailNotifications,
            Boolean securityAlerts,
            String notificationEmail
    ) {
        SuperAdminSettings settings = loadOrCreate();

        if (maintenanceMode != null) {
            settings.setMaintenanceMode(maintenanceMode);
        }
        if (twoFactorAuth != null) {
            settings.setTwoFactorAuth(twoFactorAuth);
        }
        if (automaticSessionTimeout != null) {
            settings.setAutomaticSessionTimeout(automaticSessionTimeout);
        }
        if (sessionTimeoutMinutes != null && sessionTimeoutMinutes > 0) {
            settings.setSessionTimeoutMinutes(sessionTimeoutMinutes);
        }
        if (maximumLoginAttempts != null && maximumLoginAttempts > 0) {
            settings.setMaximumLoginAttempts(maximumLoginAttempts);
        }
        if (emailNotifications != null) {
            settings.setEmailNotifications(emailNotifications);
        }
        if (securityAlerts != null) {
            settings.setSecurityAlerts(securityAlerts);
        }
        if (notificationEmail != null && !notificationEmail.isBlank()) {
            settings.setNotificationEmail(notificationEmail.trim());
        }

        SuperAdminSettings saved = settingsRepository.save(settings);
        auditLogsService.recordQuietly("SETTINGS_UPDATED", "SuperAdminSettings", String.valueOf(saved.getId()));
        return toDto(saved);
    }

    public void updateSettings(
            Boolean automaticSessionTimeout,
            Integer sessionTimeoutMinutes,
            Integer maximumLoginAttempts,
            Boolean emailNotifications,
            Boolean securityAlerts,
            String notificationEmail
    ) {
        updateSettings(null, null, automaticSessionTimeout, sessionTimeoutMinutes, maximumLoginAttempts,
                emailNotifications, securityAlerts, notificationEmail);
    }

    private SuperAdminSettingsDto toDto(SuperAdminSettings s) {
        return new SuperAdminSettingsDto(
                s.isMaintenanceMode(),
                s.isTwoFactorAuth(),
                s.isAutomaticSessionTimeout(),
                s.getSessionTimeoutMinutes(),
                s.getMaximumLoginAttempts(),
                s.isEmailNotifications(),
                s.isSecurityAlerts(),
                s.getNotificationEmail()
        );
    }
}
