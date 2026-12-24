package com.flowpilot.flowpilot.security;

/**
 * Normalizes role labels stored in the database or sent from the UI into
 * canonical Spring Security role names (without the {@code ROLE_} prefix).
 */
public final class RoleNormalizer {

    private RoleNormalizer() {
    }

    public static String normalize(String role) {
        if (role == null) {
            return "";
        }
        String normalized = role.trim()
                .toUpperCase()
                .replace(" ", "_")
                .replace("-", "_");

        return switch (normalized) {
            case "ADMINISTRATOR" -> "ADMIN";
            case "SUPER_ADMINISTRATOR", "SUPERADMIN" -> "SUPER_ADMIN";
            case "PM" -> "PROJECT_MANAGER";
            case "SCRUM" -> "SCRUM_MASTER";
            case "QA", "QUALITY_ASSURANCE", "QUALITY_ASSURANCE_ENGINEER" -> "QA_ENGINEER";
            default -> normalized;
        };
    }
}
