package com.vju.club.service;

import com.vju.club.dto.request.PreviewEmailTemplateRequest;
import com.vju.club.dto.request.SendTestTemplateEmailRequest;
import com.vju.club.dto.request.TestSmtpEmailRequest;
import com.vju.club.dto.request.UpdateClubMailConfigRequest;
import com.vju.club.dto.request.UpdateEmailTemplateRequest;
import com.vju.club.dto.response.ClubMailConfigResponse;
import com.vju.club.dto.response.EmailDeliveryLogResponse;
import com.vju.club.dto.response.EmailTemplatePreviewResponse;
import com.vju.club.dto.response.EmailTemplateResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.security.Actor;

import java.util.List;
import java.util.UUID;

public interface MailManagementService {
    // System Admin scope
    List<EmailTemplateResponse> listSystemTemplates(Actor actor);

    EmailTemplateResponse updateSystemTemplate(Actor actor, String templateKey, UpdateEmailTemplateRequest request);

    void resetSystemTemplate(Actor actor, String templateKey);

    EmailTemplatePreviewResponse previewSystemTemplate(Actor actor, String templateKey, PreviewEmailTemplateRequest request);

    EmailDeliveryLogResponse testSystemTemplate(Actor actor, String templateKey, SendTestTemplateEmailRequest request);

    PageResponse<EmailDeliveryLogResponse> listSystemLogs(Actor actor, UUID clubId, String status, String templateKey, int offset, int limit);

    EmailDeliveryLogResponse retrySystemLog(Actor actor, UUID logId);

    // Club scope
    ClubMailConfigResponse getClubMailConfig(Actor actor, UUID clubId);

    ClubMailConfigResponse updateClubMailConfig(Actor actor, UUID clubId, UpdateClubMailConfigRequest request);

    void testClubSmtp(Actor actor, UUID clubId, TestSmtpEmailRequest request);

    List<EmailTemplateResponse> listClubTemplates(Actor actor, UUID clubId);

    EmailTemplateResponse updateClubTemplate(Actor actor, UUID clubId, String templateKey, UpdateEmailTemplateRequest request);

    void resetClubTemplate(Actor actor, UUID clubId, String templateKey);

    EmailTemplatePreviewResponse previewClubTemplate(Actor actor, UUID clubId, String templateKey, PreviewEmailTemplateRequest request);

    EmailDeliveryLogResponse testClubTemplate(Actor actor, UUID clubId, String templateKey, SendTestTemplateEmailRequest request);

    PageResponse<EmailDeliveryLogResponse> listClubLogs(Actor actor, UUID clubId, String status, String templateKey, int offset, int limit);

    EmailDeliveryLogResponse retryClubLog(Actor actor, UUID clubId, UUID logId);
}
