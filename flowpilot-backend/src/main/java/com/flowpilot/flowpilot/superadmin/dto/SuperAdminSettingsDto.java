package com.flowpilot.flowpilot.superadmin.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SuperAdminSettingsDto {

    private boolean maintenanceMode;

    private boolean twoFactorAuth;

    private boolean automaticSessionTimeout;

    private int sessionTimeoutMinutes;

    private int maximumLoginAttempts;

    private boolean emailNotifications;

    private boolean securityAlerts;

    private String notificationEmail;

    public SuperAdminSettingsDto(
            boolean automaticSessionTimeout,
            int sessionTimeoutMinutes,
            int maximumLoginAttempts,
            boolean emailNotifications,
            boolean securityAlerts,
            String notificationEmail
    ) {
        this.automaticSessionTimeout = automaticSessionTimeout;
        this.sessionTimeoutMinutes = sessionTimeoutMinutes;
        this.maximumLoginAttempts = maximumLoginAttempts;
        this.emailNotifications = emailNotifications;
        this.securityAlerts = securityAlerts;
        this.notificationEmail = notificationEmail;
    }
}
