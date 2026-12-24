package com.flowpilot.flowpilot.scrummaster.service;

import com.flowpilot.flowpilot.scrummaster.dto.ScrumRequirementDocDto;
import com.flowpilot.flowpilot.scrummaster.exception.ScrumValidationException;
import com.flowpilot.flowpilot.scrummaster.model.ScrumTask;
import com.flowpilot.flowpilot.scrummaster.repository.ScrumTaskRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@Transactional
class ScrumUploadSecurityTest {

    @Autowired
    private ScrumRequirementDocService docService;

    @Autowired
    private ScrumAttachmentService attachmentService;

    @Autowired
    private ScrumTaskRepository taskRepository;

    @Test
    void requirementDocRejectsJavascriptUriAndAllowsHttps() {
        ScrumRequirementDocDto unsafe = ScrumRequirementDocDto.builder()
                .title("Unsafe")
                .fileUrl("javascript:alert(1)")
                .build();

        assertThrows(ScrumValidationException.class, () -> docService.createDocument(unsafe));

        ScrumRequirementDocDto safe = ScrumRequirementDocDto.builder()
                .title("Safe Spec")
                .fileUrl("https://example.com/spec.pdf")
                .build();

        assertEquals("https://example.com/spec.pdf", docService.createDocument(safe).getFileUrl());
    }

    @Test
    void attachmentRejectsBlockedExtensionsAndFakePdfMagicBytes() {
        ScrumTask task = new ScrumTask();
        task.setTaskKey("T-999");
        task.setTitle("Upload Test Task");
        task.setPriority(ScrumTask.Priority.MEDIUM);
        task.setStoryPoints(1);
        task.moveTo(ScrumTask.Status.TODO);
        ScrumTask savedTask = taskRepository.save(task);

        MockMultipartFile exeFile = new MockMultipartFile(
                "file", "payload.exe", "application/octet-stream", new byte[]{0x4D, 0x5A, 0x00}
        );
        assertThrows(ScrumValidationException.class, () ->
                attachmentService.upload(savedTask.getId(), exeFile, null));

        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "fake.pdf", "application/pdf", "<html>not a pdf</html>".getBytes()
        );
        assertThrows(ScrumValidationException.class, () ->
                attachmentService.upload(savedTask.getId(), fakePdf, null));
    }
}
