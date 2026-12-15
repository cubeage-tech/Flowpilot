package com.flowpilot.flowpilot.superadmin.service;

import org.junit.jupiter.api.Test;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.lang.reflect.Proxy;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertTrue;

class EmailServiceTest {

    @Test
    void sendFailedLoginAlertDoesNotBlockCallerThread() throws InterruptedException {
        CountDownLatch sendStarted = new CountDownLatch(1);
        CountDownLatch releaseSend = new CountDownLatch(1);

        JavaMailSender mailSender = (JavaMailSender) Proxy.newProxyInstance(
                JavaMailSender.class.getClassLoader(),
                new Class<?>[]{JavaMailSender.class},
                (proxy, method, args) -> {
                    if ("send".equals(method.getName()) && args != null && args.length == 1
                            && args[0] instanceof SimpleMailMessage) {
                        sendStarted.countDown();
                        releaseSend.await(2, TimeUnit.SECONDS);
                        return null;
                    }
                    throw new UnsupportedOperationException("Unexpected method: " + method.getName());
                }
        );

        EmailService emailService = new EmailService(mailSender);

        long startNanos = System.nanoTime();
        emailService.sendFailedLoginAlert("user@example.com", "Unknown", "Unknown", "2026-12-14 14:40:00");
        long elapsedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos);

        assertTrue(elapsedMs < 500, "Expected async return, took " + elapsedMs + "ms");
        assertTrue(sendStarted.await(2, TimeUnit.SECONDS));
        releaseSend.countDown();
    }
}
