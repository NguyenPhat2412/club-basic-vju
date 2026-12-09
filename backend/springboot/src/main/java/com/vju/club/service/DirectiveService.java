package com.vju.club.service;

import com.vju.club.dto.DirectiveDtos.CancelDirectiveRequest;
import com.vju.club.dto.DirectiveDtos.CreateDirectiveRequest;
import com.vju.club.dto.DirectiveDtos.DirectiveResponse;
import com.vju.club.dto.DirectiveDtos.DirectiveSummaryReportResponse;
import com.vju.club.dto.DirectiveDtos.EvaluateDirectiveRequest;
import com.vju.club.dto.DirectiveDtos.RespondDirectiveRequest;
import com.vju.club.dto.DirectiveDtos.SubmitDirectiveReportRequest;
import com.vju.club.dto.DirectiveDtos.UpdateDirectiveRequest;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.enums.DirectiveStatus;
import com.vju.club.enums.EventSourceType;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface DirectiveService {
    DirectiveResponse create(Actor actor, CreateDirectiveRequest request);

    PageResponse<DirectiveResponse> list(
            Actor actor,
            EventSourceType sourceType,
            DirectiveStatus status,
            String academicTerm,
            UUID clubId,
            UUID ownerDepartmentId,
            int offset,
            int limit
    );

    DirectiveResponse get(Actor actor, UUID directiveId);

    DirectiveResponse update(Actor actor, UUID directiveId, UpdateDirectiveRequest request);

    DirectiveResponse issue(Actor actor, UUID directiveId);

    DirectiveResponse cancel(Actor actor, UUID directiveId, CancelDirectiveRequest request);

    DirectiveResponse remind(Actor actor, UUID directiveId);

    DirectiveResponse respondAssignment(Actor actor, UUID directiveId, UUID clubId, RespondDirectiveRequest request);

    DirectiveResponse submitReport(Actor actor, UUID directiveId, UUID clubId, SubmitDirectiveReportRequest request);

    DirectiveResponse evaluateAssignment(Actor actor, UUID directiveId, UUID clubId, EvaluateDirectiveRequest request);

    DirectiveSummaryReportResponse getSummaryReport(Actor actor, EventSourceType sourceType, String academicTerm);

    void handleLinkedEventCancelledOrDeleted(UUID eventId);
}
