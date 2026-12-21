package com.vju.club.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class SupportTicketDtos {
    private SupportTicketDtos() {
    }

    public record CreateSupportTicketRequest(
            @NotBlank @Size(min = 5, max = 160) String title,
            @NotBlank @Size(min = 10, max = 3000) String description,
            @Size(max = 32) String category,
            @Size(max = 16) String severity,
            @Size(max = 300) String pagePath,
            @Size(max = 500) String screenshotStorageKey,
            @Size(max = 255) String screenshotFileName,
            @Size(max = 100) String screenshotContentType
    ) {
        public CreateSupportTicketRequest(
                String title,
                String description,
                String category,
                String severity,
                String pagePath) {
            this(title, description, category, severity, pagePath, null, null, null);
        }
    }

    public record SupportTicketScreenshotResponse(
            String screenshotStorageKey,
            String fileName,
            String contentType,
            long sizeBytes
    ) {
    }

    public record UpdateSupportTicketRequest(
            @Size(max = 24) String status,
            @Size(max = 16) String severity,
            @Size(max = 2000) String adminNote
    ) {
    }

    public record SupportTicketResponse(
            UUID id,
            String ticketCode,
            UUID reporterId,
            String reporterName,
            String reporterEmail,
            String reporterStudentCode,
            String category,
            String severity,
            String status,
            String title,
            String description,
            String pagePath,
            boolean hasScreenshot,
            String screenshotFileName,
            String screenshotUrl,
            String adminNote,
            UUID resolvedById,
            String resolvedByName,
            OffsetDateTime resolvedAt,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {
    }

    public record SupportTicketSummary(
            long total,
            long openCount,
            long inProgressCount,
            long resolvedCount,
            long closedCount,
            long activeCriticalCount
    ) {
    }

    public record AdminSupportTicketsPageResponse(
            List<SupportTicketResponse> items,
            long total,
            int offset,
            int limit,
            SupportTicketSummary summary
    ) {
    }
}
