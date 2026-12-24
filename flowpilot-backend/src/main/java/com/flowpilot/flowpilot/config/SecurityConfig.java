package com.flowpilot.flowpilot.config;

import com.flowpilot.flowpilot.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CorsConfiguration sharedCorsConfiguration;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write("{\"success\":false,\"message\":\"Authentication required\"}");
                })
                .accessDeniedHandler((request, response, accessDeniedException) -> {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write("{\"success\":false,\"message\":\"Access denied for your role\"}");
                })
            )
            .headers(headers -> headers
                .frameOptions(frame -> frame.deny())
                .contentTypeOptions(Customizer.withDefaults())
                .httpStrictTransportSecurity(hsts -> hsts
                    .includeSubDomains(true)
                    .maxAgeInSeconds(31536000))
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/api/auth/login", "/api/auth/reset-password", "/api/health", "/actuator/health").permitAll()
                .requestMatchers("/api/auth/change-password").authenticated()

                // Cross-role directory/project/board reads required by existing frontend modules
                .requestMatchers(HttpMethod.GET, "/api/superadmin/users", "/api/superadmin/users/**")
                    .hasAnyRole("SUPER_ADMIN", "ADMIN", "PROJECT_MANAGER", "SCRUM_MASTER", "QA_ENGINEER")
                .requestMatchers("/api/superadmin/**").hasRole("SUPER_ADMIN")

                .requestMatchers("/api/admin/**").hasAnyRole("ADMIN", "SUPER_ADMIN")

                .requestMatchers(HttpMethod.GET, "/api/pm/projects", "/api/pm/projects/**")
                    .hasAnyRole("PROJECT_MANAGER", "ADMIN", "SUPER_ADMIN", "QA_ENGINEER", "SCRUM_MASTER", "VIEWER")
                .requestMatchers("/api/pm/**").hasAnyRole("PROJECT_MANAGER", "ADMIN", "SUPER_ADMIN")

                .requestMatchers(HttpMethod.GET, "/api/scrummaster/board", "/api/scrummaster/attachments/**")
                    .hasAnyRole("SCRUM_MASTER", "PROJECT_MANAGER", "DEVELOPER", "ADMIN", "SUPER_ADMIN", "VIEWER")
                .requestMatchers("/api/scrummaster/standups/**", "/api/scrummaster/retrospectives/**")
                    .hasAnyRole("SCRUM_MASTER", "PROJECT_MANAGER", "DEVELOPER", "ADMIN", "SUPER_ADMIN")
                .requestMatchers("/api/scrummaster/**").hasAnyRole("SCRUM_MASTER", "PROJECT_MANAGER", "ADMIN", "SUPER_ADMIN")

                .requestMatchers("/api/developer/**").hasAnyRole("DEVELOPER", "ADMIN", "SUPER_ADMIN")

                .requestMatchers(HttpMethod.GET, "/api/qa/test-cases", "/api/qa/bugs", "/api/qa/bugs/*/replies")
                    .hasAnyRole("QA_ENGINEER", "ADMIN", "SUPER_ADMIN", "DEVELOPER")
                .requestMatchers(HttpMethod.POST, "/api/qa/bugs/*/replies")
                    .hasAnyRole("QA_ENGINEER", "ADMIN", "SUPER_ADMIN", "DEVELOPER")
                .requestMatchers("/api/qa/**").hasAnyRole("QA_ENGINEER", "ADMIN", "SUPER_ADMIN")

                .requestMatchers("/api/viewer/**").hasAnyRole("VIEWER", "ADMIN", "SUPER_ADMIN")
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", sharedCorsConfiguration);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
