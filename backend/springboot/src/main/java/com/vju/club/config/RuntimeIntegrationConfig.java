package com.vju.club.config;

import com.vju.club.entity.SystemSettings;
import com.vju.club.repository.SystemSettingsRepository;
import com.vju.club.security.TokenCryptoService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Resolves live integration configuration (Facebook OAuth, AI Gateway, Google Sign-In)
 * by preferring values stored in {@code system_settings} and falling back to {@code .env} properties.
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class RuntimeIntegrationConfig {
    private final SystemSettingsRepository settingsRepository;
    private final FacebookProperties facebookProperties;
    private final AiProperties aiProperties;
    private final GoogleSignInProperties googleProperties;

    @Autowired(required = false)
    private TelegramProperties telegramProperties;

    @Autowired(required = false)
    private TokenCryptoService tokenCryptoService;

    public record EffectiveFacebook(
            String appId,
            String appSecret,
            String graphVersion,
            String graphBaseUrl,
            String oauthRedirectUri,
            String frontendBaseUrl) {
        public boolean isOauthConfigured() {
            return hasText(appId) && hasText(appSecret);
        }
    }

    public record EffectiveAi(String baseUrl, String apiKey, String model) {
        public boolean isConfigured() {
            return hasText(baseUrl) && hasText(apiKey);
        }
    }

    public record EffectiveGoogle(String clientId, List<String> allowedDomains, boolean createAccounts) {
        public boolean isEnabled() {
            return hasText(clientId);
        }

        public boolean isGoogleEmail(String email) {
            if (!isEnabled() || email == null) return false;
            int at = email.lastIndexOf('@');
            if (at < 0) return false;
            String domain = email.substring(at + 1).trim().toLowerCase(Locale.ROOT);
            return allowedDomains.stream().anyMatch(allowed -> allowed.equals(domain));
        }
    }

    public EffectiveFacebook facebook() {
        SystemSettings s = loadSettings();
        String appId = firstText(s == null ? null : s.getFacebookAppId(), facebookProperties.getAppId());
        String appSecret = firstText(decryptOrNull(s == null ? null : s.getFacebookAppSecret()), facebookProperties.getAppSecret());
        String graphVersion = firstText(s == null ? null : s.getFacebookGraphVersion(), facebookProperties.getGraphVersion(), "v22.0");
        String graphBaseUrl = firstText(facebookProperties.getGraphBaseUrl(), "https://graph.facebook.com");
        String redirectUri = firstText(s == null ? null : s.getFacebookOauthRedirectUri(), facebookProperties.getOauthRedirectUri());
        String frontendBase = firstText(s == null ? null : s.getFrontendBaseUrl(), facebookProperties.getFrontendBaseUrl(), "http://localhost:3000");
        return new EffectiveFacebook(appId, appSecret, graphVersion, graphBaseUrl, redirectUri, frontendBase);
    }

    public EffectiveAi ai() {
        SystemSettings s = loadSettings();
        String baseUrl = firstText(s == null ? null : s.getAiBaseUrl(), aiProperties.getBaseUrl());
        String apiKey = firstText(decryptOrNull(s == null ? null : s.getAiApiKey()), aiProperties.getApiKey());
        String model = firstText(s == null ? null : s.getAiModel(), aiProperties.getModel(), "apmarket");
        return new EffectiveAi(baseUrl, apiKey, model);
    }

    public EffectiveGoogle google() {
        SystemSettings s = loadSettings();
        String clientId = firstText(s == null ? null : s.getGoogleClientId(), googleProperties.getClientId());
        List<String> domains = parseDomains(s == null ? null : s.getGoogleAllowedDomains(), googleProperties.getAllowedDomains());
        boolean createAccounts = s != null && s.getGoogleCreateAccounts() != null
                ? s.getGoogleCreateAccounts()
                : googleProperties.isCreateAccounts();
        return new EffectiveGoogle(clientId, domains, createAccounts);
    }

    public record EffectiveTelegram(
            boolean enabled,
            String botToken,
            String chatId,
            String threadId,
            String apiBaseUrl,
            boolean alertOnFailedLogin,
            int failedLoginThreshold,
            boolean alertOnRateLimit,
            boolean alertOnAdminLogin,
            boolean alertOnSettingsChange,
            boolean alertOnServerError,
            boolean alertOnBroadcast,
            boolean alertOnAuditLog,
            boolean alertOnSupportTicket,
            boolean alertOnEventApproval,
            boolean alertOnServiceHealth,
            boolean botInteractiveEnabled,
            String webhookSecret,
            Set<Long> adminUserIds,
            String envLabel,
            int cooldownSeconds) {
        public EffectiveTelegram(
                boolean enabled,
                String botToken,
                String chatId,
                String threadId,
                String apiBaseUrl,
                boolean alertOnFailedLogin,
                int failedLoginThreshold,
                boolean alertOnRateLimit,
                boolean alertOnAdminLogin,
                boolean alertOnSettingsChange,
                boolean alertOnServerError,
                boolean alertOnBroadcast,
                int cooldownSeconds) {
            this(enabled, botToken, chatId, threadId, apiBaseUrl, alertOnFailedLogin, failedLoginThreshold,
                    alertOnRateLimit, alertOnAdminLogin, alertOnSettingsChange, alertOnServerError,
                    alertOnBroadcast, true, true, true, true, false, "", Set.of(), "VJU", cooldownSeconds);
        }

        public boolean isConfigured() {
            return hasText(botToken) && hasText(chatId);
        }

        public boolean isActive() {
            return enabled && isConfigured();
        }

        public boolean isInteractiveActive() {
            return botInteractiveEnabled && isConfigured() && hasText(webhookSecret);
        }
    }

    public EffectiveTelegram telegram() {
        SystemSettings s = loadSettings();
        String envToken = telegramProperties == null ? null : telegramProperties.getBotToken();
        String envChatId = telegramProperties == null ? null : telegramProperties.getChatId();
        String envThreadId = telegramProperties == null ? null : telegramProperties.getThreadId();
        String apiBase = firstText(
                telegramProperties == null ? null : telegramProperties.getApiBaseUrl(),
                "https://api.telegram.org");
        boolean envEnabled = telegramProperties != null && telegramProperties.isEnabled();

        String botToken = firstText(decryptOrNull(s == null ? null : s.getTelegramBotToken()), envToken);
        String chatId = firstText(s == null ? null : s.getTelegramChatId(), envChatId);
        String threadId = firstText(s == null ? null : s.getTelegramThreadId(), envThreadId);
        boolean enabled = s != null ? (s.isTelegramEnabled() || envEnabled) : envEnabled;
        boolean alertOnFailedLogin = s == null || s.isTelegramAlertOnFailedLogin();
        int failedLoginThreshold = s == null ? 5 : Math.max(2, s.getTelegramFailedLoginThreshold());
        boolean alertOnRateLimit = s == null || s.isTelegramAlertOnRateLimit();
        boolean alertOnAdminLogin = s == null || s.isTelegramAlertOnAdminLogin();
        boolean alertOnSettingsChange = s == null || s.isTelegramAlertOnSettingsChange();
        boolean alertOnServerError = s == null || s.isTelegramAlertOnServerError();
        boolean alertOnBroadcast = s == null || s.isTelegramAlertOnBroadcast();
        boolean alertOnAuditLog = s == null || s.isTelegramAlertOnAuditLog();
        boolean alertOnSupportTicket = s == null || s.isTelegramAlertOnSupportTicket();
        boolean alertOnEventApproval = s == null || s.isTelegramAlertOnEventApproval();
        boolean alertOnServiceHealth = s == null || s.isTelegramAlertOnServiceHealth();
        boolean botInteractiveEnabled = s != null && s.isTelegramBotInteractiveEnabled();
        String webhookSecret = decryptOrNull(s == null ? null : s.getTelegramWebhookSecret());
        Set<Long> adminUserIds = parseNumericIds(s == null ? null : s.getTelegramAdminUserIds());
        String frontendBase = firstText(s == null ? null : s.getFrontendBaseUrl(),
                facebookProperties == null ? null : facebookProperties.getFrontendBaseUrl(), "");
        String envLabel = resolveEnvLabel(frontendBase);
        int cooldownSeconds = s == null ? 180 : Math.max(10, s.getTelegramCooldownSeconds());
        return new EffectiveTelegram(
                enabled,
                botToken,
                chatId,
                threadId,
                apiBase,
                alertOnFailedLogin,
                failedLoginThreshold,
                alertOnRateLimit,
                alertOnAdminLogin,
                alertOnSettingsChange,
                alertOnServerError,
                alertOnBroadcast,
                alertOnAuditLog,
                alertOnSupportTicket,
                alertOnEventApproval,
                alertOnServiceHealth,
                botInteractiveEnabled,
                webhookSecret == null ? "" : webhookSecret,
                adminUserIds,
                envLabel,
                cooldownSeconds);
    }

    private static Set<Long> parseNumericIds(String raw) {
        if (!hasText(raw)) return Set.of();
        Set<Long> ids = new LinkedHashSet<>();
        for (String part : raw.split("[,;\\s]+")) {
            String trimmed = part.trim();
            if (trimmed.isEmpty()) continue;
            try {
                ids.add(Long.parseLong(trimmed));
            } catch (NumberFormatException ignored) {
            }
        }
        return Set.copyOf(ids);
    }

    private static String resolveEnvLabel(String frontendBase) {
        String lower = frontendBase == null ? "" : frontendBase.toLowerCase(Locale.ROOT);
        if (lower.contains("staging") || lower.contains("stagging")) return "STAGING";
        if (lower.contains("localhost") || lower.contains("127.0.0.1")) return "LOCAL";
        if (!lower.isBlank()) return "PROD";
        return "VJU";
    }

    private SystemSettings loadSettings() {
        try {
            return settingsRepository == null ? null : settingsRepository.findSingleton().orElse(null);
        } catch (RuntimeException e) {
            log.debug("Could not read system_settings overrides, falling back to environment properties: {}", e.getMessage());
            return null;
        }
    }

    private String decryptOrNull(String stored) {
        if (!hasText(stored)) return null;
        if (stored.startsWith("enc:v1:")) {
            if (tokenCryptoService == null) return null;
            try {
                return tokenCryptoService.decrypt(stored);
            } catch (RuntimeException e) {
                log.warn("Failed to decrypt stored integration secret in system_settings: {}", e.getMessage());
                return null;
            }
        }
        return stored.trim();
    }

    private static List<String> parseDomains(String rawOverride, List<String> fallback) {
        if (hasText(rawOverride)) {
            List<String> parsed = Arrays.stream(rawOverride.split("[,\\s]+"))
                    .map(v -> v.trim().toLowerCase(Locale.ROOT))
                    .filter(v -> !v.isEmpty())
                    .distinct()
                    .toList();
            if (!parsed.isEmpty()) return parsed;
        }
        if (fallback == null) return List.of();
        return fallback.stream()
                .map(v -> v == null ? "" : v.trim().toLowerCase(Locale.ROOT))
                .filter(v -> !v.isEmpty())
                .distinct()
                .toList();
    }

    private static String firstText(String... candidates) {
        for (String c : candidates) {
            if (hasText(c)) return c.trim();
        }
        return "";
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
