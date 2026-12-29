package com.flowpilot.flowpilot.scrummaster.controller;

import com.flowpilot.flowpilot.scrummaster.dto.ScrumRequirementDocDto;
import com.flowpilot.flowpilot.scrummaster.service.ScrumFileStore;
import com.flowpilot.flowpilot.scrummaster.service.ScrumRequirementDocService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/scrummaster/requirements")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = "*")
public class ScrumRequirementDocController {

    private final ScrumRequirementDocService docService;
    private final ScrumFileStore fileStore;

    @GetMapping
    public ResponseEntity<List<ScrumRequirementDocDto>> getDocuments(
            @RequestParam(required = false) Long projectId
    ) {
        return ResponseEntity.ok(docService.getDocuments(projectId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ScrumRequirementDocDto> getDocumentById(@PathVariable Long id) {
        return ResponseEntity.ok(docService.getDocumentById(id));
    }

    @PostMapping
    public ResponseEntity<ScrumRequirementDocDto> createDocument(
            @RequestBody ScrumRequirementDocDto dto
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(docService.createDocument(dto));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ScrumRequirementDocDto> updateDocument(
            @PathVariable Long id,
            @RequestBody ScrumRequirementDocDto dto
    ) {
        return ResponseEntity.ok(docService.updateDocument(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDocument(@PathVariable Long id) {
        docService.deleteDocument(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/upload")
    public ResponseEntity<Map<String, String>> uploadDocumentFile(
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "File is required"));
        }
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document";
        String storedKey = fileStore.store(file.getInputStream(), originalName);
        Map<String, String> body = new LinkedHashMap<>();
        body.put("fileName", originalName);
        body.put("fileUrl", "/api/scrummaster/requirements/files/" + storedKey);
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @GetMapping("/files/{key}")
    @SuppressWarnings("null")
    public ResponseEntity<Resource> downloadDocumentFile(@PathVariable String key) {
        Resource resource = fileStore.load(key);
        ContentDisposition disposition = ContentDisposition
                .attachment()
                .filename(key, StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }
}
