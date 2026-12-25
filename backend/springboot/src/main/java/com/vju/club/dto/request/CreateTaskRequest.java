package com.vju.club.dto.request;

import com.vju.club.enums.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CreateTaskRequest(
        UUID departmentId,
        UUID eventId,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        TaskPriority priority,
        @NotNull OffsetDateTime deadline,
        @NotNull UUID assigneeId,
        UUID parentTaskId,
        UUID assignedClubId
) {
    public CreateTaskRequest(
            UUID departmentId,
            UUID eventId,
            String title,
            String description,
            TaskPriority priority,
            OffsetDateTime deadline,
            UUID assigneeId) {
        this(departmentId, eventId, title, description, priority, deadline, assigneeId, null, null);
    }

    public CreateTaskRequest(
            UUID departmentId,
            UUID eventId,
            String title,
            String description,
            TaskPriority priority,
            OffsetDateTime deadline,
            UUID assigneeId,
            UUID parentTaskId) {
        this(departmentId, eventId, title, description, priority, deadline, assigneeId, parentTaskId, null);
    }
}
