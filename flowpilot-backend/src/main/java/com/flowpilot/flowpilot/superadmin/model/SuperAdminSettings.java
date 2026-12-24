package com.flowpilot.flowpilot.superadmin.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "superadmin_settings")
@Getter
@Setter
@NoArgsConstructor
public class SuperAdminSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "maintenance_mode", nullable = false)
    private boolean maintenanceMode = false;

    @Column(name = "two_factor_auth", nullable = false)
    private boolean twoFactorAuth = true;

    @Column(name = "automatic_session_timeout", nullable = false)
    private boolean automaticSessionTimeout = true;

    @Column(name = "session_timeout_minutes", nullable = false)
    private int sessionTimeoutMinutes = 30;

    @Column(name = "maximum_login_attempts", nullable = false)
    private int maximumLoginAttempts = 5;

    @Column(name = "email_notifications", nullable = false)
    private boolean emailNotifications = true;

    @Column(name = "security_alerts", nullable = false)
    private boolean securityAlerts = true;

    @Column(name = "notification_email", nullable = false, length = 255)
    private String notificationEmail = "admin@flowpilot.com";
}
