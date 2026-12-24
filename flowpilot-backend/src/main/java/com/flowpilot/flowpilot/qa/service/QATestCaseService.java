package com.flowpilot.flowpilot.qa.service;

import com.flowpilot.flowpilot.common.event.ScrumTaskChangedEvent;
import com.flowpilot.flowpilot.pm.model.PMProject;
import com.flowpilot.flowpilot.pm.repository.PMProjectsRepository;
import com.flowpilot.flowpilot.qa.model.QATestCase;
import com.flowpilot.flowpilot.qa.repository.QATestCaseRepository;
import com.flowpilot.flowpilot.scrummaster.model.ScrumBoardTask;
import com.flowpilot.flowpilot.scrummaster.model.ScrumTask;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumBoardTaskRepository;
import com.flowpilot.flowpilot.superadmin.model.SuperAdminUser;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class QATestCaseService {

    private final QATestCaseRepository testCaseRepository;
    private final ScrumBoardTaskRepository scrumBoardTaskRepository;
    private final com.flowpilot.flowpilot.scrummaster.repository.ScrumTaskRepository scrumTaskRepository;
    private final PMProjectsRepository pmProjectsRepository;
    private final com.flowpilot.flowpilot.superadmin.repository.SuperAdminUserRepository superAdminUserRepository;

    public QATestCaseService(
            QATestCaseRepository testCaseRepository,
            ScrumBoardTaskRepository scrumBoardTaskRepository,
            com.flowpilot.flowpilot.scrummaster.repository.ScrumTaskRepository scrumTaskRepository,
            PMProjectsRepository pmProjectsRepository,
            com.flowpilot.flowpilot.superadmin.repository.SuperAdminUserRepository superAdminUserRepository) {

        this.testCaseRepository = testCaseRepository;
        this.scrumBoardTaskRepository = scrumBoardTaskRepository;
        this.scrumTaskRepository = scrumTaskRepository;
        this.pmProjectsRepository = pmProjectsRepository;
        this.superAdminUserRepository = superAdminUserRepository;
    }

    private String resolveDepartment(String email, String role) {
        if (email != null && !email.isBlank() && superAdminUserRepository != null) {
            var opt = superAdminUserRepository.findByEmail(email.trim());
            if (opt.isPresent() && opt.get().getDepartment() != null && !opt.get().getDepartment().isBlank()) {
                return opt.get().getDepartment().trim();
            }
        }
        if (role != null && !role.isBlank()) {
            return switch (role.trim().toUpperCase()) {
                case "DEVELOPER" -> "Engineering";
                case "QA" -> "Quality Assurance";
                case "SCRUMMASTER", "SCRUM_MASTER" -> "Scrum Team";
                case "PM", "PROJECT_MANAGER" -> "Project Management";
                case "ADMIN" -> "Administration";
                default -> "General";
            };
        }
        return "Quality Assurance";
    }

    /*
     * =========================================================
     * GET ALL TEST CASES
     *
     * Synchronize Scrum Master tasks first so that QA always
     * receives the latest assignment/details.
     * =========================================================
     */
    @Transactional(readOnly = true)
    public List<QATestCase> getAllTestCases() {
        return testCaseRepository.findAll();
    }

    @EventListener
    @Transactional
    public void onScrumTaskChanged(ScrumTaskChangedEvent event) {
        if (event == null || event.taskId() == null) {
            return;
        }
        scrumTaskRepository.findById(event.taskId()).ifPresent(task -> {
            Map<Long, String> projectNames = new HashMap<>();
            Long projectId = resolveProjectId(task);
            if (projectId != null) {
                pmProjectsRepository.findById(projectId)
                        .ifPresent(p -> projectNames.put(projectId, formatProjectName(p)));
            }
            Map<String, String> deptByEmail = new HashMap<>();
            if (task.getAssignee() != null && task.getAssignee().getEmail() != null) {
                String email = task.getAssignee().getEmail().trim().toLowerCase();
                superAdminUserRepository.findByEmail(task.getAssignee().getEmail().trim())
                        .filter(u -> u.getDepartment() != null && !u.getDepartment().isBlank())
                        .ifPresent(u -> deptByEmail.put(email, u.getDepartment().trim()));
            }
            upsertScrumTask(task, projectNames, deptByEmail, null, null, null);
        });
    }

    /*
     * =========================================================
     * GET ONE TEST CASE
     * =========================================================
     */
    @Transactional(readOnly = true)
    @SuppressWarnings("null")
    public QATestCase getTestCase(Long id) {

        return testCaseRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Test case not found: " + id
                        )
                );
    }

    /*
     * =========================================================
     * CREATE TEST CASE
     * =========================================================
     */
    @Transactional
    public QATestCase createTestCase(
            QATestCase testCase) {

        if (testCase == null) {
            throw new IllegalArgumentException(
                    "Test case cannot be null"
            );
        }

        if (testCase.getTestId() == null ||
                testCase.getTestId().trim().isEmpty()) {

            throw new IllegalArgumentException(
                    "Test ID is required"
            );
        }

        if (testCase.getTitle() == null ||
                testCase.getTitle().trim().isEmpty()) {

            throw new IllegalArgumentException(
                    "Test title is required"
            );
        }

        String cleanTestId =
                testCase.getTestId().trim();

        if (testCaseRepository.existsByTestId(
                cleanTestId)) {

            throw new IllegalArgumentException(
                    "Test ID already exists: "
                            + cleanTestId
            );
        }

        testCase.setId(null);

        testCase.setTestId(
                cleanTestId
        );

        testCase.setTitle(
                testCase.getTitle().trim()
        );

        if (testCase.getStatus() == null ||
                testCase.getStatus().isBlank()) {

            testCase.setStatus("Pending");

        } else {

            testCase.setStatus(
                    testCase.getStatus().trim()
            );
        }

        if (testCase.getAssignedTo() != null) {

            testCase.setAssignedTo(
                    testCase.getAssignedTo().trim()
            );
        }

        if (testCase.getProject() != null) {

            testCase.setProject(
                    testCase.getProject().trim()
            );
        }

        if (testCase.getType() != null) {

            testCase.setType(
                    testCase.getType().trim()
            );
        }

        if (testCase.getLinkedTask() != null) {

            testCase.setLinkedTask(
                    testCase.getLinkedTask().trim()
            );
        }

        if (testCase.getPriority() != null) {

            testCase.setPriority(
                    testCase.getPriority().trim()
            );
        }

        return testCaseRepository.save(
                testCase
        );
    }

    /*
     * =========================================================
     * UPDATE STATUS
     *
     * QA can change only the QA execution status.
     * =========================================================
     */
    @Transactional
    @SuppressWarnings("null")
    public QATestCase updateStatus(
            Long id,
            String status) {

        if (status == null ||
                status.trim().isEmpty()) {

            throw new IllegalArgumentException(
                    "Status is required"
            );
        }

        String cleanStatus =
                status.trim();

        if (!cleanStatus.equalsIgnoreCase("Passed") &&
                !cleanStatus.equalsIgnoreCase("Failed") &&
                !cleanStatus.equalsIgnoreCase("Pending") &&
                !cleanStatus.equalsIgnoreCase("In Testing") &&
                !cleanStatus.equalsIgnoreCase("Blocked")) {

            throw new IllegalArgumentException(
                    "Invalid status: " + status
            );
        }

        QATestCase existing =
                testCaseRepository
                        .findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Test case not found: " + id
                                )
                        );

        existing.setStatus(
                cleanStatus
        );

        return testCaseRepository.save(
                existing
        );
    }

    /*
     * =========================================================
     * SYNCHRONIZE SCRUM MASTER TASKS TO QA
     *
     * Source:
     *
     * scrum_board_tasks
     *
     * Destination:
     *
     * qa_test_cases
     *
     * Important behavior:
     *
     * 1. New Scrum task -> create QA test case.
     *
     * 2. Existing Scrum task -> update assignment/details.
     *
     * 3. Existing QA status is NOT reset.
     *
     * This means:
     *
     * Scrum Master changes:
     * Priya -> Rahul
     *
     * QA automatically changes:
     * Priya -> Rahul
     *
     * while preserving:
     * Passed / Failed / Pending.
     * =========================================================
     */
    @Transactional
    @SuppressWarnings("null")
    public int syncScrumMasterTasks() {

        int changedCount = 0;

        /*
         * =====================================================
         * 1. SYNCHRONIZE ACTIVE SCRUM MASTER TASKS (scrum_tasks)
         * Preload lookup maps in batches to eliminate 4N+1 queries.
         * =====================================================
         */
        List<ScrumTask> modernTasks = scrumTaskRepository.findAll();
        if (!modernTasks.isEmpty()) {
            Map<Long, String> projectNames = new HashMap<>();
            for (PMProject p : pmProjectsRepository.findAll()) {
                projectNames.put(p.getId(), formatProjectName(p));
            }

            Map<String, String> deptByEmail = new HashMap<>();
            for (SuperAdminUser u : superAdminUserRepository.findAll()) {
                if (u.getEmail() != null && u.getDepartment() != null && !u.getDepartment().isBlank()) {
                    deptByEmail.put(u.getEmail().trim().toLowerCase(), u.getDepartment().trim());
                }
            }

            Map<Long, QATestCase> byScrumTaskId = new HashMap<>();
            Map<String, QATestCase> byLinkedTask = new HashMap<>();
            Set<String> usedTestIds = new HashSet<>();
            for (QATestCase tc : testCaseRepository.findAll()) {
                if (tc.getScrumTaskId() != null) {
                    byScrumTaskId.put(tc.getScrumTaskId(), tc);
                }
                if (tc.getLinkedTask() != null) {
                    byLinkedTask.put(tc.getLinkedTask(), tc);
                }
                if (tc.getTestId() != null) {
                    usedTestIds.add(tc.getTestId());
                }
            }

            for (ScrumTask task : modernTasks) {
                if (upsertScrumTask(task, projectNames, deptByEmail, byScrumTaskId, byLinkedTask, usedTestIds)) {
                    changedCount++;
                }
            }
            return changedCount;
        }

        /*
         * =====================================================
         * 2. SYNCHRONIZE LEGACY BOARD TASKS (scrum_board_tasks)
         * =====================================================
         */
        List<ScrumBoardTask> scrumTasks =
                scrumBoardTaskRepository.findAll();

        for (ScrumBoardTask task : scrumTasks) {

            if (task == null ||
                    task.getId() == null) {

                continue;
            }

            if (task.getTaskCode() == null ||
                    task.getTaskCode().isBlank()) {

                continue;
            }

            if (task.getTitle() == null ||
                    task.getTitle().isBlank()) {

                continue;
            }

            /*
             * =================================================
             * RESOLVE PM PROJECT
             * =================================================
             */

            String projectName = null;

            if (task.getProjectId() != null) {

                PMProject project =
                        pmProjectsRepository
                                .findById(
                                        task.getProjectId()
                                )
                                .orElse(null);

                if (project != null) {

                    if (project.getProjectCode() != null &&
                            !project.getProjectCode().isBlank()) {

                        projectName =
                                project.getProjectCode()
                                        + " - "
                                        + project.getProjectName();

                    } else {

                        projectName =
                                project.getProjectName();
                    }
                }
            }

            /*
             * =================================================
             * FIND EXISTING QA RECORD
             * =================================================
             */

            QATestCase existing =
                    testCaseRepository
                            .findByScrumTaskId(
                                    task.getId()
                            )
                            .orElse(null);

            /*
             * =================================================
             * CREATE NEW QA RECORD
             * =================================================
             */

            if (existing == null) {

                String generatedTestId =
                        task.getTaskCode()
                                .trim()
                                + "-QA";

                /*
                 * Protect unique test ID.
                 */
                if (testCaseRepository.existsByTestId(
                        generatedTestId)) {

                    int suffix = 2;

                    String baseId =
                            generatedTestId;

                    while (
                            testCaseRepository
                                    .existsByTestId(
                                            generatedTestId
                                                    + "-"
                                                    + suffix
                                    )
                    ) {

                        suffix++;
                    }

                    generatedTestId =
                            baseId
                                    + "-"
                                    + suffix;
                }

                QATestCase qaTestCase =
                        new QATestCase();

                /*
                 * Link the QA record to the
                 * actual Scrum Master task.
                 */
                qaTestCase.setScrumTaskId(
                        task.getId()
                );

                qaTestCase.setProjectId(
                        task.getProjectId()
                );

                qaTestCase.setTestId(
                        generatedTestId
                );

                qaTestCase.setTitle(
                        task.getTitle().trim()
                );

                qaTestCase.setType(
                        "Task"
                );

                qaTestCase.setLinkedTask(
                        task.getTaskCode().trim()
                );

                /*
                 * Priority derived from story points.
                 */
                Integer points =
                        task.getPoints();

                if (points != null &&
                        points >= 8) {

                    qaTestCase.setPriority(
                            "High"
                    );

                } else if (points != null &&
                        points >= 5) {

                    qaTestCase.setPriority(
                            "Medium"
                    );

                } else {

                    qaTestCase.setPriority(
                            "Low"
                    );
                }

                /*
                 * New QA task starts as Pending.
                 */
                qaTestCase.setStatus(
                        "Pending"
                );

                /*
                 * Scrum Master assignee.
                 */
                if (task.getAssigneeName() != null &&
                        !task.getAssigneeName().isBlank()) {

                    qaTestCase.setAssignedTo(
                            task.getAssigneeName().trim()
                    );
                }

                qaTestCase.setProject(
                        projectName
                );

                /*
                 * Save new QA record.
                 */
                testCaseRepository.save(
                        qaTestCase
                );

                changedCount++;

                continue;
            }

            /*
             * =================================================
             * UPDATE EXISTING QA RECORD
             *
             * DO NOT CHANGE QA STATUS.
             * =================================================
             */

            boolean changed = false;

            /*
             * Scrum task title.
             */
            String newTitle =
                    task.getTitle().trim();

            if (!newTitle.equals(
                    existing.getTitle())) {

                existing.setTitle(
                        newTitle
                );

                changed = true;
            }

            /*
             * Linked task code.
             */
            String newLinkedTask =
                    task.getTaskCode().trim();

            if (!newLinkedTask.equals(
                    safe(existing.getLinkedTask()))) {

                existing.setLinkedTask(
                        newLinkedTask
                );

                changed = true;
            }

            /*
             * Project ID.
             */
            if (!equalsLong(
                    existing.getProjectId(),
                    task.getProjectId()
            )) {

                existing.setProjectId(
                        task.getProjectId()
                );

                changed = true;
            }

            /*
             * Project name/code.
             */
            if (!equalsString(
                    existing.getProject(),
                    projectName
            )) {

                existing.setProject(
                        projectName
                );

                changed = true;
            }

            /*
             * Scrum Master assignee.
             *
             * This is the important part for:
             *
             * "each QA user sees their own tasks".
             */
            String newAssignee =
                    task.getAssigneeName() == null
                            ? null
                            : task.getAssigneeName().trim();

            if (!equalsString(
                    existing.getAssignedTo(),
                    newAssignee
            )) {

                existing.setAssignedTo(
                        newAssignee
                );

                changed = true;
            }

            /*
             * Update priority if story points changed.
             */
            String newPriority =
                    calculatePriority(
                            task.getPoints()
                    );

            if (!equalsString(
                    existing.getPriority(),
                    newPriority
            )) {

                existing.setPriority(
                        newPriority
                );

                changed = true;
            }

            /*
             * We intentionally DO NOT copy Scrum
             * columnStatus to QA status.
             *
             * Scrum status:
             * Backlog
             * To do
             * In progress
             * Code review
             * Testing
             * Done
             *
             * QA status:
             * Pending
             * In Testing
             * Passed
             * Failed
             * Blocked
             *
             * They are different concepts.
             */

            if (changed) {

                testCaseRepository.save(
                        existing
                );

                changedCount++;
            }
        }

        return changedCount;
    }

    /*
     * =========================================================
     * GET QA TEST CASE BY SCRUM TASK ID
     * =========================================================
     */
    @Transactional(readOnly = true)
    public QATestCase getByScrumTaskId(
            Long scrumTaskId) {

        return testCaseRepository
                .findByScrumTaskId(
                        scrumTaskId
                )
                .orElse(null);
    }

    /*
     * =========================================================
     * PRIORITY CALCULATION
     * =========================================================
     */
    private String calculatePriority(
            Integer points) {

        if (points != null &&
                points >= 8) {

            return "High";
        }

        if (points != null &&
                points >= 5) {

            return "Medium";
        }

        return "Low";
    }

    /*
     * =========================================================
     * STRING COMPARISON
     * =========================================================
     */
    private boolean equalsString(
            String first,
            String second) {

        if (first == null &&
                second == null) {

            return true;
        }

        if (first == null ||
                second == null) {

            return false;
        }

        return first.equals(second);
    }

    /*
     * =========================================================
     * LONG COMPARISON
     * =========================================================
     */
    private boolean equalsLong(
            Long first,
            Long second) {

        if (first == null &&
                second == null) {

            return true;
        }

        if (first == null ||
                second == null) {

            return false;
        }

        return first.equals(second);
    }

    /*
     * =========================================================
     * NULL-SAFE STRING
     * =========================================================
     */
    private Long resolveProjectId(ScrumTask task) {
        if (task.getSprint() != null && task.getSprint().getProjectId() != null) {
            return task.getSprint().getProjectId();
        }
        return task.getProjectId();
    }

    private String formatProjectName(PMProject project) {
        return project.getProjectCode() != null && !project.getProjectCode().isBlank()
                ? project.getProjectCode() + " - " + project.getProjectName()
                : project.getProjectName();
    }

    private boolean upsertScrumTask(
            ScrumTask task,
            Map<Long, String> projectNames,
            Map<String, String> deptByEmail,
            Map<Long, QATestCase> byScrumTaskId,
            Map<String, QATestCase> byLinkedTask,
            Set<String> usedTestIds
    ) {
        if (task == null || task.getId() == null || task.getTitle() == null || task.getTitle().isBlank()) {
            return false;
        }

        String taskKey = (task.getTaskKey() == null || task.getTaskKey().isBlank())
                ? "T-" + task.getId()
                : task.getTaskKey().trim();

        Long projectId = resolveProjectId(task);
        String projectName = projectId != null ? projectNames.get(projectId) : null;

        String assigneeName = null;
        String assigneeEmail = null;
        String assigneeDept = null;
        Long assigneeUserId = null;
        if (task.getAssignee() != null) {
            assigneeUserId = task.getAssignee().getId();
            assigneeEmail = task.getAssignee().getEmail();
            if (task.getAssignee().getName() != null && !task.getAssignee().getName().isBlank()) {
                assigneeName = task.getAssignee().getName().trim();
            } else if (assigneeEmail != null) {
                assigneeName = assigneeEmail.trim();
            }
            String emailKey = assigneeEmail != null ? assigneeEmail.trim().toLowerCase() : null;
            assigneeDept = (emailKey != null && deptByEmail.containsKey(emailKey))
                    ? deptByEmail.get(emailKey)
                    : resolveDepartment(null, task.getAssignee().getRole());
        }

        QATestCase existing = byScrumTaskId != null
                ? byScrumTaskId.get(task.getId())
                : testCaseRepository.findByScrumTaskId(task.getId()).orElse(null);
        if (existing == null) {
            existing = byLinkedTask != null
                    ? byLinkedTask.get(taskKey)
                    : testCaseRepository.findByLinkedTask(taskKey).orElse(null);
        }

        if (existing == null) {
            String baseId = taskKey + "-QA";
            String generatedTestId = baseId;
            int suffix = 2;
            while (usedTestIds != null ? usedTestIds.contains(generatedTestId) : testCaseRepository.existsByTestId(generatedTestId)) {
                generatedTestId = baseId + "-" + suffix;
                suffix++;
            }
            if (usedTestIds != null) {
                usedTestIds.add(generatedTestId);
            }

            String initialStatus = "Pending";
            if (task.getStatus() == ScrumTask.Status.DONE) {
                initialStatus = "Passed";
            } else if (task.getStatus() == ScrumTask.Status.TESTING) {
                initialStatus = "In Testing";
            }

            QATestCase qaTestCase = new QATestCase();
            qaTestCase.setScrumTaskId(task.getId());
            qaTestCase.setProjectId(projectId);
            qaTestCase.setTestId(generatedTestId);
            qaTestCase.setTitle(task.getTitle().trim());
            qaTestCase.setType("Task");
            qaTestCase.setLinkedTask(taskKey);
            qaTestCase.setPriority(calculatePriority(task.getStoryPoints()));
            qaTestCase.setStatus(initialStatus);
            qaTestCase.setAssignedTo(assigneeName);
            qaTestCase.setAssignedToEmail(assigneeEmail);
            qaTestCase.setAssignedToDept(assigneeDept);
            qaTestCase.setAssignedUserId(assigneeUserId);
            qaTestCase.setProject(projectName);

            QATestCase saved = testCaseRepository.save(qaTestCase);
            if (byScrumTaskId != null) byScrumTaskId.put(task.getId(), saved);
            if (byLinkedTask != null) byLinkedTask.put(taskKey, saved);
            return true;
        }

        boolean changed = false;
        if (task.getStatus() == ScrumTask.Status.TESTING && "Pending".equalsIgnoreCase(existing.getStatus())) {
            existing.setStatus("In Testing");
            changed = true;
        } else if (task.getStatus() == ScrumTask.Status.DONE && "Pending".equalsIgnoreCase(existing.getStatus())) {
            existing.setStatus("Passed");
            changed = true;
        }
        if (!task.getTitle().trim().equals(existing.getTitle())) {
            existing.setTitle(task.getTitle().trim());
            changed = true;
        }
        if (!taskKey.equals(safe(existing.getLinkedTask()))) {
            existing.setLinkedTask(taskKey);
            changed = true;
        }
        if (!equalsLong(existing.getProjectId(), projectId)) {
            existing.setProjectId(projectId);
            changed = true;
        }
        if (!equalsString(existing.getProject(), projectName)) {
            existing.setProject(projectName);
            changed = true;
        }
        if (!equalsString(existing.getAssignedTo(), assigneeName)) {
            existing.setAssignedTo(assigneeName);
            changed = true;
        }
        if (!equalsString(existing.getAssignedToEmail(), assigneeEmail)) {
            existing.setAssignedToEmail(assigneeEmail);
            changed = true;
        }
        if (!equalsString(existing.getAssignedToDept(), assigneeDept)) {
            existing.setAssignedToDept(assigneeDept);
            changed = true;
        }
        if (!equalsLong(existing.getAssignedUserId(), assigneeUserId)) {
            existing.setAssignedUserId(assigneeUserId);
            changed = true;
        }
        String newPriority = calculatePriority(task.getStoryPoints());
        if (!equalsString(existing.getPriority(), newPriority)) {
            existing.setPriority(newPriority);
            changed = true;
        }
        if (existing.getScrumTaskId() == null) {
            existing.setScrumTaskId(task.getId());
            changed = true;
        }
        if (changed) {
            testCaseRepository.save(existing);
        }
        return changed;
    }

    private String safe(
            String value) {

        return value == null
                ? ""
                : value;
    }
}
