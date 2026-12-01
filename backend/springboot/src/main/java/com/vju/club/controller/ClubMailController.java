package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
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
import com.vju.club.service.MailManagementService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@Validated
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
public class ClubMailController {
    private final MailManagementService mailManagementService;

    @GetMapping(ApiPaths.CLUB_MAIL_CONFIG)
    public ClubMailConfigResponse getConfig(Actor actor, @PathVariable UUID clubId) {
        return mailManagementService.getClubMailConfig(actor, clubId);
    }

    @PutMapping(ApiPaths.CLUB_MAIL_CONFIG)
    public ClubMailConfigResponse updateConfig(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody UpdateClubMailConfigRequest request) {
        return mailManagementService.updateClubMailConfig(actor, clubId, request);
    }

    @PutMapping(ApiPaths.CLUB_MAIL_SMTP_TEST)
    public ResponseEntity<Void> testSmtp(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody TestSmtpEmailRequest request) {
        mailManagementService.testClubSmtp(actor, clubId, request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiPaths.CLUB_MAIL_TEMPLATES)
    public List<EmailTemplateResponse> listTemplates(Actor actor, @PathVariable UUID clubId) {
        return mailManagementService.listClubTemplates(actor, clubId);
    }

    @PutMapping(ApiPaths.CLUB_MAIL_TEMPLATE_BY_KEY)
    public EmailTemplateResponse updateTemplate(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable @Size(max = 64) String templateKey,
            @Valid @RequestBody UpdateEmailTemplateRequest request) {
        return mailManagementService.updateClubTemplate(actor, clubId, templateKey, request);
    }

    @DeleteMapping(ApiPaths.CLUB_MAIL_TEMPLATE_BY_KEY)
    public ResponseEntity<Void> resetTemplate(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable @Size(max = 64) String templateKey) {
        mailManagementService.resetClubTemplate(actor, clubId, templateKey);
        return ResponseEntity.noContent().build();
    }

    @PutMapping(ApiPaths.CLUB_MAIL_TEMPLATE_PREVIEW)
    public EmailTemplatePreviewResponse previewTemplate(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable @Size(max = 64) String templateKey,
            @Valid @RequestBody(required = false) PreviewEmailTemplateRequest request) {
        return mailManagementService.previewClubTemplate(actor, clubId, templateKey, request);
    }

    @PutMapping(ApiPaths.CLUB_MAIL_TEMPLATE_TEST)
    public EmailDeliveryLogResponse testTemplate(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable @Size(max = 64) String templateKey,
            @Valid @RequestBody SendTestTemplateEmailRequest request) {
        return mailManagementService.testClubTemplate(actor, clubId, templateKey, request);
    }

    @GetMapping(ApiPaths.CLUB_MAIL_LOGS)
    public PageResponse<EmailDeliveryLogResponse> listLogs(
            Actor actor,
            @PathVariable UUID clubId,
            @RequestParam(required = false) @Size(max = 32) String status,
            @RequestParam(required = false) @Size(max = 64) String templateKey,
            @RequestParam(defaultValue = "0") int offset,
            @RequestParam(defaultValue = "20") int limit) {
        return mailManagementService.listClubLogs(actor, clubId, status, templateKey, offset, limit);
    }

    @PutMapping(ApiPaths.CLUB_MAIL_LOG_RETRY)
    public EmailDeliveryLogResponse retryLog(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID logId) {
        return mailManagementService.retryClubLog(actor, clubId, logId);
    }
}
