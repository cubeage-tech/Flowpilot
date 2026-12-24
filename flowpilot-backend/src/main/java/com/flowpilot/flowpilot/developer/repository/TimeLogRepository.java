package com.flowpilot.flowpilot.developer.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.flowpilot.flowpilot.developer.model.DeveloperTimeLog;

public interface TimeLogRepository
        extends JpaRepository<DeveloperTimeLog, Long> {

    // Get all time logs, newest first
    List<DeveloperTimeLog> findAllByOrderByLogDateDescCreatedAtDesc();

    List<DeveloperTimeLog> findByUserIdOrderByLogDateDescCreatedAtDesc(Long userId);


    // Calculate total hours between two dates
    @Query("""
        SELECT COALESCE(SUM(t.hours), 0)
        FROM DeveloperTimeLog t
        WHERE t.logDate >= :startDate
          AND t.logDate < :endDate
    """)
    BigDecimal getTotalHoursForWeek(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
        SELECT COALESCE(SUM(t.hours), 0)
        FROM DeveloperTimeLog t
        WHERE t.userId = :userId
          AND t.logDate >= :startDate
          AND t.logDate < :endDate
    """)
    BigDecimal getTotalHoursForWeekByUser(
            @Param("userId") Long userId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
