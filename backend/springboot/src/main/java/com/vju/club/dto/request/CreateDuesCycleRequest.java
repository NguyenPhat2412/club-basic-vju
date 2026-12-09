package com.vju.club.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CreateDuesCycleRequest(
        @NotBlank @Size(max = 180) String title,
        @NotNull @Min(1000) @Max(50_000_000) Long amount,
        LocalDate dueDate,
        @Size(max = 500) String note
) {
}
