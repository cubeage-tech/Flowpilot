package com.flowpilot.flowpilot.pm.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.flowpilot.flowpilot.common.model.User;
import com.flowpilot.flowpilot.pm.dto.PMAnalyticsTaskDto;
import com.flowpilot.flowpilot.scrummaster.model.ScrumTask;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumTaskRepository;

@Service
public class PMAnalyticsService {

    private final ScrumTaskRepository taskRepository;

    public PMAnalyticsService(ScrumTaskRepository taskRepository) {
        this.taskRepository = taskRepository;
    }

    @Transactional(readOnly = true)
    public List<PMAnalyticsTaskDto> getAnalyticsTasks() {
        return taskRepository.findAllWithSprintAndAssigneeOrderByCreatedAtDesc()
                .stream()
                .map(this::toAnalyticsDto)
                .toList();
    }

    private PMAnalyticsTaskDto toAnalyticsDto(ScrumTask task) {
        User assignee = task.getAssignee();
        return new PMAnalyticsTaskDto(
                task.getId(),
                task.getTaskKey(),
                task.getTitle(),
                task.getStatus() != null ? task.getStatus().name() : null,
                task.getStoryPoints(),
                task.getSprint() != null ? task.getSprint().getId() : null,
                assignee != null ? assignee.getId() : null,
                assignee != null ? assignee.getName() : null,
                assignee != null ? assignee.getRole() : null,
                task.getCreatedAt(),
                task.getCompletedAt(),
                task.getActualHours()
        );
    }
}
