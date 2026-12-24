package com.flowpilot.flowpilot.pm.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Analytics projection for Scrum tasks consumed by PM Analytics endpoints.
 */
public record PMAnalyticsTaskDto(
        Long id,
        String taskKey,
        String title,
        String status,
        Integer storyPoints,
        Long sprintId,
        Long assigneeId,
        String assigneeName,
        String assigneeRole,
        LocalDateTime createdAt,
        LocalDateTime completedAt,
        BigDecimal actualHours
) {
}
