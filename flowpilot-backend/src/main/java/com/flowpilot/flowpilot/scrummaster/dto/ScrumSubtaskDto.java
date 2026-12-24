package com.flowpilot.flowpilot.scrummaster.dto;

public class ScrumSubtaskDto {

    public record Item(
            Long id,
            Long taskId,
            String title,
            boolean completed,
            String status,
            Long assigneeId,
            String assigneeName,
            String assigneeInitials
    ) {
        public Item(
                Long id,
                Long taskId,
                String title,
                boolean completed,
                Long assigneeId,
                String assigneeName,
                String assigneeInitials
        ) {
            this(
                    id,
                    taskId,
                    title,
                    completed,
                    completed ? "DONE" : "TODO",
                    assigneeId,
                    assigneeName,
                    assigneeInitials
            );
        }
    }

    public record CreateRequest(
            String title,
            Long assigneeId,
            String status
    ) {
        public CreateRequest(String title, Long assigneeId) {
            this(title, assigneeId, null);
        }
    }

    public record UpdateRequest(
            String title,
            Boolean completed,
            String status,
            Long assigneeId,
            Boolean unassign
    ) {
        public UpdateRequest(String title, Boolean completed, Long assigneeId, Boolean unassign) {
            this(title, completed, null, assigneeId, unassign);
        }
    }
}
