package com.vju.club.service.impl;

import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.SettingConstants;
import com.vju.club.dto.request.PreviewEmailTemplateRequest;
import com.vju.club.dto.request.SendTestTemplateEmailRequest;
import com.vju.club.dto.request.TestSmtpEmailRequest;
import com.vju.club.dto.request.UpdateClubMailConfigRequest;
import com.vju.club.dto.request.UpdateEmailTemplateRequest;
import com.vju.club.dto.response.ClubMailConfigResponse;
import com.vju.club.dto.response.EmailDeliveryLogResponse;
import com.vju.club.dto.response.EmailTemplatePreviewResponse;
import com.vju.club.dto.response.EmailTemplateResponse;
import com.vju.club.dto.response.EmailTemplateVariableResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubMailConfig;
import com.vju.club.entity.EmailDeliveryLog;
import com.vju.club.entity.EmailTemplate;
import com.vju.club.enums.AuditAction;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubMailConfigRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EmailDeliveryLogRepository;
import com.vju.club.repository.EmailTemplateRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.MailManagementService;
import com.vju.club.service.mail.MailDispatchCommand;
import com.vju.club.service.mail.MailDispatchService;
import com.vju.club.service.mail.MailTemplateCatalog;
import com.vju.club.service.mail.MailTemplateRenderer;
import com.vju.club.service.mail.MailTransportResolver;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MailManagementServiceImpl implements MailManagementService {
    private static final String PERM_CLUB_EMAIL_VIEW = "club.email.view";
    private static final String PERM_CLUB_EMAIL_MANAGE = "club.email.manage";

    private final ClubRepository clubRepository;
    private final ClubMailConfigRepository clubMailConfigRepository;
    private final EmailTemplateRepository emailTemplateRepository;
    private final EmailDeliveryLogRepository deliveryLogRepository;
    private final MailDispatchService mailDispatchService;
    private final MailTransportResolver transportResolver;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;

    // ==================== SYSTEM ADMIN SCOPE ====================

    @Override
    @RequirePermission(SettingConstants.PERMISSION_VIEW)
    @Transactional(readOnly = true)
    public List<EmailTemplateResponse> listSystemTemplates(Actor actor) {
        Map<String, EmailTemplate> stored = emailTemplateRepository.findByClubIdIsNull().stream()
                .collect(Collectors.toMap(EmailTemplate::getTemplateKey, t -> t, (a, b) -> a));
        return MailTemplateCatalog.all().stream()
                .map(def -> toTemplateResponse(def, stored.get(def.key()), null, stored.containsKey(def.key())))
                .toList();
    }

    @Override
    @RequirePermission(SettingConstants.PERMISSION_UPDATE)
    @Transactional
    public EmailTemplateResponse updateSystemTemplate(Actor actor, String templateKey, UpdateEmailTemplateRequest request) {
        MailTemplateCatalog.TemplateDefinition def = requireDefinition(templateKey);
        EmailTemplate entity = emailTemplateRepository.findByTemplateKeyAndClubIdIsNull(def.key())
                .orElseGet(() -> {
                    EmailTemplate created = new EmailTemplate();
                    created.setScope(def.scope());
                    created.setClubId(null);
                    created.setTemplateKey(def.key());
                    return created;
                });
        applyTemplateUpdate(entity, request);
        EmailTemplate saved = emailTemplateRepository.save(entity);
        auditService.record(actor.id(), AuditAction.MAIL_TEMPLATE_UPDATED, saved.getId(), null, null,
                Map.of("templateKey", def.key(), "scope", "SYSTEM", "enabled", saved.isEnabled()));
        return toTemplateResponse(def, saved, null, true);
    }

    @Override
    @RequirePermission(SettingConstants.PERMISSION_UPDATE)
    @Transactional
    public void resetSystemTemplate(Actor actor, String templateKey) {
        MailTemplateCatalog.TemplateDefinition def = requireDefinition(templateKey);
        emailTemplateRepository.findByTemplateKeyAndClubIdIsNull(def.key()).ifPresent(existing -> {
            emailTemplateRepository.delete(existing);
            auditService.record(actor.id(), AuditAction.MAIL_TEMPLATE_UPDATED, existing.getId(), null, null,
                    Map.of("templateKey", def.key(), "scope", "SYSTEM", "action", "RESET"));
        });
    }

    @Override
    @RequirePermission(SettingConstants.PERMISSION_VIEW)
    @Transactional(readOnly = true)
    public EmailTemplatePreviewResponse previewSystemTemplate(
            Actor actor,
            String templateKey,
            PreviewEmailTemplateRequest request) {
        MailTemplateCatalog.TemplateDefinition def = requireDefinition(templateKey);
        MailTemplateRenderer.RenderedMail rendered = mailDispatchService.renderPreview(
                def.key(), null, toDraftContent(request), request == null ? null : request.sampleVariables());
        return new EmailTemplatePreviewResponse(def.key(), rendered.subject(), rendered.html(), rendered.plainText());
    }

    @Override
    @RequirePermission(SettingConstants.PERMISSION_UPDATE)
    public EmailDeliveryLogResponse testSystemTemplate(
            Actor actor,
            String templateKey,
            SendTestTemplateEmailRequest request) {
        MailTemplateCatalog.TemplateDefinition def = requireDefinition(templateKey);
        if (!transportResolver.resolveSystem().configured()) {
            throw new ApiException(HttpStatus.CONFLICT, "SMTP_NOT_CONFIGURED",
                    "Vui lòng cấu hình và lưu máy chủ SMTP hệ thống trước khi gửi thử mẫu email");
        }
        Map<String, String> sample = new LinkedHashMap<>(def.sampleVariables());
        sample.put("recipientEmail", request.recipientEmail().trim());
        MailDispatchCommand cmd = new MailDispatchCommand(
                null,
                def.key(),
                actor.id(),
                request.recipientEmail().trim(),
                request.recipientEmail().trim(),
                sample,
                true,
                true,
                toDraftContent(request));
        EmailDeliveryLog saved = mailDispatchService.dispatchSync(cmd);
        return toLogResponse(saved, Map.of());
    }

    @Override
    @RequirePermission(SettingConstants.PERMISSION_VIEW)
    @Transactional(readOnly = true)
    public PageResponse<EmailDeliveryLogResponse> listSystemLogs(
            Actor actor,
            UUID clubId,
            String status,
            String templateKey,
            int offset,
            int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        int safeOffset = Math.max(0, offset);
        Page<EmailDeliveryLog> page = deliveryLogRepository.searchLogs(
                clubId,
                normalizeFilter(status),
                normalizeFilter(templateKey),
                PageRequest.of(safeOffset / safeLimit, safeLimit));
        Map<UUID, String> clubNames = resolveClubNames(page.getContent());
        List<EmailDeliveryLogResponse> items = page.getContent().stream()
                .map(l -> toLogResponse(l, clubNames))
                .toList();
        return new PageResponse<>(items, page.getTotalElements(), safeOffset, safeLimit);
    }

    @Override
    @RequirePermission(SettingConstants.PERMISSION_UPDATE)
    public EmailDeliveryLogResponse retrySystemLog(Actor actor, UUID logId) {
        EmailDeliveryLog existing = deliveryLogRepository.findById(logId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MAIL_LOG_NOT_FOUND", "Email log not found"));
        EmailDeliveryLog updated = mailDispatchService.retryDelivery(existing);
        return toLogResponse(updated, resolveClubNames(List.of(updated)));
    }

    // ==================== CLUB SCOPE ====================

    @Override
    @Transactional(readOnly = true)
    public ClubMailConfigResponse getClubMailConfig(Actor actor, UUID clubId) {
        requireClubEmailView(actor, clubId);
        Club club = requireClub(clubId);
        ClubMailConfig config = clubMailConfigRepository.findByClub_Id(clubId).orElse(null);
        return toClubConfigResponse(club, config);
    }

    @Override
    @Transactional
    public ClubMailConfigResponse updateClubMailConfig(Actor actor, UUID clubId, UpdateClubMailConfigRequest request) {
        requireClubEmailManage(actor, clubId);
        Club club = requireClub(clubId);
        ClubMailConfig config = clubMailConfigRepository.findByClub_Id(clubId).orElseGet(() -> {
            ClubMailConfig created = new ClubMailConfig();
            created.setClub(club);
            return created;
        });

        if (request.transportMode() != null) {
            config.setTransportMode(request.transportMode());
        }
        if (request.fromName() != null) {
            config.setFromName(blankToNull(request.fromName()));
        }
        if (request.replyToEmail() != null) {
            config.setReplyToEmail(blankToNull(request.replyToEmail()));
        }
        if (request.signatureText() != null) {
            config.setSignatureText(blankToNull(request.signatureText()));
        }
        if (request.accentTone() != null) {
            config.setAccentTone(request.accentTone());
        }
        if (request.showClubLogo() != null) {
            config.setShowClubLogo(request.showClubLogo());
        }
        if (request.smtpHost() != null) {
            config.setSmtpHost(blankToNull(request.smtpHost()));
        }
        if (request.smtpPort() != null) {
            config.setSmtpPort(request.smtpPort());
        }
        if (request.smtpUsername() != null) {
            config.setSmtpUsername(blankToNull(request.smtpUsername()));
        }
        if (Boolean.TRUE.equals(request.clearSmtpPassword())) {
            config.setSmtpPasswordEncrypted(null);
        } else if (request.smtpPassword() != null && !request.smtpPassword().isBlank()) {
            config.setSmtpPasswordEncrypted(transportResolver.encryptPassword(request.smtpPassword().trim()));
        }
        if (request.smtpFromEmail() != null) {
            config.setSmtpFromEmail(blankToNull(request.smtpFromEmail()));
        }
        if (request.smtpStartTls() != null) {
            config.setSmtpStartTls(request.smtpStartTls());
        }
        if (request.enabled() != null) {
            config.setEnabled(request.enabled());
        }

        if (ClubMailConfig.MODE_CLUB_SMTP.equals(config.getTransportMode())
                && (config.getSmtpHost() == null || config.getSmtpHost().isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CLUB_SMTP_HOST_REQUIRED",
                    "Vui lòng nhập máy chủ SMTP (ví dụ smtp.gmail.com) khi bật chế độ SMTP riêng của CLB");
        }

        ClubMailConfig saved = clubMailConfigRepository.save(config);
        auditService.record(actor.id(), AuditAction.CLUB_MAIL_CONFIG_UPDATED, saved.getId(), clubId, null,
                Map.of("transportMode", saved.getTransportMode(), "enabled", saved.isEnabled()));
        return toClubConfigResponse(club, saved);
    }

    @Override
    public void testClubSmtp(Actor actor, UUID clubId, TestSmtpEmailRequest request) {
        requireClubEmailManage(actor, clubId);
        Club club = requireClub(clubId);
        ClubMailConfig config = clubMailConfigRepository.findByClub_Id(clubId).orElse(null);
        MailTransportResolver.EffectiveTransport transport = transportResolver.resolveForClub(club, config);
        mailDispatchService.sendDirectSmtpTest(transport, request.recipientEmail().trim(), club.getName());
    }

    @Override
    @Transactional(readOnly = true)
    public List<EmailTemplateResponse> listClubTemplates(Actor actor, UUID clubId) {
        requireClubEmailView(actor, clubId);
        requireClub(clubId);
        Map<String, EmailTemplate> systemDefaults = emailTemplateRepository.findByClubIdIsNull().stream()
                .collect(Collectors.toMap(EmailTemplate::getTemplateKey, t -> t, (a, b) -> a));
        Map<String, EmailTemplate> clubOverrides = emailTemplateRepository.findByClubId(clubId).stream()
                .collect(Collectors.toMap(EmailTemplate::getTemplateKey, t -> t, (a, b) -> a));

        return MailTemplateCatalog.byScope(EmailTemplate.SCOPE_CLUB).stream()
                .map(def -> {
                    EmailTemplate override = clubOverrides.get(def.key());
                    EmailTemplate effective = override != null ? override : systemDefaults.get(def.key());
                    return toTemplateResponse(def, effective, clubId, override != null);
                })
                .toList();
    }

    @Override
    @Transactional
    public EmailTemplateResponse updateClubTemplate(
            Actor actor,
            UUID clubId,
            String templateKey,
            UpdateEmailTemplateRequest request) {
        requireClubEmailManage(actor, clubId);
        requireClub(clubId);
        MailTemplateCatalog.TemplateDefinition def = requireClubDefinition(templateKey);
        EmailTemplate entity = emailTemplateRepository.findByTemplateKeyAndClubId(def.key(), clubId)
                .orElseGet(() -> {
                    EmailTemplate created = new EmailTemplate();
                    created.setScope(EmailTemplate.SCOPE_CLUB);
                    created.setClubId(clubId);
                    created.setTemplateKey(def.key());
                    return created;
                });
        applyTemplateUpdate(entity, request);
        EmailTemplate saved = emailTemplateRepository.save(entity);
        auditService.record(actor.id(), AuditAction.MAIL_TEMPLATE_UPDATED, saved.getId(), clubId, null,
                Map.of("templateKey", def.key(), "scope", "CLUB", "enabled", saved.isEnabled()));
        return toTemplateResponse(def, saved, clubId, true);
    }

    @Override
    @Transactional
    public void resetClubTemplate(Actor actor, UUID clubId, String templateKey) {
        requireClubEmailManage(actor, clubId);
        requireClub(clubId);
        MailTemplateCatalog.TemplateDefinition def = requireClubDefinition(templateKey);
        emailTemplateRepository.findByTemplateKeyAndClubId(def.key(), clubId).ifPresent(existing -> {
            emailTemplateRepository.delete(existing);
            auditService.record(actor.id(), AuditAction.MAIL_TEMPLATE_UPDATED, existing.getId(), clubId, null,
                    Map.of("templateKey", def.key(), "scope", "CLUB", "action", "RESET"));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public EmailTemplatePreviewResponse previewClubTemplate(
            Actor actor,
            UUID clubId,
            String templateKey,
            PreviewEmailTemplateRequest request) {
        requireClubEmailView(actor, clubId);
        requireClub(clubId);
        MailTemplateCatalog.TemplateDefinition def = requireClubDefinition(templateKey);
        MailTemplateRenderer.RenderedMail rendered = mailDispatchService.renderPreview(
                def.key(), clubId, toDraftContent(request), request == null ? null : request.sampleVariables());
        return new EmailTemplatePreviewResponse(def.key(), rendered.subject(), rendered.html(), rendered.plainText());
    }

    @Override
    public EmailDeliveryLogResponse testClubTemplate(
            Actor actor,
            UUID clubId,
            String templateKey,
            SendTestTemplateEmailRequest request) {
        requireClubEmailManage(actor, clubId);
        Club club = requireClub(clubId);
        MailTemplateCatalog.TemplateDefinition def = requireClubDefinition(templateKey);
        if (!mailDispatchService.isMailConfigured(clubId)) {
            throw new ApiException(HttpStatus.CONFLICT, "SMTP_NOT_CONFIGURED",
                    "Chưa có máy chủ SMTP nào được cấu hình (CLB hoặc Hệ thống)");
        }
        Map<String, String> sample = new LinkedHashMap<>(def.sampleVariables());
        sample.put("clubName", club.getName());
        sample.put("recipientEmail", request.recipientEmail().trim());
        MailDispatchCommand cmd = new MailDispatchCommand(
                clubId,
                def.key(),
                actor.id(),
                request.recipientEmail().trim(),
                request.recipientEmail().trim(),
                sample,
                true,
                true,
                toDraftContent(request));
        EmailDeliveryLog saved = mailDispatchService.dispatchSync(cmd);
        return toLogResponse(saved, Map.of(clubId, club.getName()));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<EmailDeliveryLogResponse> listClubLogs(
            Actor actor,
            UUID clubId,
            String status,
            String templateKey,
            int offset,
            int limit) {
        requireClubEmailView(actor, clubId);
        Club club = requireClub(clubId);
        int safeLimit = Math.max(1, Math.min(limit, 100));
        int safeOffset = Math.max(0, offset);
        Page<EmailDeliveryLog> page = deliveryLogRepository.searchClubLogs(
                clubId,
                normalizeFilter(status),
                normalizeFilter(templateKey),
                PageRequest.of(safeOffset / safeLimit, safeLimit));
        Map<UUID, String> clubNames = Map.of(clubId, club.getName());
        List<EmailDeliveryLogResponse> items = page.getContent().stream()
                .map(l -> toLogResponse(l, clubNames))
                .toList();
        return new PageResponse<>(items, page.getTotalElements(), safeOffset, safeLimit);
    }

    @Override
    public EmailDeliveryLogResponse retryClubLog(Actor actor, UUID clubId, UUID logId) {
        requireClubEmailManage(actor, clubId);
        Club club = requireClub(clubId);
        EmailDeliveryLog existing = deliveryLogRepository.findByIdAndClubId(logId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MAIL_LOG_NOT_FOUND", "Email log not found"));
        EmailDeliveryLog updated = mailDispatchService.retryDelivery(existing);
        return toLogResponse(updated, Map.of(clubId, club.getName()));
    }

    // ==================== HELPERS ====================

    private void requireClubEmailView(Actor actor, UUID clubId) {
        boolean allowed = authorizationService.hasPermission(actor, PERM_CLUB_EMAIL_VIEW, clubId, null)
                || authorizationService.hasPermission(actor, PERM_CLUB_EMAIL_MANAGE, clubId, null)
                || authorizationService.hasPermission(actor, "club.update", clubId, null);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền xem cấu hình email của CLB này");
        }
    }

    private void requireClubEmailManage(Actor actor, UUID clubId) {
        boolean allowed = authorizationService.hasPermission(actor, PERM_CLUB_EMAIL_MANAGE, clubId, null)
                || authorizationService.hasPermission(actor, "club.update", clubId, null);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền quản lý email của CLB này");
        }
    }

    private Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Club not found"));
    }

    private static MailTemplateCatalog.TemplateDefinition requireDefinition(String key) {
        return MailTemplateCatalog.find(key)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MAIL_TEMPLATE_NOT_FOUND",
                        "Email template not found: " + key));
    }

    private static MailTemplateCatalog.TemplateDefinition requireClubDefinition(String key) {
        MailTemplateCatalog.TemplateDefinition def = requireDefinition(key);
        if (!EmailTemplate.SCOPE_CLUB.equals(def.scope())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SYSTEM_TEMPLATE_FORBIDDEN",
                    "Mẫu email hệ thống chỉ do Quản trị viên hệ thống quản lý");
        }
        return def;
    }

    private static void applyTemplateUpdate(EmailTemplate entity, UpdateEmailTemplateRequest request) {
        if (request.enabled() != null) {
            entity.setEnabled(request.enabled());
        }
        entity.setSubjectTemplate(request.subjectTemplate().trim());
        entity.setBadgeLabel(blankToNull(request.badgeLabel()));
        entity.setHeadingTemplate(request.headingTemplate().trim());
        entity.setGreetingTemplate(blankToNull(request.greetingTemplate()));
        entity.setBodyTemplate(request.bodyTemplate().trim());
        entity.setCtaLabel(blankToNull(request.ctaLabel()));
        entity.setCtaUrlTemplate(blankToNull(request.ctaUrlTemplate()));
        entity.setFooterNote(blankToNull(request.footerNote()));
    }

    private static MailTemplateRenderer.TemplateContent toDraftContent(PreviewEmailTemplateRequest req) {
        if (req == null) return null;
        if (req.subjectTemplate() == null && req.headingTemplate() == null && req.bodyTemplate() == null
                && req.badgeLabel() == null && req.greetingTemplate() == null && req.ctaLabel() == null
                && req.ctaUrlTemplate() == null && req.footerNote() == null) {
            return null;
        }
        return new MailTemplateRenderer.TemplateContent(
                req.subjectTemplate(),
                req.badgeLabel(),
                req.headingTemplate(),
                req.greetingTemplate(),
                req.bodyTemplate(),
                req.ctaLabel(),
                req.ctaUrlTemplate(),
                req.footerNote());
    }

    private static MailTemplateRenderer.TemplateContent toDraftContent(SendTestTemplateEmailRequest req) {
        if (req == null) return null;
        if (req.subjectTemplate() == null && req.headingTemplate() == null && req.bodyTemplate() == null
                && req.badgeLabel() == null && req.greetingTemplate() == null && req.ctaLabel() == null
                && req.ctaUrlTemplate() == null && req.footerNote() == null) {
            return null;
        }
        return new MailTemplateRenderer.TemplateContent(
                req.subjectTemplate(),
                req.badgeLabel(),
                req.headingTemplate(),
                req.greetingTemplate(),
                req.bodyTemplate(),
                req.ctaLabel(),
                req.ctaUrlTemplate(),
                req.footerNote());
    }

    private static EmailTemplateResponse toTemplateResponse(
            MailTemplateCatalog.TemplateDefinition def,
            EmailTemplate stored,
            UUID clubId,
            boolean customized) {
        List<EmailTemplateVariableResponse> vars = def.variables().stream()
                .map(v -> new EmailTemplateVariableResponse(v.key(), v.label(), v.sampleValue()))
                .toList();
        return new EmailTemplateResponse(
                def.key(),
                def.scope(),
                def.category(),
                def.displayName(),
                def.description(),
                def.layoutVariant().name(),
                def.sensitive(),
                clubId,
                customized,
                stored == null || stored.isEnabled(),
                stored != null ? stored.getSubjectTemplate() : def.defaultSubject(),
                stored != null ? stored.getBadgeLabel() : def.defaultBadge(),
                stored != null ? stored.getHeadingTemplate() : def.defaultHeading(),
                stored != null ? stored.getGreetingTemplate() : def.defaultGreeting(),
                stored != null ? stored.getBodyTemplate() : def.defaultBody(),
                stored != null ? stored.getCtaLabel() : def.defaultCtaLabel(),
                stored != null ? stored.getCtaUrlTemplate() : def.defaultCtaUrl(),
                stored != null ? stored.getFooterNote() : def.defaultFooterNote(),
                vars,
                stored != null ? stored.getUpdatedAt() : null);
    }

    private ClubMailConfigResponse toClubConfigResponse(Club club, ClubMailConfig config) {
        boolean systemReady = transportResolver.resolveSystem().configured();
        MailTransportResolver.EffectiveTransport effective = transportResolver.resolveForClub(club, config);
        return new ClubMailConfigResponse(
                club.getId(),
                club.getName(),
                config != null ? config.getTransportMode() : ClubMailConfig.MODE_SYSTEM_FALLBACK,
                config != null && config.getFromName() != null ? config.getFromName() : club.getName(),
                config != null && config.getReplyToEmail() != null ? config.getReplyToEmail() : club.getContactEmail(),
                config != null ? config.getSignatureText() : null,
                config != null ? config.getAccentTone() : "CRIMSON",
                config == null || config.isShowClubLogo(),
                config != null ? config.getSmtpHost() : null,
                config != null ? config.getSmtpPort() : 587,
                config != null ? config.getSmtpUsername() : null,
                config != null && config.getSmtpPasswordEncrypted() != null && !config.getSmtpPasswordEncrypted().isBlank(),
                config != null ? config.getSmtpFromEmail() : null,
                config == null || config.isSmtpStartTls(),
                config == null || config.isEnabled(),
                systemReady,
                effective.transportSource(),
                config != null ? config.getUpdatedAt() : null);
    }

    private EmailDeliveryLogResponse toLogResponse(EmailDeliveryLog log, Map<UUID, String> clubNames) {
        boolean sensitive = MailTemplateCatalog.find(log.getTemplateKey())
                .map(MailTemplateCatalog.TemplateDefinition::sensitive)
                .orElse(false);
        boolean canRetry = !sensitive && !EmailDeliveryLog.STATUS_SENT.equals(log.getStatus());
        return new EmailDeliveryLogResponse(
                log.getId(),
                log.getClubId(),
                log.getClubId() == null ? null : clubNames.get(log.getClubId()),
                log.getTemplateKey(),
                log.getRecipientUserId(),
                log.getRecipientEmail(),
                log.getRecipientName(),
                log.getSubject(),
                log.getTransportSource(),
                log.getStatus(),
                log.getErrorMessage(),
                log.getRetryCount(),
                canRetry,
                log.getSentAt(),
                log.getCreatedAt());
    }

    private Map<UUID, String> resolveClubNames(List<EmailDeliveryLog> logs) {
        Set<UUID> ids = logs.stream().map(EmailDeliveryLog::getClubId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        Map<UUID, String> names = new HashMap<>();
        clubRepository.findAllById(ids).forEach(c -> names.put(c.getId(), c.getName()));
        return names;
    }

    private static String normalizeFilter(String raw) {
        return (raw == null || raw.isBlank()) ? null : raw.trim().toUpperCase(Locale.ROOT);
    }

    private static String blankToNull(String raw) {
        return (raw == null || raw.isBlank()) ? null : raw.trim();
    }
}
