package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.UnionMemberDtos.ImportUnionMembersRequest;
import com.vju.club.dto.UnionMemberDtos.ImportUnionMembersResponse;
import com.vju.club.dto.UnionMemberDtos.UnionMemberListResponse;
import com.vju.club.dto.UnionMemberDtos.UnionMemberResponse;
import com.vju.club.enums.UnionBookStatus;
import com.vju.club.security.Actor;
import com.vju.club.service.impl.UnionMemberServiceImpl;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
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
@Validated
@Tag(name = "Union Members", description = "Sổ Đoàn viên theo khóa, chi đoàn và tình trạng nộp sổ")
public class UnionMemberController {
    private final UnionMemberServiceImpl unionMemberService;

    @GetMapping(ApiPaths.UNION_MEMBERS)
    @Operation(summary = "Danh sách Sổ Đoàn viên")
    public UnionMemberListResponse list(
            Actor actor,
            @RequestParam(required = false) @Size(max = 200) String search,
            @RequestParam(required = false) @Size(max = 30) String cohort,
            @RequestParam(required = false) @Size(max = 120) String branch,
            @RequestParam(required = false) UnionBookStatus bookStatus,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit
    ) {
        return unionMemberService.list(actor, search, cohort, branch, bookStatus, offset, limit);
    }

    @PostMapping(ApiPaths.UNION_MEMBERS_IMPORT)
    @Operation(summary = "Thêm hoặc cập nhật đoàn viên theo MSSV")
    public ImportUnionMembersResponse importMembers(Actor actor, @Valid @RequestBody ImportUnionMembersRequest request) {
        return unionMemberService.importMembers(actor, request);
    }

    @DeleteMapping(ApiPaths.UNION_MEMBER_BY_ID)
    @Operation(summary = "Xoá đoàn viên khỏi sổ")
    public ResponseEntity<Void> delete(Actor actor, @PathVariable UUID unionMemberId) {
        unionMemberService.delete(actor, unionMemberId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiPaths.MY_UNION_MEMBER)
    @Operation(summary = "Sổ Đoàn viên của tôi (204 nếu chưa có trong sổ)")
    public ResponseEntity<UnionMemberResponse> mine(Actor actor) {
        return unionMemberService.mine(actor).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }
}
