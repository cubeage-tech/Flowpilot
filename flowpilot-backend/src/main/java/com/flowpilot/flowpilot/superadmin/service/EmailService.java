package com.flowpilot.flowpilot.superadmin.service;

import java.util.concurrent.CompletableFuture;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @org.springframework.beans.factory.annotation.Value("${spring.mail.username:}")
    private String fromEmail;

    /*
     * ============================================================
     * WELCOME EMAIL
     * ============================================================
     */
    public void sendWelcomeEmail(
            String recipientEmail,
            String name,
            String password,
            String role,
            String department,
            String designation
    ) {
        SimpleMailMessage message = buildMessage(
                recipientEmail,
                "Welcome to FlowPilot - Your Account Details",
                "Hello " + name + ",\n\n" +
                "Welcome to FlowPilot!\n\n" +
                "Your account has been created by the Administrator.\n\n" +
                "ACCOUNT DETAILS\n" +
                "-------------------------\n" +
                "Name: " + name + "\n" +
                "Email: " + recipientEmail + "\n" +
                "Role: " + role + "\n" +
                "Department: " + department + "\n" +
                "Designation: " + designation + "\n\n" +
                "LOGIN CREDENTIALS\n" +
                "-------------------------\n" +
                "Email: " + recipientEmail + "\n" +
                "Temporary Password: " + password + "\n\n" +
                "Please use these credentials to log in to FlowPilot.\n" +
                "For security, please change your password after your first login.\n\n" +
                "Regards,\n" +
                "FlowPilot Team"
        );
        sendAsync(message, "welcome email to " + recipientEmail);
    }

    /*
     * ============================================================
     * PASSWORD RESET EMAIL
     * ============================================================
     */
    public void sendPasswordResetEmail(
            String recipientEmail,
            String name,
            String newPassword
    ) {
        SimpleMailMessage message = buildMessage(
                recipientEmail,
                "FlowPilot - Your Password Has Been Reset",
                "Hello " + name + ",\n\n" +
                "Your FlowPilot account password has been reset by an administrator.\n\n" +
                "NEW LOGIN CREDENTIALS\n" +
                "-------------------------\n" +
                "Email: " + recipientEmail + "\n" +
                "New Password: " + newPassword + "\n\n" +
                "Please log in and update your password immediately from your profile settings.\n\n" +
                "Regards,\n" +
                "FlowPilot Security Team"
        );
        sendAsync(message, "password reset email to " + recipientEmail);
    }

    /*
     * ============================================================
     * FAILED LOGIN SECURITY ALERT
     * ============================================================
     *
     * This email is sent to the Super Administrator after
     * 3 consecutive failed login attempts.
     */
    public void sendFailedLoginAlert(
            String attemptedEmail,
            String device,
            String ipAddress,
            String time
    ) {
        sendFailedLoginAlert(null, attemptedEmail, device, ipAddress, time, 3);
    }

    public void sendFailedLoginAlert(
            String recipientEmail,
            String attemptedEmail,
            String device,
            String ipAddress,
            String time,
            int maxAttempts
    ) {
        String targetRecipient = (recipientEmail != null && !recipientEmail.isBlank())
                ? recipientEmail.trim()
                : (fromEmail != null && !fromEmail.isBlank() ? fromEmail : "admin@flowpilot.com");
        SimpleMailMessage message = buildMessage(
                targetRecipient,
                "FlowPilot Security Alert - " + maxAttempts + " Failed Login Attempts",
                "FlowPilot Security Alert\n\n" +
                "Failed Login Attempts Threshold Reached (" + maxAttempts + ")\n\n" +
                "There have been " + maxAttempts + " consecutive failed login attempts " +
                "on a FlowPilot account.\n\n" +
                "Attempted Account\n" +
                "-------------------------\n" +
                "Email: " + attemptedEmail + "\n\n" +
                "Device\n" +
                "-------------------------\n" +
                device + "\n\n" +
                "IP Address\n" +
                "-------------------------\n" +
                ipAddress + "\n\n" +
                "Time\n" +
                "-------------------------\n" +
                time + "\n\n" +
                "If this activity was not authorized, please review " +
                "the account and take appropriate security action.\n\n" +
                "Regards,\n" +
                "FlowPilot Security Team"
        );
        sendAsync(message, "failed login alert email");
    }

    private SimpleMailMessage buildMessage(String to, String subject, String body) {
        SimpleMailMessage message = new SimpleMailMessage();
        if (fromEmail != null && !fromEmail.isBlank()) {
            message.setFrom(fromEmail);
        }
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        return message;
    }

    private void sendAsync(SimpleMailMessage message, String description) {
        // Send asynchronously so SMTP latency or blocks never stall HTTP login/user requests.
        CompletableFuture.runAsync(() -> {
            try {
                mailSender.send(message);
                log.info("Sent {}", description);
            } catch (Exception e) {
                log.error("Failed to send {}: {}", description, e.getMessage());
            }
        });
    }
}
