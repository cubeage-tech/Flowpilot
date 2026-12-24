package com.flowpilot.flowpilot.common.service;

import com.flowpilot.flowpilot.common.dto.LoginRequestDto;
import com.flowpilot.flowpilot.common.dto.LoginResponseDto;
import com.flowpilot.flowpilot.common.repository.UserRepository;
import com.flowpilot.flowpilot.security.JwtTokenProvider;
import com.flowpilot.flowpilot.security.RoleNormalizer;
import com.flowpilot.flowpilot.superadmin.repository.SuperAdminUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final Pattern PASSWORD_PATTERN = Pattern.compile("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z\\d]).{8,}$");

    private final UserRepository userRepository;
    private final SuperAdminUserRepository superAdminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public LoginResponseDto login(LoginRequestDto request) {
        if (request == null || request.getEmail() == null || request.getEmail().isBlank()
                || request.getPassword() == null) {
            throw new BadCredentialsException("Invalid email or password");
        }

        String email = request.getEmail().trim();

        var user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() ->
                        new BadCredentialsException(
                                "Invalid email or password"
                        )
                );

        if (!passwordEncoder.matches(
                request.getPassword(),
                user.getPassword()
        )) {
            throw new BadCredentialsException(
                    "Invalid email or password"
            );
        }

        /*
         * Verify that the role selected during login
         * matches the role assigned to the user.
         */
        String reqRole = normalizeRole(request.getRole());
        String userRole = normalizeRole(user.getRole());

        if (reqRole.isEmpty() || !reqRole.equals(userRole)) {
                
            throw new BadCredentialsException(
                    "You are not authorized to login with this role"
            );
        }

        /*
         * Block deactivated accounts and update last login for managed users.
         */
        superAdminUserRepository.findByEmailIgnoreCase(user.getEmail())
                .ifPresent(superAdminUser -> {
                    if (!Boolean.TRUE.equals(superAdminUser.getActive())
                            || "INACTIVE".equalsIgnoreCase(superAdminUser.getStatus())) {
                        throw new BadCredentialsException(
                                "Your account is deactivated. Please contact an administrator."
                        );
                    }

                    superAdminUser.setLastLogin(
                            LocalDateTime.now()
                    );

                    superAdminUserRepository.save(
                            superAdminUser
                    );
                });

        String token = jwtTokenProvider.generateToken(
                user.getEmail(),
                user.getRole()
        );

        /*
         * Return the role selected on the login page.
         * This keeps the frontend role names consistent
         * even if the database stores roles in uppercase.
         */
        return new LoginResponseDto(
                token,
                request.getRole().trim(),
                user.getEmail(),
                user.getName(),
                user.getId()
        );
    }

    public void changePassword(String email, String currentPassword, String newPassword) {
        if (email == null || email.isBlank()) {
            throw new BadCredentialsException("Authentication required to change password.");
        }
        if (currentPassword == null || currentPassword.isBlank()) {
            throw new IllegalArgumentException("Current password is required.");
        }
        if (newPassword == null || newPassword.isBlank()) {
            throw new IllegalArgumentException("New password is required.");
        }
        if (!PASSWORD_PATTERN.matcher(newPassword).matches()) {
            throw new IllegalArgumentException(
                    "New password must be at least 8 characters and include uppercase, lowercase, a number, and a special character."
            );
        }

        var user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new BadCredentialsException("User account not found."));

        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new BadCredentialsException("Current password does not match.");
        }

        String encoded = passwordEncoder.encode(newPassword);
        user.setPassword(encoded);
        userRepository.save(user);

        // Also synchronize in superadmin_users if present
        superAdminUserRepository.findByEmailIgnoreCase(email.trim()).ifPresent(saUser -> {
            saUser.setPassword(encoded);
            superAdminUserRepository.save(saUser);
        });
    }

    private String normalizeRole(String role) {
        return RoleNormalizer.normalize(role);
    }
}