package com.vju.club.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record CastPollVoteRequest(
        @NotEmpty(message = "Vui lòng chọn ít nhất một phương án")
        @Size(min = 1, max = 10, message = "Chỉ được chọn tối đa 10 phương án")
        List<@NotNull UUID> optionIds
) {}
