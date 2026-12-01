package com.vju.club.service.mail;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vju.club.common.ApiPaths;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubMailConfig;
import com.vju.club.entity.EmailDeliveryLog;
import com.vju.club.entity.EmailTemplate;
import com.vju.club.entity.User;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubMailConfigRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EmailDeliveryLogRepository;
import com.vju.club.repository.EmailTemplateRepository;
import com.vju.club.repository.UserRepository;
import jakarta.annotation.PreDestroy;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
@RequiredArgsConstructor
public class MailDispatchServiceImpl implements MailDispatchService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<Map<String, String>> STRING_MAP_TYPE = new TypeReference<>() {};

    private final EmailTemplateRepository templateRepository;
    private final ClubMailConfigRepository clubMailConfigRepository;
    private final EmailDeliveryLogRepository deliveryLogRepository;
    private final ClubRepository clubRepository;
    private final UserRepository userRepository;
    private final MailTransportResolver transportResolver;

    @Value("${app.public-api-base-url:http://localhost:${server.port:8080}}")
    private String publicApiBaseUrl = "http://localhost:8080";

    @Autowired(required = false)
    @Qualifier("mailTaskExecutor")
    private Executor mailTaskExecutor;

    private ExecutorService fallbackPool;

    private synchronized Executor resolveExecutor() {
        if (mailTaskExecutor != null) {
            return mailTaskExecutor;
        }
        if (fallbackPool == null) {
            fallbackPool = new ThreadPoolExecutor(
                    1, 2, 60L, TimeUnit.SECONDS,
                    new ArrayBlockingQueue<>(4096),
                    r -> {
                        Thread t = new Thread(r, "vju-mail-dispatch-fallback");
                        t.setDaemon(true);
                        return t;
                    },
                    new ThreadPoolExecutor.CallerRunsPolicy());
        }
        return fallbackPool;
    }

    @Override
    public boolean isMailConfigured(UUID clubId) {
        return clubId == null
                ? transportResolver.resolveSystem().configured()
                : transportResolver.resolveForClub(clubId).configured();
    }

    @Override
    public MailTemplateRenderer.RenderedMail renderPreview(
            String templateKey,
            UUID clubId,
            MailTemplateRenderer.TemplateContent draftOverride,
            Map<String, String> sampleOverrides) {
        MailTemplateCatalog.TemplateDefinition def = MailTemplateCatalog.find(templateKey)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MAIL_TEMPLATE_NOT_FOUND",
                        "Email template not found: " + templateKey));
        Club club = clubId == null ? null : clubRepository.findById(clubId).orElse(null);
        ClubMailConfig config = clubId == null ? null : clubMailConfigRepository.findByClub_Id(clubId).orElse(null);
        MailTemplateRenderer.TemplateContent content = draftOverride != null
                ? draftOverride
                : toContent(resolveEffectiveTemplate(def, clubId), def);
        Map<String, String> vars = new LinkedHashMap<>(def.sampleVariables());
        if (club != null) {
            vars.put("clubName", club.getName());
        }
        if (sampleOverrides != null) {
            sampleOverrides.forEach((k, v) -> {
                if (k != null && v != null) vars.put(k, v);
            });
        }
        return MailTemplateRenderer.render(def, content, resolveBrandProfile(club, config), vars);
    }

    @Override
    public void dispatchAsync(MailDispatchCommand command) {
        if (command == null || command.recipientEmail() == null || command.recipientEmail().isBlank()) {
            return;
        }
        resolveExecutor().execute(() -> {
            try {
                dispatchSync(command);
            } catch (RuntimeException ex) {
                log.warn("Async mail dispatch failed for {} ({}): {}",
                        command.recipientEmail(), command.templateKey(), ex.getMessage());
            }
        });
    }

    @Override
    public EmailDeliveryLog dispatchSync(MailDispatchCommand command) {
        MailTemplateCatalog.TemplateDefinition def = MailTemplateCatalog.find(command.templateKey())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "MAIL_TEMPLATE_NOT_FOUND",
                        "Unknown email template key: " + command.templateKey()));
        String email = command.recipientEmail() == null ? "" : command.recipientEmail().trim();
        if (email.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "RECIPIENT_EMAIL_REQUIRED", "Recipient email is required");
        }

        UUID effectiveClubId = EmailTemplate.SCOPE_CLUB.equals(def.scope()) ? command.clubId() : null;
        Club club = effectiveClubId == null ? null : clubRepository.findById(effectiveClubId).orElse(null);
        ClubMailConfig clubConfig = effectiveClubId == null
                ? null
                : clubMailConfigRepository.findByClub_Id(effectiveClubId).orElse(null);

        EmailTemplate storedTemplate = resolveEffectiveTemplate(def, effectiveClubId);
        boolean templateEnabled = storedTemplate == null || storedTemplate.isEnabled();
        boolean clubMailEnabled = clubConfig == null || clubConfig.isEnabled();

        Map<String, String> mergedVars = new LinkedHashMap<>();
        if (command.variables() != null) {
            mergedVars.putAll(command.variables());
        }
        if (club != null) {
            mergedVars.putIfAbsent("clubName", club.getName());
        }
        if (command.recipientName() != null && !command.recipientName().isBlank()) {
            mergedVars.putIfAbsent("fullName", command.recipientName().trim());
        } else {
            mergedVars.putIfAbsent("fullName", email);
        }
        mergedVars.putIfAbsent("recipientEmail", email);

        MailTemplateRenderer.TemplateContent content = command.draftOverride() != null
                ? command.draftOverride()
                : toContent(storedTemplate, def);
        MailTemplateRenderer.RenderedMail rendered = MailTemplateRenderer.render(
                def, content, resolveBrandProfile(club, clubConfig), mergedVars);

        MailTransportResolver.EffectiveTransport transport = effectiveClubId == null
                ? transportResolver.resolveSystem()
                : transportResolver.resolveForClub(club, clubConfig);

        EmailDeliveryLog record = new EmailDeliveryLog();
        record.setClubId(effectiveClubId);
        record.setTemplateKey(def.key());
        record.setRecipientUserId(command.recipientUserId());
        record.setRecipientEmail(email);
        record.setRecipientName(command.recipientName());
        record.setSubject(truncate(rendered.subject(), 255));
        record.setTransportSource(transport.transportSource());
        record.setVariablesJson(serializeVariables(def, mergedVars));

        String skipReason = resolveSkipReason(command, email, templateEnabled, clubMailEnabled, transport);
        if (skipReason != null) {
            record.setStatus(EmailDeliveryLog.STATUS_SKIPPED);
            record.setErrorMessage(skipReason);
            return deliveryLogRepository.save(record);
        }

        try {
            deliverMime(transport, email, rendered);
            record.setStatus(EmailDeliveryLog.STATUS_SENT);
            record.setSentAt(OffsetDateTime.now());
            record.setErrorMessage(null);
        } catch (RuntimeException ex) {
            record.setStatus(EmailDeliveryLog.STATUS_FAILED);
            record.setErrorMessage(truncate(ex.getMessage(), 1000));
            log.warn("Email delivery failed ({} -> {} via {}): {}",
                    def.key(), email, transport.transportSource(), ex.getMessage());
        }
        return deliveryLogRepository.save(record);
    }

    @Override
    public EmailDeliveryLog retryDelivery(EmailDeliveryLog existingLog) {
        MailTemplateCatalog.TemplateDefinition def = MailTemplateCatalog.find(existingLog.getTemplateKey())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "MAIL_TEMPLATE_NOT_FOUND",
                        "Unknown template: " + existingLog.getTemplateKey()));
        if (def.sensitive()) {
            throw new ApiException(HttpStatus.CONFLICT, "OTP_RETRY_NOT_ALLOWED",
                    "Security OTP emails cannot be re-sent from delivery logs; request a fresh OTP instead");
        }
        Map<String, String> vars = deserializeVariables(existingLog.getVariablesJson());
        Club club = existingLog.getClubId() == null ? null : clubRepository.findById(existingLog.getClubId()).orElse(null);
        ClubMailConfig config = existingLog.getClubId() == null
                ? null
                : clubMailConfigRepository.findByClub_Id(existingLog.getClubId()).orElse(null);
        EmailTemplate storedTemplate = resolveEffectiveTemplate(def, existingLog.getClubId());
        MailTemplateRenderer.RenderedMail rendered = MailTemplateRenderer.render(
                def, toContent(storedTemplate, def), resolveBrandProfile(club, config), vars);
        MailTransportResolver.EffectiveTransport transport = existingLog.getClubId() == null
                ? transportResolver.resolveSystem()
                : transportResolver.resolveForClub(club, config);
        if (!transport.configured()) {
            throw new ApiException(HttpStatus.CONFLICT, "SMTP_NOT_CONFIGURED",
                    "SMTP server is not configured for retry");
        }

        existingLog.setRetryCount(existingLog.getRetryCount() + 1);
        existingLog.setTransportSource(transport.transportSource());
        existingLog.setSubject(truncate(rendered.subject(), 255));
        try {
            deliverMime(transport, existingLog.getRecipientEmail(), rendered);
            existingLog.setStatus(EmailDeliveryLog.STATUS_SENT);
            existingLog.setSentAt(OffsetDateTime.now());
            existingLog.setErrorMessage(null);
        } catch (RuntimeException ex) {
            existingLog.setStatus(EmailDeliveryLog.STATUS_FAILED);
            existingLog.setErrorMessage(truncate(ex.getMessage(), 1000));
        }
        return deliveryLogRepository.save(existingLog);
    }

    @Override
    public void sendDirectSmtpTest(MailTransportResolver.EffectiveTransport transport, String recipientEmail, String label) {
        if (transport == null || !transport.configured()) {
            throw new ApiException(HttpStatus.CONFLICT, "SMTP_NOT_CONFIGURED",
                    "Please configure and save SMTP settings before sending a test email");
        }
        MailTemplateCatalog.TemplateDefinition def = MailTemplateCatalog.find(MailTemplateCatalog.SYSTEM_ANNOUNCEMENT)
                .orElseThrow();
        Map<String, String> vars = Map.of(
                "fullName", recipientEmail,
                "title", "Kiểm tra kết nối SMTP thành công",
                "message", "Kết nối máy chủ SMTP (" + transport.host() + ":" + transport.port() + ") cho " + label
                        + " đang hoạt động ổn định. Bạn đã sẵn sàng gửi email đến thành viên.",
                "actionUrl", ""
        );
        MailTemplateRenderer.RenderedMail rendered = MailTemplateRenderer.render(
                def,
                toContent(null, def),
                new MailTemplateRenderer.BrandProfile(label, "CRIMSON", null, null),
                vars);
        deliverMime(transport, recipientEmail.trim(), rendered);
    }

    @Override
    public MailTemplateRenderer.BrandProfile resolveBrandProfile(Club club, ClubMailConfig config) {
        if (club == null) {
            return new MailTemplateRenderer.BrandProfile("VJU CLUBHUB", "CRIMSON", null, null);
        }
        String brandName = (config != null && config.getFromName() != null && !config.getFromName().isBlank())
                ? config.getFromName().trim()
                : club.getName();
        String accentTone = config != null && config.getAccentTone() != null ? config.getAccentTone() : "CRIMSON";
        boolean showLogo = config == null || config.isShowClubLogo();
        String logoUrl = null;
        if (showLogo) {
            if (club.getLogoStorageKey() != null && !club.getLogoStorageKey().isBlank()) {
                String base = publicApiBaseUrl.endsWith("/")
                        ? publicApiBaseUrl.substring(0, publicApiBaseUrl.length() - 1)
                        : publicApiBaseUrl;
                logoUrl = base + ApiPaths.publicClubLogoPath(club.getId());
            } else if (club.getLogoUrl() != null && (club.getLogoUrl().startsWith("https://") || club.getLogoUrl().startsWith("http://"))) {
                logoUrl = club.getLogoUrl();
            }
        }
        String signature = config == null ? null : config.getSignatureText();
        return new MailTemplateRenderer.BrandProfile(brandName, accentTone, logoUrl, signature);
    }

    private String resolveSkipReason(
            MailDispatchCommand command,
            String email,
            boolean templateEnabled,
            boolean clubMailEnabled,
            MailTransportResolver.EffectiveTransport transport) {
        if (!command.bypassUserPreference()) {
            if (!clubMailEnabled) {
                return "Club email delivery is disabled";
            }
            if (!templateEnabled) {
                return "Template is disabled";
            }
            if (command.recipientUserId() != null) {
                User user = userRepository.findById(command.recipientUserId()).orElse(null);
                if (user != null && !user.isEmailNotificationsEnabled()) {
                    return "Recipient disabled email notifications";
                }
            }
        }
        if (!command.allowLocalRecipient() && (email.endsWith(".local") || email.endsWith(".test"))) {
            return "Skipped local/test domain recipient";
        }
        if (!transport.configured()) {
            return "SMTP server is not configured";
        }
        return null;
    }

    private EmailTemplate resolveEffectiveTemplate(MailTemplateCatalog.TemplateDefinition def, UUID clubId) {
        if (clubId != null && EmailTemplate.SCOPE_CLUB.equals(def.scope())) {
            var clubOverride = templateRepository.findByTemplateKeyAndClubId(def.key(), clubId);
            if (clubOverride.isPresent()) {
                return clubOverride.get();
            }
        }
        return templateRepository.findByTemplateKeyAndClubIdIsNull(def.key()).orElse(null);
    }

    private static MailTemplateRenderer.TemplateContent toContent(
            EmailTemplate stored,
            MailTemplateCatalog.TemplateDefinition def) {
        if (stored == null) {
            return new MailTemplateRenderer.TemplateContent(
                    def.defaultSubject(),
                    def.defaultBadge(),
                    def.defaultHeading(),
                    def.defaultGreeting(),
                    def.defaultBody(),
                    def.defaultCtaLabel(),
                    def.defaultCtaUrl(),
                    def.defaultFooterNote());
        }
        return new MailTemplateRenderer.TemplateContent(
                stored.getSubjectTemplate(),
                stored.getBadgeLabel(),
                stored.getHeadingTemplate(),
                stored.getGreetingTemplate(),
                stored.getBodyTemplate(),
                stored.getCtaLabel(),
                stored.getCtaUrlTemplate(),
                stored.getFooterNote());
    }

    private void deliverMime(
            MailTransportResolver.EffectiveTransport transport,
            String recipientEmail,
            MailTemplateRenderer.RenderedMail rendered) {
        try {
            JavaMailSenderImpl sender = new JavaMailSenderImpl();
            sender.setHost(transport.host());
            sender.setPort(transport.port());
            sender.setDefaultEncoding(StandardCharsets.UTF_8.name());
            boolean hasAuth = transport.username() != null && !transport.username().isBlank()
                    && transport.password() != null && !transport.password().isBlank();
            if (transport.username() != null && !transport.username().isBlank()) {
                sender.setUsername(transport.username());
            }
            if (transport.password() != null && !transport.password().isBlank()) {
                String normalizedPassword = transport.host() != null
                        && transport.host().toLowerCase(Locale.ROOT).contains("gmail.com")
                        ? transport.password().replaceAll("\\s+", "")
                        : transport.password();
                sender.setPassword(normalizedPassword);
            }

            Properties props = sender.getJavaMailProperties();
            props.put("mail.transport.protocol", "smtp");
            props.put("mail.smtp.auth", String.valueOf(hasAuth));
            props.put("mail.smtp.starttls.enable", String.valueOf(transport.startTls()));
            if (transport.port() == 465) {
                props.put("mail.smtp.ssl.enable", "true");
            }
            props.put("mail.smtp.connectiontimeout", "8000");
            props.put("mail.smtp.timeout", "8000");
            props.put("mail.smtp.writetimeout", "8000");

            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            String senderAddress = firstNonBlank(transport.fromEmail(), transport.username(), "no-reply@vju.local");
            String senderName = firstNonBlank(transport.fromName(), "VJU ClubHub");
            helper.setFrom(new InternetAddress(senderAddress, senderName, StandardCharsets.UTF_8.name()));
            if (transport.replyToEmail() != null && !transport.replyToEmail().isBlank()) {
                helper.setReplyTo(transport.replyToEmail().trim());
            }
            helper.setTo(recipientEmail);
            helper.setSubject(rendered.subject());
            helper.setText(rendered.plainText(), rendered.html());
            sender.send(message);
        } catch (Exception ex) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "MAIL_DELIVERY_FAILED",
                    "SMTP delivery failed (" + transport.host() + ":" + transport.port() + "): " + ex.getMessage());
        }
    }

    private String serializeVariables(MailTemplateCatalog.TemplateDefinition def, Map<String, String> vars) {
        if (def.sensitive() || vars == null || vars.isEmpty()) {
            return null;
        }
        try {
            return JSON.writeValueAsString(vars);
        } catch (Exception ex) {
            return null;
        }
    }

    private Map<String, String> deserializeVariables(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return JSON.readValue(json, STRING_MAP_TYPE);
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private static String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) return c.trim();
        }
        return "";
    }

    private static String truncate(String value, int maxLen) {
        if (value == null) return null;
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }

    @PreDestroy
    void shutdown() {
        if (fallbackPool != null) {
            fallbackPool.shutdown();
        }
    }
}
