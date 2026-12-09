package com.vju.club.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class EventApprovalDtos {
    private EventApprovalDtos() {}

    public record SubmitApprovalRequest(
            @Size(max = 1000) String note
    ) {}

    public record ApproveEventRequest(
            @Size(max = 1000) String note
    ) {}

    public record RequestRevisionRequest(
            @NotBlank(message = "Vui lòng nhập lý do hoặc nội dung cần chỉnh sửa")
            @Size(max = 1000) String note
    ) {}
}
