package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.CoHostAndCampaignDtos.CampaignRollupResponse;
import com.vju.club.dto.CoHostAndCampaignDtos.EventCoHostDetailResponse;
import com.vju.club.dto.CoHostAndCampaignDtos.InviteCoHostsRequest;
import com.vju.club.dto.CoHostAndCampaignDtos.RespondCoHostRequest;
import com.vju.club.security.Actor;
import com.vju.club.service.CampaignRollupService;
import com.vju.club.service.EventCoHostService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
@Validated
@Tag(name = "Inter-Club Collaboration & Campaigns", description = "Đồng tổ chức liên CLB (Collab) và Tổng hợp Chiến dịch / Gây quỹ")
public class EventCoHostController {

    private final EventCoHostService eventCoHostService;
    private final CampaignRollupService campaignRollupService;

    @GetMapping(ApiPaths.EVENT_COHOSTS)
    @Operation(summary = "Danh sách đơn vị đồng tổ chức và trạng thái phản hồi của một sự kiện")
    public List<EventCoHostDetailResponse> listForEvent(Actor actor, @PathVariable UUID eventId) {
        return eventCoHostService.listForEvent(actor, eventId);
    }

    @GetMapping(ApiPaths.CLUB_COHOST_INVITATIONS)
    @Operation(summary = "Danh sách lời mời & hoạt động đồng tổ chức của một CLB")
    public List<EventCoHostDetailResponse> listForClub(Actor actor, @PathVariable UUID clubId) {
        return eventCoHostService.listForClub(actor, clubId);
    }

    @PostMapping(ApiPaths.CLUB_EVENT_COHOSTS)
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    @Operation(summary = "CLB chủ trì mời 1 hoặc nhiều CLB khác đồng tổ chức sự kiện")
    public List<EventCoHostDetailResponse> inviteCoHosts(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID eventId,
            @Valid @RequestBody InviteCoHostsRequest request
    ) {
        return eventCoHostService.inviteCoHosts(actor, clubId, eventId, request);
    }

    @PostMapping(ApiPaths.EVENT_COHOST_RESPOND)
    @Operation(summary = "CLB được mời chấp nhận, từ chối (có lý do) hoặc rút khỏi vai trò đồng tổ chức")
    public EventCoHostDetailResponse respond(
            Actor actor,
            @PathVariable UUID eventId,
            @PathVariable UUID coHostClubId,
            @Valid @RequestBody RespondCoHostRequest request
    ) {
        return eventCoHostService.respond(actor, eventId, coHostClubId, request);
    }

    @GetMapping(ApiPaths.EVENT_CAMPAIGN_SUMMARY)
    @Operation(summary = "Bảng tổng hợp chiến dịch cha: tiến độ CLB con, SV duy nhất và tổng tiền gây quỹ đã duyệt")
    public CampaignRollupResponse getCampaignSummary(Actor actor, @PathVariable UUID parentEventId) {
        return campaignRollupService.getCampaignSummary(actor, parentEventId);
    }
}
