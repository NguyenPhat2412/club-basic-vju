package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.PreviewEmailTemplateRequest;
import com.vju.club.dto.request.SendTestTemplateEmailRequest;
import com.vju.club.dto.request.UpdateEmailTemplateRequest;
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
public class SystemMailController {
    private final MailManagementService mailManagementService;

    @GetMapping(ApiPaths.SYSTEM_MAIL_TEMPLATES)
    public List<EmailTemplateResponse> listTemplates(Actor actor) {
        return mailManagementService.listSystemTemplates(actor);
    }

    @PutMapping(ApiPaths.SYSTEM_MAIL_TEMPLATE_BY_KEY)
    public EmailTemplateResponse updateTemplate(
            Actor actor,
            @PathVariable @Size(max = 64) String templateKey,
            @Valid @RequestBody UpdateEmailTemplateRequest request) {
        return mailManagementService.updateSystemTemplate(actor, templateKey, request);
    }

    @DeleteMapping(ApiPaths.SYSTEM_MAIL_TEMPLATE_BY_KEY)
    public ResponseEntity<Void> resetTemplate(Actor actor, @PathVariable @Size(max = 64) String templateKey) {
        mailManagementService.resetSystemTemplate(actor, templateKey);
        return ResponseEntity.noContent().build();
    }

    @PutMapping(ApiPaths.SYSTEM_MAIL_TEMPLATE_PREVIEW)
    public EmailTemplatePreviewResponse previewTemplate(
            Actor actor,
            @PathVariable @Size(max = 64) String templateKey,
            @Valid @RequestBody(required = false) PreviewEmailTemplateRequest request) {
        return mailManagementService.previewSystemTemplate(actor, templateKey, request);
    }

    @PutMapping(ApiPaths.SYSTEM_MAIL_TEMPLATE_TEST)
    public EmailDeliveryLogResponse testTemplate(
            Actor actor,
            @PathVariable @Size(max = 64) String templateKey,
            @Valid @RequestBody SendTestTemplateEmailRequest request) {
        return mailManagementService.testSystemTemplate(actor, templateKey, request);
    }

    @GetMapping(ApiPaths.SYSTEM_MAIL_LOGS)
    public PageResponse<EmailDeliveryLogResponse> listLogs(
            Actor actor,
            @RequestParam(required = false) UUID clubId,
            @RequestParam(required = false) @Size(max = 32) String status,
            @RequestParam(required = false) @Size(max = 64) String templateKey,
            @RequestParam(defaultValue = "0") int offset,
            @RequestParam(defaultValue = "20") int limit) {
        return mailManagementService.listSystemLogs(actor, clubId, status, templateKey, offset, limit);
    }

    @PutMapping(ApiPaths.SYSTEM_MAIL_LOG_RETRY)
    public EmailDeliveryLogResponse retryLog(Actor actor, @PathVariable UUID logId) {
        return mailManagementService.retrySystemLog(actor, logId);
    }
}
