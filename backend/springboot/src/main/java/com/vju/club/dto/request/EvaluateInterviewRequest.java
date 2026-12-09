package com.vju.club.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record EvaluateInterviewRequest(
        @NotNull @Min(1) @Max(5) Integer scoreMotivation,
        @NotNull @Min(1) @Max(5) Integer scoreSkills,
        @NotNull @Min(1) @Max(5) Integer scoreFit,
        @Size(max = 1000) String evaluationNote
) { }
