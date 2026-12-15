package com.flowpilot.flowpilot.superadmin.service;

import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class FailedLoginAttemptService {

    private final Map<String, Integer> failedAttempts =
            new ConcurrentHashMap<>();

    @SuppressWarnings("null")
    public int recordFailedAttempt(String email) {
        String key = normalizeKey(email);
        if (key.isEmpty()) {
            return 0;
        }
        return failedAttempts.merge(
                key,
                1,
                Integer::sum
        );
    }

    public void resetAttempts(String email) {
        String key = normalizeKey(email);
        if (!key.isEmpty()) {
            failedAttempts.remove(key);
        }
    }

    public int getAttempts(String email) {
        String key = normalizeKey(email);
        return key.isEmpty() ? 0 : failedAttempts.getOrDefault(key, 0);
    }

    public void resetAfterAlert(String email) {
        String key = normalizeKey(email);
        if (!key.isEmpty()) {
            failedAttempts.remove(key);
        }
    }

    private String normalizeKey(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }
}
