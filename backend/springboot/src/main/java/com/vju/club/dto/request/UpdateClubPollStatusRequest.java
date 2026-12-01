package com.vju.club.dto.request;

import com.vju.club.enums.ClubPollStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateClubPollStatusRequest(
        @NotNull(message = "Trạng thái biểu quyết không được để trống")
        ClubPollStatus status
) {}
