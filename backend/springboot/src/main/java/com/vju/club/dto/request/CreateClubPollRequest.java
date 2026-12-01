package com.vju.club.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record CreateClubPollRequest(
        @NotBlank(message = "Tiêu đề biểu quyết không được để trống")
        @Size(max = 200, message = "Tiêu đề biểu quyết tối đa 200 ký tự")
        String title,

        @Size(max = 1000, message = "Mô tả tối đa 1000 ký tự")
        String description,

        UUID departmentId,

        Boolean allowMultiple,

        Boolean anonymous,

        OffsetDateTime closesAt,

        @NotNull(message = "Danh sách lựa chọn không được để trống")
        @Size(min = 2, max = 10, message = "Biểu quyết cần từ 2 đến 10 lựa chọn")
        List<@NotBlank(message = "Nội dung lựa chọn không được để trống") @Size(max = 200, message = "Lựa chọn tối đa 200 ký tự") String> options
) {}
