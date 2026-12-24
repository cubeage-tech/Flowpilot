package com.flowpilot.flowpilot.superadmin.controller;

import com.flowpilot.flowpilot.superadmin.dto.SuperAdminSettingsDto;
import com.flowpilot.flowpilot.superadmin.service.SuperAdminSettingsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/superadmin/settings")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = "*")
public class SuperAdminSettingsController {

    private final SuperAdminSettingsService settingsService;


    /*
     * GET CURRENT SETTINGS
     */
    @GetMapping
    public ResponseEntity<SuperAdminSettingsDto> getSettings() {
        return ResponseEntity.ok(settingsService.getSettings());
    }

    /*
     * UPDATE SETTINGS
     */
    @PutMapping
    public ResponseEntity<SuperAdminSettingsDto> updateSettings(
            @RequestBody SuperAdminSettingsDto dto
    ) {
        return ResponseEntity.ok(
                settingsService.updateSettings(
                        dto.isMaintenanceMode(),
                        dto.isTwoFactorAuth(),
                        dto.isAutomaticSessionTimeout(),
                        dto.getSessionTimeoutMinutes(),
                        dto.getMaximumLoginAttempts(),
                        dto.isEmailNotifications(),
                        dto.isSecurityAlerts(),
                        dto.getNotificationEmail()
                )
        );
    }
}