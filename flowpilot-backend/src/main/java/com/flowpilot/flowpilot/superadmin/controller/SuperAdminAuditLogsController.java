package com.flowpilot.flowpilot.superadmin.controller;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.flowpilot.flowpilot.superadmin.dto.SuperAdminAuditLogDto;
import com.flowpilot.flowpilot.superadmin.service.SuperAdminAuditLogsService;

@RestController
@RequestMapping("/api/superadmin/audit-logs")
public class SuperAdminAuditLogsController {

    private final SuperAdminAuditLogsService auditLogsService;

    public SuperAdminAuditLogsController(
            SuperAdminAuditLogsService auditLogsService
    ) {
        this.auditLogsService = auditLogsService;
    }

    @GetMapping
    public ResponseEntity<List<SuperAdminAuditLogDto>> getAuditLogs(
            @RequestParam(defaultValue = "All") String filter,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(
                auditLogsService.getAuditLogs(filter, search)
        );
    }

    @GetMapping("/paged")
    public ResponseEntity<Page<SuperAdminAuditLogDto>> getAuditLogsPaged(
            @RequestParam(defaultValue = "All") String filter,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        List<SuperAdminAuditLogDto> all = auditLogsService.getAuditLogs(filter, search);
        int start = (int) Math.min(pageable.getOffset(), all.size());
        int end = Math.min(start + pageable.getPageSize(), all.size());
        return ResponseEntity.ok(new PageImpl<>(all.subList(start, end), pageable, all.size()));
    }

    @GetMapping(value = "/stream", produces = "text/event-stream")
    public SseEmitter streamAuditLogs() {
        return auditLogsService.subscribe();
    }
}
