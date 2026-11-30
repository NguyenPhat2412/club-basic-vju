package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.ClubActivityTypePatchRequest;
import com.vju.club.dto.request.ClubActivityTypeRequest;
import com.vju.club.dto.response.ClubActivityTypeResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.security.Actor;
import com.vju.club.service.ClubActivityTypeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
@Tag(name = "Club Activity Types", description = "Danh mục loại hoạt động theo từng câu lạc bộ")
public class ClubActivityTypeController {
    private final ClubActivityTypeService activityTypeService;

    @GetMapping(ApiPaths.CLUB_ACTIVITY_TYPES)
    @Operation(summary = "Danh sách loại hoạt động của câu lạc bộ")
    public PageResponse<ClubActivityTypeResponse> list(
            Actor actor,
            @PathVariable UUID clubId,
            @RequestParam(defaultValue = "false") boolean activeOnly) {
        return activityTypeService.list(actor, clubId, activeOnly);
    }

    @PostMapping(ApiPaths.CLUB_ACTIVITY_TYPES)
    @Operation(summary = "Tạo loại hoạt động mới cho câu lạc bộ")
    public ResponseEntity<ClubActivityTypeResponse> create(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody ClubActivityTypeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(activityTypeService.create(actor, clubId, request));
    }

    @PatchMapping(ApiPaths.CLUB_ACTIVITY_TYPE_BY_ID)
    @Operation(summary = "Cập nhật thông tin hoặc trạng thái loại hoạt động")
    public ClubActivityTypeResponse update(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID activityTypeId,
            @Valid @RequestBody ClubActivityTypePatchRequest request) {
        return activityTypeService.update(actor, clubId, activityTypeId, request);
    }

    @DeleteMapping(ApiPaths.CLUB_ACTIVITY_TYPE_BY_ID)
    @Operation(summary = "Xoá loại hoạt động chưa gắn sự kiện")
    public ResponseEntity<Void> delete(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID activityTypeId) {
        activityTypeService.delete(actor, clubId, activityTypeId);
        return ResponseEntity.noContent().build();
    }
}
