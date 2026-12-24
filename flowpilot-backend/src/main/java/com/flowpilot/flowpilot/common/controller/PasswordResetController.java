package com.flowpilot.flowpilot.common.controller;

import com.flowpilot.flowpilot.common.model.PasswordResetToken;
import com.flowpilot.flowpilot.common.repository.PasswordResetTokenRepository;
import com.flowpilot.flowpilot.common.repository.UserRepository;
import com.flowpilot.flowpilot.superadmin.repository.SuperAdminUserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/auth")
public class PasswordResetController {

    private static final Pattern PASSWORD_PATTERN =
            Pattern.compile("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&#^()_+\\-=]).{8,}$");

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final SuperAdminUserRepository superAdminUserRepository;
    private final PasswordEncoder passwordEncoder;

    public PasswordResetController(
            PasswordResetTokenRepository tokenRepository,
            UserRepository userRepository,
            SuperAdminUserRepository superAdminUserRepository,
            PasswordEncoder passwordEncoder) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.superAdminUserRepository = superAdminUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/reset-password")
    @Transactional
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String tokenValue = body.get("token");
        String newPassword = body.get("newPassword");

        if (tokenValue == null || tokenValue.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Reset token is required."));
        }
        if (newPassword == null || !PASSWORD_PATTERN.matcher(newPassword).matches()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Password must be at least 8 characters with upper, lower, digit, and special character."));
        }

        PasswordResetToken resetToken = tokenRepository.findByToken(tokenValue.trim()).orElse(null);
        if (resetToken == null || resetToken.isUsed() || resetToken.getExpiresAt().isBefore(Instant.now())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid or expired reset token."));
        }

        String encoded = passwordEncoder.encode(newPassword);
        userRepository.findByEmailIgnoreCase(resetToken.getEmail()).ifPresent(u -> {
            u.setPassword(encoded);
            userRepository.save(u);
        });
        superAdminUserRepository.findByEmailIgnoreCase(resetToken.getEmail()).ifPresent(su -> {
            su.setPassword(encoded);
            superAdminUserRepository.save(su);
        });

        resetToken.setUsed(true);
        tokenRepository.save(resetToken);

        return ResponseEntity.ok(Map.of("message", "Password has been reset successfully."));
    }
}
