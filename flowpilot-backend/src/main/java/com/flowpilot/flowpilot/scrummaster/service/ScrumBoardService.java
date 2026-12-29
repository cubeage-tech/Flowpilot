package com.flowpilot.flowpilot.scrummaster.service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.flowpilot.flowpilot.common.event.ScrumTaskChangedEvent;
import com.flowpilot.flowpilot.common.model.User;
import com.flowpilot.flowpilot.common.repository.UserRepository;
import com.flowpilot.flowpilot.qa.model.QABugReport;
import com.flowpilot.flowpilot.qa.repository.QABugRepository;
import com.flowpilot.flowpilot.scrummaster.dto.ScrumBoardDto;
import com.flowpilot.flowpilot.scrummaster.dto.ScrumProjectDto;
import com.flowpilot.flowpilot.scrummaster.dto.ScrumTaskDto;
import com.flowpilot.flowpilot.scrummaster.exception.ScrumNotFoundException;
import com.flowpilot.flowpilot.scrummaster.exception.ScrumValidationException;
import com.flowpilot.flowpilot.scrummaster.model.ScrumSprint;
import com.flowpilot.flowpilot.scrummaster.model.ScrumSubtask;
import com.flowpilot.flowpilot.scrummaster.model.ScrumTask;
import com.flowpilot.flowpilot.scrummaster.model.ScrumWipLimit;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumSprintRepository;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumSubtaskRepository;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumTaskRepository;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumWipLimitRepository;

/**
 * Scrum board service (SRS Module 5): sprint tasks, subtasks, and QA bugs
 * grouped into flow columns with WIP limits, filtering, and search.
 */
@Service
public class ScrumBoardService {

    private static final Map<ScrumTask.Status, String> COLUMN_LABELS;

    static {
        Map<ScrumTask.Status, String> labels = new LinkedHashMap<>();
        labels.put(ScrumTask.Status.BACKLOG, "Backlog");
        labels.put(ScrumTask.Status.SPRINT_READY, "Sprint ready");
        labels.put(ScrumTask.Status.TODO, "To do");
        labels.put(ScrumTask.Status.IN_PROGRESS, "In progress");
        labels.put(ScrumTask.Status.CODE_REVIEW, "Review");
        labels.put(ScrumTask.Status.TESTING, "Testing");
        labels.put(ScrumTask.Status.DONE, "Done");
        labels.put(ScrumTask.Status.BLOCKED, "Blocked");
        COLUMN_LABELS = Collections.unmodifiableMap(labels);
    }

    public record BoardFilter(Long assigneeId, String priority, String label, String search, Boolean unassigned) {}

    private final ScrumTaskRepository taskRepository;
    private final ScrumSprintRepository sprintRepository;
    private final ScrumWipLimitRepository wipLimitRepository;
    private final UserRepository userRepository;
    private final ScrumTaskService taskService;
    private final ScrumProjectService projectService;
    private final QABugRepository qaBugRepository;
    private final ScrumSubtaskRepository subtaskRepository;
    private final ApplicationEventPublisher eventPublisher;

    public ScrumBoardService(
            ScrumTaskRepository taskRepository,
            ScrumSprintRepository sprintRepository,
            ScrumWipLimitRepository wipLimitRepository,
            UserRepository userRepository,
            ScrumTaskService taskService,
            ScrumProjectService projectService,
            QABugRepository qaBugRepository,
            ScrumSubtaskRepository subtaskRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.taskRepository = taskRepository;
        this.sprintRepository = sprintRepository;
        this.wipLimitRepository = wipLimitRepository;
        this.userRepository = userRepository;
        this.taskService = taskService;
        this.projectService = projectService;
        this.qaBugRepository = qaBugRepository;
        this.subtaskRepository = subtaskRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    @SuppressWarnings("null")
    public ScrumBoardDto.Response getBoard(Long projectId, Long sprintId, BoardFilter filter) {
        Optional<ScrumSprint> sprintOpt = findSprint(projectId, sprintId);
        if (sprintOpt.isEmpty()) {
            if (sprintId != null) {
                throw new ScrumNotFoundException("Sprint " + sprintId + " not found.");
            }
            return new ScrumBoardDto.Response(
                    projectId, projectNameOf(projectId), null, "No Sprints", null,
                    0, 0, List.of(), loadMembers(projectId),
                    buildColumns(Map.of(), Map.of(), loadWipLimits()));
        }

        ScrumSprint sprint = sprintOpt.get();
        Long scopeProjectId = sprint.getProjectId();
        List<ScrumTask> tasks = taskRepository.findBySprintIdOrderByStatusAscTaskKeyAsc(sprint.getId());
        List<ScrumTaskDto.Card> taskCards = taskService.toCards(tasks);
        List<ScrumTaskDto.Member> members = loadMembers(scopeProjectId);

        List<ScrumTaskDto.Card> allCards = new ArrayList<>(taskCards);
        Set<String> existingKeys = taskCards.stream()
                .map(ScrumTaskDto.Card::taskKey)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        LocalDateTime now = LocalDateTime.now();
        if (!tasks.isEmpty()) {
            Map<Long, ScrumTask> taskById = tasks.stream().collect(Collectors.toMap(ScrumTask::getId, t -> t));
            for (ScrumSubtask subtask : subtaskRepository.findByTaskIdInOrderByIdAsc(taskById.keySet())) {
                ScrumTask parent = taskById.get(subtask.getTask().getId());
                if (parent != null) {
                    allCards.add(toSubtaskCard(subtask, parent, sprint.getId(), now));
                }
            }
        }

        List<QABugReport> qaBugs = scopeProjectId != null
                ? qaBugRepository.findByProjectIdOrProjectIdIsNull(scopeProjectId)
                : qaBugRepository.findAll();
        if (!qaBugs.isEmpty()) {
            Map<String, ScrumTaskDto.Member> memberByIdentity = indexMembersByIdentity(members);
            for (QABugReport bug : qaBugs) {
                if (bug.getBugId() == null || !existingKeys.contains(bug.getBugId())) {
                    allCards.add(toQaBugCard(bug, memberByIdentity, sprint.getId(), now));
                }
            }
        }

        Set<String> labelSet = new HashSet<>();
        Map<String, List<ScrumTaskDto.Card>> allByStatus = new HashMap<>();
        for (ScrumTaskDto.Card card : allCards) {
            allByStatus.computeIfAbsent(card.status(), k -> new ArrayList<>()).add(card);
            if (card.labels() != null) {
                labelSet.addAll(card.labels());
            }
        }
        List<String> availableLabels = new ArrayList<>(labelSet);
        availableLabels.sort(String::compareToIgnoreCase);

        List<ScrumTaskDto.Card> visibleCards = applyFilters(allCards, filter);
        Map<String, List<ScrumTaskDto.Card>> visibleByStatus = visibleCards == allCards
                ? allByStatus
                : groupByStatus(visibleCards);

        List<ScrumBoardDto.Column> columns = buildColumns(allByStatus, visibleByStatus, loadWipLimits());
        int totalTasks = columns.stream().mapToInt(ScrumBoardDto.Column::taskCount).sum();
        int totalPoints = columns.stream().mapToInt(ScrumBoardDto.Column::totalPoints).sum();

        return new ScrumBoardDto.Response(
                scopeProjectId, projectNameOf(scopeProjectId), sprint.getId(), sprint.getName(),
                sprint.getStatus() == null ? null : sprint.getStatus().name(),
                totalTasks, totalPoints, availableLabels, members, columns);
    }

    @Transactional
    public ScrumTaskDto.Card moveTask(Long taskId, ScrumBoardDto.MoveRequest request) {
        if (taskId == null) throw new ScrumValidationException("Task id is required.");
        if (request == null) throw new ScrumValidationException("Move details are required.");

        ScrumTask.Status target = parseEnum(ScrumTask.Status.class, request.status(), "board column");

        if (taskId <= -1_000_000_000L) {
            long subtaskId = -(taskId + 1_000_000_000L);
            ScrumSubtask subtask = subtaskRepository.findById(subtaskId)
                    .orElseThrow(() -> new ScrumNotFoundException("Subtask " + subtaskId + " not found."));
            subtask.setStatus(target);
            subtask.setCompleted(target == ScrumTask.Status.DONE);
            ScrumSubtask saved = subtaskRepository.save(subtask);
            ScrumTask parent = saved.getTask();
            Long sprId = parent != null && parent.getSprint() != null ? parent.getSprint().getId() : null;
            return toSubtaskCard(saved, parent, sprId, LocalDateTime.now());
        }

        if (taskId < 0) {
            long bugRowId = -taskId;
            QABugReport bug = qaBugRepository.findById(bugRowId)
                    .orElseThrow(() -> new ScrumNotFoundException("QA Bug " + bugRowId + " not found."));
            bug.setStatus(mapStatusToQaBugStatus(target));
            QABugReport saved = qaBugRepository.save(bug);
            return toQaBugCard(saved, indexMembersByIdentity(loadMembers(saved.getProjectId())), null, LocalDateTime.now());
        }

        ScrumTask task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ScrumNotFoundException("Task " + taskId + " not found."));
        String blockedReason = taskService.resolveBlockedReason(task, target, request.blockedReason());
        task.moveTo(target);
        if (target == ScrumTask.Status.BLOCKED) {
            task.setBlockedReason(blockedReason);
        }

        ScrumTask saved = taskRepository.save(task);
        eventPublisher.publishEvent(new ScrumTaskChangedEvent(saved.getId()));
        return taskService.toCard(saved);
    }

    public Map<String, Integer> getWipLimits() {
        Map<ScrumTask.Status, Integer> limits = loadWipLimits();
        Map<String, Integer> response = new LinkedHashMap<>();
        for (ScrumTask.Status status : COLUMN_LABELS.keySet()) {
            Integer limit = limits.get(status);
            if (limit != null) response.put(status.name(), limit);
        }
        return response;
    }

    @Transactional
    public ScrumBoardDto.Response setWipLimit(
            ScrumBoardDto.WipLimitRequest request, Long projectId, Long sprintId, BoardFilter filter) {
        if (request == null) throw new ScrumValidationException("WIP limit details are required.");

        ScrumTask.Status status = parseEnum(ScrumTask.Status.class, request.status(), "board column");
        Integer limit = request.limit();
        if (limit != null && limit < 0) {
            throw new ScrumValidationException("WIP limit cannot be negative: " + limit);
        }

        ScrumWipLimit wipLimit = wipLimitRepository.findByStatus(status)
                .orElseGet(() -> new ScrumWipLimit(status, null));
        wipLimit.setLimitValue(limit == null || limit == 0 ? null : limit);
        wipLimitRepository.save(wipLimit);

        return getBoard(projectId, sprintId, filter);
    }

    private List<ScrumBoardDto.Column> buildColumns(
            Map<String, List<ScrumTaskDto.Card>> allByStatus,
            Map<String, List<ScrumTaskDto.Card>> visibleByStatus,
            Map<ScrumTask.Status, Integer> limits) {
        List<ScrumBoardDto.Column> columns = new ArrayList<>(COLUMN_LABELS.size());
        for (Map.Entry<ScrumTask.Status, String> entry : COLUMN_LABELS.entrySet()) {
            ScrumTask.Status status = entry.getKey();
            String key = status.name();
            List<ScrumTaskDto.Card> all = allByStatus.getOrDefault(key, List.of());
            List<ScrumTaskDto.Card> visible = visibleByStatus.getOrDefault(key, List.of());
            int points = all.stream().mapToInt(c -> c.storyPoints() == null ? 0 : c.storyPoints()).sum();
            Integer wipLimit = limits.get(status);
            columns.add(new ScrumBoardDto.Column(
                    key, entry.getValue(), all.size(), points, wipLimit,
                    wipLimit != null && all.size() > wipLimit, all.size() - visible.size(), visible));
        }
        return columns;
    }

    private Optional<ScrumSprint> findSprint(Long projectId, Long sprintId) {
        if (sprintId != null) {
            Optional<ScrumSprint> sprintOpt = sprintRepository.findById(sprintId);
            sprintOpt.ifPresent(sprint -> {
                if (projectId != null && !projectId.equals(sprint.getProjectId())) {
                    throw new ScrumValidationException(
                            "Sprint " + sprintId + " belongs to "
                                    + (sprint.getProjectId() == null ? "no project" : "project " + sprint.getProjectId())
                                    + ", not project " + projectId + ".");
                }
            });
            return sprintOpt;
        }
        if (projectId != null) {
            return sprintRepository.findFirstByProjectIdAndStatusOrderBySprintNumberDesc(projectId, ScrumSprint.Status.ACTIVE)
                    .or(() -> sprintRepository.findFirstByProjectIdAndStatusOrderByIdDesc(projectId, ScrumSprint.Status.ACTIVE))
                    .or(() -> sprintRepository.findFirstByProjectIdAndStatusOrderBySprintNumberDesc(projectId, ScrumSprint.Status.PLANNED))
                    .or(() -> sprintRepository.findFirstByProjectIdOrderBySprintNumberDesc(projectId))
                    .or(() -> sprintRepository.findFirstByProjectIdOrderByIdDesc(projectId));
        }
        return sprintRepository.findCurrentOrLatest();
    }

    private String projectNameOf(Long projectId) {
        return projectId == null ? null
                : projectService.findProject(projectId).map(ScrumProjectDto.Project::name).orElse(null);
    }

    private List<ScrumTaskDto.Card> applyFilters(List<ScrumTaskDto.Card> cards, BoardFilter filter) {
        if (filter == null) return cards;

        boolean unassignedOnly = Boolean.TRUE.equals(filter.unassigned());
        if (unassignedOnly && filter.assigneeId() != null) {
            throw new ScrumValidationException("assigneeId cannot be combined with unassigned=true.");
        }
        boolean assignedOnly = Boolean.FALSE.equals(filter.unassigned());
        String priority = trimToNull(filter.priority()) == null
                ? null : parseEnum(ScrumTask.Priority.class, filter.priority(), "priority").name();
        String label = trimToNull(filter.label());
        String rawSearch = trimToNull(filter.search());
        String search = rawSearch == null ? null : rawSearch.toLowerCase(Locale.ROOT);

        if (filter.assigneeId() == null && !unassignedOnly && !assignedOnly
                && priority == null && label == null && search == null) {
            return cards;
        }

        return cards.stream()
                .filter(c -> filter.assigneeId() == null || filter.assigneeId().equals(c.assigneeId()))
                .filter(c -> !unassignedOnly || c.assigneeId() == null)
                .filter(c -> !assignedOnly || c.assigneeId() != null)
                .filter(c -> priority == null || priority.equals(c.priority()))
                .filter(c -> label == null || (c.labels() != null && c.labels().stream().anyMatch(label::equalsIgnoreCase)))
                .filter(c -> search == null || containsIgnoreCase(c.taskKey(), search)
                        || containsIgnoreCase(c.title(), search)
                        || containsIgnoreCase(c.description(), search))
                .toList();
    }

    private static boolean containsIgnoreCase(String value, String lowerSearch) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(lowerSearch);
    }

    private Map<ScrumTask.Status, Integer> loadWipLimits() {
        Map<ScrumTask.Status, Integer> limits = new LinkedHashMap<>();
        for (ScrumWipLimit wipLimit : wipLimitRepository.findAll()) {
            if (wipLimit.getStatus() != null && wipLimit.getLimitValue() != null && wipLimit.getLimitValue() > 0) {
                limits.put(wipLimit.getStatus(), wipLimit.getLimitValue());
            }
        }
        return limits;
    }

    @SuppressWarnings("null")
    private List<ScrumTaskDto.Member> loadMembers(Long projectId) {
        List<User> candidates = userRepository.findAll();
        if (projectId != null) {
            Set<String> teamEmails = projectService.membersOfProject(projectId).stream()
                    .map(ScrumProjectDto.TeamMember::email)
                    .filter(Objects::nonNull)
                    .map(e -> e.trim().toLowerCase(Locale.ROOT))
                    .collect(Collectors.toSet());
            List<User> team = candidates.stream()
                    .filter(u -> u.getEmail() != null && teamEmails.contains(u.getEmail().trim().toLowerCase(Locale.ROOT)))
                    .toList();
            if (!team.isEmpty()) candidates = team;
        }
        return candidates.stream()
                .sorted(Comparator.comparing(User::getName, Comparator.nullsLast(String::compareToIgnoreCase)))
                .map(u -> new ScrumTaskDto.Member(
                        u.getId(), u.getName(), u.getEmail(), u.getRole(),
                        initialsOf(u.getName()), taskService.resolveDepartment(u.getEmail(), u.getRole())))
                .toList();
    }

    private static Map<String, List<ScrumTaskDto.Card>> groupByStatus(List<ScrumTaskDto.Card> cards) {
        Map<String, List<ScrumTaskDto.Card>> grouped = new HashMap<>();
        for (ScrumTaskDto.Card card : cards) {
            grouped.computeIfAbsent(card.status(), k -> new ArrayList<>()).add(card);
        }
        return grouped;
    }

    private static Map<String, ScrumTaskDto.Member> indexMembersByIdentity(List<ScrumTaskDto.Member> members) {
        if (members == null || members.isEmpty()) return Map.of();
        Map<String, ScrumTaskDto.Member> map = new HashMap<>(members.size() * 2);
        for (ScrumTaskDto.Member m : members) {
            if (m.email() != null && !m.email().isBlank()) map.putIfAbsent(m.email().trim().toLowerCase(Locale.ROOT), m);
            if (m.name() != null && !m.name().isBlank()) map.putIfAbsent(m.name().trim().toLowerCase(Locale.ROOT), m);
        }
        return map;
    }

    private ScrumTaskDto.Card toQaBugCard(
            QABugReport bug, Map<String, ScrumTaskDto.Member> memberByIdentity, Long sprintId, LocalDateTime now) {
        String assignedName = trimToNull(bug.getAssignedTo());
        ScrumTaskDto.Member matched = assignedName == null ? null
                : memberByIdentity.get(assignedName.toLowerCase(Locale.ROOT));

        List<String> labels = new ArrayList<>(2);
        labels.add("QA Bug");
        if (bug.getEnvironment() != null && !bug.getEnvironment().isBlank()) {
            labels.add(bug.getEnvironment().trim());
        }

        return new ScrumTaskDto.Card(
                bug.getId() == null ? -1L : -bug.getId(),
                bug.getBugId() != null ? bug.getBugId() : "BUG-" + bug.getId(),
                bug.getTitle(), bug.getStepsToReproduce(),
                mapQaSeverityToPriority(bug.getSeverity()), mapQaBugStatusToBoardStatus(bug.getStatus()),
                0, null, null, null, labels, null,
                matched == null ? null : matched.id(),
                matched != null ? matched.name() : assignedName,
                matched != null ? matched.initials() : initialsOf(assignedName),
                matched == null ? null : matched.department(),
                matched == null ? null : matched.email(),
                matched == null ? null : matched.role(),
                null, bug.getCreatedBy(), sprintId, daysInColumn(bug.getCreatedAt(), now),
                false, false, 0, 0, bug.getProjectId(), null, "BUG", null);
    }

    private ScrumTaskDto.Card toSubtaskCard(
            ScrumSubtask subtask, ScrumTask parent, Long sprintId, LocalDateTime now) {
        User assignee = subtask.getAssignee();
        String parentKey = parent != null && parent.getTaskKey() != null ? parent.getTaskKey() : "TASK";
        ScrumTask.Status effectiveStatus = subtask.getStatus() != null
                ? subtask.getStatus()
                : (subtask.isCompleted() ? ScrumTask.Status.DONE : ScrumTask.Status.TODO);

        return new ScrumTaskDto.Card(
                -(1_000_000_000L + subtask.getId()),
                parentKey + " · S" + subtask.getId(),
                subtask.getTitle(),
                parent != null ? "Sub-task of " + parentKey + ": " + parent.getTitle() : null,
                parent != null && parent.getPriority() != null ? parent.getPriority().name() : ScrumTask.Priority.MEDIUM.name(),
                effectiveStatus.name(),
                0, null, null, parent != null ? parent.getDueDate() : null,
                List.of("Subtask", parentKey), null,
                assignee == null ? null : assignee.getId(),
                assignee == null ? null : assignee.getName(),
                assignee == null ? "?" : ScrumTask.initialsOf(assignee.getName()),
                assignee == null ? null : taskService.resolveDepartment(assignee.getEmail(), assignee.getRole()),
                assignee == null ? null : assignee.getEmail(),
                assignee == null ? null : assignee.getRole(),
                null, null, sprintId, daysInColumn(subtask.getCreatedAt(), now),
                false, false, 0, 0, parent != null ? parent.getProjectId() : null,
                null, "TASK", parent != null ? parent.getUserStoryId() : null);
    }

    private static int daysInColumn(LocalDateTime createdAt, LocalDateTime now) {
        return createdAt == null ? 0 : (int) Math.max(0, Duration.between(createdAt, now).toDays());
    }

    private static String initialsOf(String name) {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) return parts[0].substring(0, 1).toUpperCase(Locale.ROOT);
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1)).toUpperCase(Locale.ROOT);
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> type, String raw, String what) {
        String value = trimToNull(raw);
        if (value == null) throw new ScrumValidationException(what + " is required.");
        try {
            return Enum.valueOf(type, value.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ScrumValidationException("Unknown " + what + ": " + raw);
        }
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String mapQaSeverityToPriority(String severity) {
        if (severity == null) return ScrumTask.Priority.MEDIUM.name();
        return switch (severity.trim().toUpperCase(Locale.ROOT)) {
            case "CRITICAL", "BLOCKER", "HIGHEST", "P0", "S1" -> ScrumTask.Priority.HIGHEST.name();
            case "HIGH", "MAJOR", "P1", "S2" -> ScrumTask.Priority.HIGH.name();
            case "LOW", "MINOR", "P3", "S4" -> ScrumTask.Priority.LOW.name();
            case "LOWEST", "TRIVIAL", "P4" -> ScrumTask.Priority.LOWEST.name();
            default -> ScrumTask.Priority.MEDIUM.name();
        };
    }

    private static String mapQaBugStatusToBoardStatus(String status) {
        if (status == null) return ScrumTask.Status.TODO.name();
        return switch (status.trim().toUpperCase(Locale.ROOT)) {
            case "IN PROGRESS", "IN_PROGRESS", "INVESTIGATING", "ASSIGNED" -> ScrumTask.Status.IN_PROGRESS.name();
            case "CODE REVIEW", "CODE_REVIEW", "REVIEW" -> ScrumTask.Status.CODE_REVIEW.name();
            case "TESTING", "QA", "VERIFYING", "READY FOR QA" -> ScrumTask.Status.TESTING.name();
            case "RESOLVED", "FIXED", "CLOSED", "DONE", "VERIFIED" -> ScrumTask.Status.DONE.name();
            case "BLOCKED" -> ScrumTask.Status.BLOCKED.name();
            default -> ScrumTask.Status.TODO.name();
        };
    }

    private static String mapStatusToQaBugStatus(ScrumTask.Status status) {
        return switch (status) {
            case IN_PROGRESS -> "In Progress";
            case CODE_REVIEW, TESTING -> "Testing";
            case DONE -> "Resolved";
            case BLOCKED -> "Blocked";
            default -> "Open";
        };
    }
}
