package com.flowpilot.flowpilot.superadmin.service;

import com.flowpilot.flowpilot.common.dto.LoginRequestDto;
import com.flowpilot.flowpilot.common.dto.LoginResponseDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.AfterThrowing;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Pointcut;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Component;

@Slf4j
@Aspect
@Component
@RequiredArgsConstructor
public class FailedLoginAttemptAspect {

    private final FailedLoginAttemptService failedLoginAttemptService;
    private final EmailService emailService;
    private final SuperAdminAuditLogsService auditLogsService;
    private final SuperAdminSettingsService settingsService;

    /*
     * Monitors the existing AuthService.login() method
     * without modifying AuthService.java.
     */
    @Pointcut(
        "execution(* com.flowpilot.flowpilot.common.service.AuthService.login(..))"
    )
    public void loginMethod() {
    }

    /*
     * Successful login:
     * reset the failed-login counter for that email.
     */
    @AfterReturning(
        pointcut = "loginMethod() && args(request)",
        returning = "response"
    )
    public void successfulLogin(
            LoginRequestDto request,
            Object response
    ) {
        failedLoginAttemptService.resetAttempts(
            request.getEmail()
        );
        String userName = request.getEmail();
        if (response instanceof LoginResponseDto loginResponse
                && loginResponse.getName() != null
                && !loginResponse.getName().isBlank()) {
            userName = loginResponse.getName();
        }
        Long userId = null;
        if (response instanceof LoginResponseDto loginResponse) {
            userId = loginResponse.getUserId();
        }
        auditLogsService.recordLoginQuietly(
            userName,
            userId != null
                ? String.format("EMP-%03d", userId)
                : request.getEmail()
        );
    }

    /*
     * Failed login:
     * record the failed attempt.
     */
    @AfterThrowing(
        pointcut = "loginMethod() && args(request)",
        throwing = "exception"
    )
    public void failedLogin(
            LoginRequestDto request,
            Throwable exception
    ) {

        // Only count invalid username/password attempts.
        if (!(exception instanceof BadCredentialsException)) {
            return;
        }

        String attemptedEmail = request.getEmail();

        int attempts =
                failedLoginAttemptService.recordFailedAttempt(
                    attemptedEmail
                );

        log.warn("Failed login detected for {} (attempt #{})", attemptedEmail, attempts);

        int maxAttempts = Math.max(1, settingsService.getMaximumLoginAttempts());

        if (attempts >= maxAttempts) {
            if (settingsService.isSecurityAlerts()) {
                log.warn("{} failed login attempts reached for {} - sending security alert", maxAttempts, attemptedEmail);

                String time = java.time.LocalDateTime.now()
                        .format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));

                emailService.sendFailedLoginAlert(
                        settingsService.getNotificationEmail(),
                        attemptedEmail,
                        "Unknown",
                        "Unknown",
                        time,
                        maxAttempts
                );
            }

            failedLoginAttemptService.resetAfterAlert(attemptedEmail);
        }
    }
}