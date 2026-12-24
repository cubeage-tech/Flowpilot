package com.flowpilot.flowpilot.common.controller;

import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    private final DataSource dataSource;

    public HealthController() {
        this.dataSource = null;
    }

    @Autowired
    public HealthController(@Autowired(required = false) DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping({"/api/health", "/actuator/health"})
    public ResponseEntity<Map<String, String>> health() {
        Map<String, String> body = new LinkedHashMap<>();
        if (dataSource == null) {
            body.put("status", "UP");
            return ResponseEntity.ok(body);
        }
        try (Connection conn = dataSource.getConnection()) {
            if (conn.isValid(2)) {
                body.put("status", "UP");
                body.put("database", "UP");
                return ResponseEntity.ok(body);
            }
        } catch (Exception ignored) {
            // Fall through to DOWN response
        }
        body.put("status", "DOWN");
        body.put("database", "DOWN");
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(body);
    }
}
