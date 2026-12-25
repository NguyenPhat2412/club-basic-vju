package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.CastPollVoteRequest;
import com.vju.club.dto.request.CreateClubPollRequest;
import com.vju.club.dto.request.UpdateClubPollStatusRequest;
import com.vju.club.dto.response.ClubPollResponse;
import com.vju.club.enums.ClubPollStatus;
import com.vju.club.security.Actor;
import com.vju.club.service.ClubPollService;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
@Tag(name = "Club Polls", description = "Biểu quyết và lấy ý kiến nội bộ câu lạc bộ")
public class ClubPollController {
    private final ClubPollService pollService;

    @GetMapping(ApiPaths.CLUB_POLLS)
    @Operation(summary = "Danh sách biểu quyết nội bộ của câu lạc bộ")
    public List<ClubPollResponse> list(
            Actor actor,
            @PathVariable UUID clubId,
            @RequestParam(required = false) ClubPollStatus status,
            @RequestParam(required = false) UUID departmentId
    ) {
        return pollService.list(actor, clubId, status, departmentId);
    }

    @PostMapping(ApiPaths.CLUB_POLLS)
    @Operation(summary = "Tạo biểu quyết nội bộ mới")
    public ResponseEntity<ClubPollResponse> create(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody CreateClubPollRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pollService.create(actor, clubId, request));
    }

    @PostMapping(ApiPaths.CLUB_POLL_VOTE)
    @Operation(summary = "Gửi hoặc cập nhật bình chọn cho biểu quyết")
    public ClubPollResponse vote(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID pollId,
            @Valid @RequestBody CastPollVoteRequest request
    ) {
        return pollService.vote(actor, clubId, pollId, request);
    }

    @PatchMapping(ApiPaths.CLUB_POLL_STATUS)
    @Operation(summary = "Đóng hoặc mở lại biểu quyết")
    public ClubPollResponse updateStatus(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID pollId,
            @Valid @RequestBody UpdateClubPollStatusRequest request
    ) {
        return pollService.updateStatus(actor, clubId, pollId, request);
    }

    @DeleteMapping(ApiPaths.CLUB_POLL_BY_ID)
    @Operation(summary = "Xoá biểu quyết nội bộ")
    public ResponseEntity<Void> delete(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID pollId
    ) {
        pollService.delete(actor, clubId, pollId);
        return ResponseEntity.noContent().build();
    }
}
