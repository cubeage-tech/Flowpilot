package com.flowpilot.flowpilot.security;

import com.flowpilot.flowpilot.common.model.User;
import com.flowpilot.flowpilot.common.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityRbacMockMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @BeforeEach
    void seedUsers() {
        ensureUser("superadmin-test@flowpilot.com", "Super Admin Test", "SUPER_ADMIN");
        ensureUser("dev-test@flowpilot.com", "Developer Test", "DEVELOPER");
    }

    private void ensureUser(String email, String name, String role) {
        if (userRepository.findByEmailIgnoreCase(email).isEmpty()) {
            User user = new User();
            user.setEmail(email);
            user.setName(name);
            user.setPassword(passwordEncoder.encode("Secret@123"));
            user.setRole(role);
            userRepository.save(user);
        }
    }

    @Test
    void healthEndpointsArePublicAndReturnUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void protectedEndpointsRejectUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/superadmin/users"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/pm/projects"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/developer/time-logs"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/qa/test-cases"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/viewer/reports"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void roleAccessControlEnforcesRoleBoundaries() throws Exception {
        String devToken = jwtTokenProvider.generateToken("dev-test@flowpilot.com", "DEVELOPER");
        String superAdminToken = jwtTokenProvider.generateToken("superadmin-test@flowpilot.com", "SUPER_ADMIN");

        mockMvc.perform(get("/api/superadmin/settings")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/superadmin/settings")
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionTimeoutMinutes").exists());
    }

    @Test
    void loginRejectsBlankFieldsWithBadRequest() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"\",\"password\":\"\",\"role\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }
}
