package com.flowpilot.flowpilot.common.service;

import com.flowpilot.flowpilot.common.dto.LoginRequestDto;
import com.flowpilot.flowpilot.common.dto.LoginResponseDto;
import com.flowpilot.flowpilot.common.model.User;
import com.flowpilot.flowpilot.common.repository.UserRepository;
import com.flowpilot.flowpilot.config.JwtConfig;
import com.flowpilot.flowpilot.security.JwtTokenProvider;
import com.flowpilot.flowpilot.security.RoleNormalizer;
import com.flowpilot.flowpilot.superadmin.model.SuperAdminUser;
import com.flowpilot.flowpilot.superadmin.repository.SuperAdminUserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.lang.reflect.Proxy;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class AuthServiceTest {

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private AuthService createAuthService(User storedUser, SuperAdminUser managedUser) {
        UserRepository userRepository = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[]{UserRepository.class},
                (proxy, method, args) -> {
                    if ("findByEmailIgnoreCase".equals(method.getName()) && args != null && args.length == 1) {
                        String email = (String) args[0];
                        if (storedUser != null && storedUser.getEmail().equalsIgnoreCase(email)) {
                            return Optional.of(storedUser);
                        }
                        return Optional.empty();
                    }
                    throw new UnsupportedOperationException("Unexpected method: " + method.getName());
                }
        );

        SuperAdminUserRepository superAdminRepo = (SuperAdminUserRepository) Proxy.newProxyInstance(
                SuperAdminUserRepository.class.getClassLoader(),
                new Class<?>[]{SuperAdminUserRepository.class},
                (proxy, method, args) -> {
                    if ("findByEmailIgnoreCase".equals(method.getName())) {
                        return Optional.ofNullable(managedUser);
                    }
                    throw new UnsupportedOperationException("Unexpected method: " + method.getName());
                }
        );

        JwtTokenProvider jwtTokenProvider = new JwtTokenProvider(new JwtConfig()) {
            @Override
            public String generateToken(String email, String role) {
                return "jwt-token-" + email;
            }
        };

        return new AuthService(userRepository, superAdminRepo, passwordEncoder, jwtTokenProvider);
    }

    @Test
    void loginAllowsAdministratorRoleWhenAdminSelectedAndTrimsEmail() {
        User dbUser = new User(
                10L,
                "pvrohankar09@gmail.com",
                passwordEncoder.encode("Admin@123"),
                "Administrator",
                "Pranjal"
        );
        AuthService authService = createAuthService(dbUser, null);

        LoginResponseDto response = authService.login(
                new LoginRequestDto("  PVrohankar09@gmail.com  ", "Admin@123", "Admin")
        );

        assertEquals("jwt-token-pvrohankar09@gmail.com", response.getToken());
        assertEquals("Admin", response.getRole());
        assertEquals("pvrohankar09@gmail.com", response.getEmail());
        assertEquals(10L, response.getUserId());
    }

    @Test
    void loginRejectsDeactivatedManagedAccount() {
        User dbUser = new User(
                10L,
                "disabled@flowpilot.com",
                passwordEncoder.encode("Admin@123"),
                "Admin",
                "Disabled"
        );
        SuperAdminUser inactiveUser = SuperAdminUser.builder()
                .employeeId(10L)
                .email("disabled@flowpilot.com")
                .active(false)
                .status("INACTIVE")
                .build();
        AuthService authService = createAuthService(dbUser, inactiveUser);

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(new LoginRequestDto("disabled@flowpilot.com", "Admin@123", "Admin"))
        );
    }

    @Test
    void loginRejectsMismatchedRole() {
        User dbUser = new User(
                10L,
                "pvrohankar09@gmail.com",
                passwordEncoder.encode("Admin@123"),
                "Administrator",
                "Pranjal"
        );
        AuthService authService = createAuthService(dbUser, null);

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(new LoginRequestDto("pvrohankar09@gmail.com", "Admin@123", "Developer"))
        );
    }

    @Test
    void loginRejectsBlankEmail() {
        AuthService authService = createAuthService(null, null);
        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(new LoginRequestDto("   ", "Admin@123", "Admin"))
        );
    }

    @Test
    void changePasswordRejectsWeakPassword() {
        AuthService authService = createAuthService(null, null);
        assertThrows(
                IllegalArgumentException.class,
                () -> authService.changePassword("user@flowpilot.com", "Old@1234", "weak12")
        );
    }

    @Test
    void roleNormalizerMapsUiAndDbRoleAliases() {
        assertEquals("ADMIN", RoleNormalizer.normalize("Administrator"));
        assertEquals("SUPER_ADMIN", RoleNormalizer.normalize("Super Admin"));
        assertEquals("PROJECT_MANAGER", RoleNormalizer.normalize("PM"));
        assertEquals("QA_ENGINEER", RoleNormalizer.normalize("QA"));
        assertEquals("SCRUM_MASTER", RoleNormalizer.normalize("Scrum Master"));
    }
}
