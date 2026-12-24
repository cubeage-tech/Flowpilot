package com.flowpilot.flowpilot.common.event;

/**
 * Domain event published after a Scrum task is created, updated, or moved
 * so downstream modules (such as QA test-case tracking) can synchronize incrementally
 * without performing writes during read-only GET requests.
 */
public record ScrumTaskChangedEvent(Long taskId) {
}
