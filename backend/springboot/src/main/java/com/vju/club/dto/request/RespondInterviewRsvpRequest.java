package com.vju.club.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RespondInterviewRsvpRequest(
        @NotBlank String rsvpStatus,
        @Size(max = 500) String note
) { }
