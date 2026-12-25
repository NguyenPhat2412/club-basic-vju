package com.vju.club.service.mail;

import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Renders responsive, Gmail/Outlook-compatible HTML and plain-text emails from structured templates.
 * All dynamic placeholders are HTML-escaped to prevent injection.
 */
public final class MailTemplateRenderer {
    private static final Pattern PLACEHOLDER_PATTERN = Pattern.compile("\\{\\{\\s*([a-zA-Z0-9_]+)\\s*\\}\\}");

    public record RenderedMail(String subject, String plainText, String html) {
    }

    public record TemplateContent(
            String subjectTemplate,
            String badgeLabel,
            String headingTemplate,
            String greetingTemplate,
            String bodyTemplate,
            String ctaLabel,
            String ctaUrlTemplate,
            String footerNote) {
    }

    public record BrandProfile(
            String brandName,
            String accentTone,
            String clubLogoUrl,
            String signatureText) {
    }

    private record AccentPalette(String primary, String softBg, String border) {
    }

    private MailTemplateRenderer() {
    }

    public static RenderedMail render(
            MailTemplateCatalog.TemplateDefinition def,
            TemplateContent content,
            BrandProfile brand,
            Map<String, String> variables) {
        Map<String, String> vars = variables == null ? Map.of() : variables;
        AccentPalette accent = resolveAccent(brand == null ? null : brand.accentTone());
        String brandName = firstNonBlank(brand == null ? null : brand.brandName(), "VJU CLUBHUB");
        String signature = brand == null ? null : blankToNull(brand.signatureText());
        String safeLogoUrl = sanitizeHttpUrl(brand == null ? null : brand.clubLogoUrl());

        String subject = interpolate(firstNonBlank(content.subjectTemplate(), def.defaultSubject()), vars);
        String badge = interpolate(firstNonBlank(content.badgeLabel(), def.defaultBadge()), vars);
        String heading = interpolate(firstNonBlank(content.headingTemplate(), def.defaultHeading()), vars);
        String greeting = interpolate(firstNonBlank(content.greetingTemplate(), def.defaultGreeting()), vars);
        String body = interpolate(firstNonBlank(content.bodyTemplate(), def.defaultBody()), vars);
        String ctaLabel = interpolate(nonNull(content.ctaLabel()), vars);
        String ctaUrl = sanitizeHttpUrl(interpolate(nonNull(content.ctaUrlTemplate()), vars));
        String footerNote = interpolate(firstNonBlank(content.footerNote(), def.defaultFooterNote()), vars);

        String variantCardHtml = buildVariantCardHtml(def.layoutVariant(), vars, accent);
        String variantCardText = buildVariantCardText(def.layoutVariant(), vars);

        String plainText = buildPlainText(brandName, badge, greeting, heading, body, variantCardText, ctaLabel, ctaUrl, signature, footerNote);
        String html = buildHtml(subject, brandName, safeLogoUrl, badge, heading, greeting, body, variantCardHtml, ctaLabel, ctaUrl, signature, footerNote, accent);
        return new RenderedMail(subject, plainText, html);
    }

    private static String buildVariantCardHtml(
            MailTemplateCatalog.LayoutVariant variant,
            Map<String, String> vars,
            AccentPalette accent) {
        return switch (variant) {
            case OTP -> {
                String otp = formatOtp(vars.getOrDefault("otpCode", ""));
                if (otp.isBlank()) yield "";
                String ctx = blankToNull(vars.get("actionContext"));
                String ctxHtml = ctx == null ? "" :
                        "<p style=\"margin:0 0 8px 0;font-size:12px;color:#475569;\">Thao tác: <strong style=\"color:#0F172A;\">"
                                + escapeHtml(ctx) + "</strong></p>";
                yield """
                        <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:%s;border:1px solid %s;border-radius:10px;margin:0 0 16px 0;">
                          <tr>
                            <td align="center" style="padding:16px 14px;">
                              %s
                              <p style="margin:0;font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:30px;line-height:1.15;font-weight:800;letter-spacing:6px;color:%s;">
                                %s
                              </p>
                            </td>
                          </tr>
                        </table>
                        """.formatted(accent.softBg(), accent.border(), ctxHtml, accent.primary(), escapeHtml(otp));
            }
            case INTERVIEW -> {
                String card = buildKeyValueCardHtml(
                        "Thông tin lịch phỏng vấn",
                        new String[][]{
                                {"Thời gian", vars.get("interviewTime")},
                                {"Địa điểm / Link", vars.get("interviewLocation")},
                                {"Lưu ý", vars.get("interviewNote")}
                        },
                        accent);
                String calUrl = sanitizeHttpUrl(vars.get("calendarUrl"));
                if (calUrl == null) yield card;
                yield card + """
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
                          <tr>
                            <td>
                              <a href="%s" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 14px;font-size:12px;font-weight:700;color:%s;background-color:%s;border:1px solid %s;border-radius:8px;text-decoration:none;">
                                + Thêm vào Google Calendar
                              </a>
                            </td>
                          </tr>
                        </table>
                        """.formatted(escapeHtml(calUrl), accent.primary(), accent.softBg(), accent.border());
            }
            case EVENT -> buildKeyValueCardHtml(
                    "Chi tiết sự kiện",
                    new String[][]{
                            {"Sự kiện", vars.get("eventTitle")},
                            {"Thời gian", vars.get("eventTime")},
                            {"Địa điểm", vars.get("eventLocation")}
                    },
                    accent);
            case CERTIFICATE -> {
                String code = blankToNull(vars.get("certificateCode"));
                String eventTitle = blankToNull(vars.get("eventTitle"));
                if (code == null && eventTitle == null) yield "";
                yield """
                        <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:%s;border:1px solid %s;border-radius:10px;margin:0 0 16px 0;">
                          <tr>
                            <td style="padding:14px 16px;">
                              <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:%s;">
                                Mã chứng nhận điện tử
                              </p>
                              <p style="margin:0 0 6px 0;font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:18px;font-weight:800;color:#0F172A;">
                                %s
                              </p>
                              %s
                            </td>
                          </tr>
                        </table>
                        """.formatted(
                        accent.softBg(),
                        accent.border(),
                        accent.primary(),
                        escapeHtml(code == null ? "—" : code),
                        eventTitle == null ? "" : "<p style=\"margin:0;font-size:12px;color:#475569;\">Sự kiện: <strong style=\"color:#0F172A;\">" + escapeHtml(eventTitle) + "</strong></p>");
            }
            case TASK -> buildKeyValueCardHtml(
                    "Thông tin công việc",
                    new String[][]{
                            {"Nhiệm vụ", vars.get("taskTitle")},
                            {"Hạn chót", vars.get("taskDeadline")},
                            {"Trạng thái", vars.get("taskStatus")}
                    },
                    accent);
            case STANDARD -> "";
        };
    }

    private static String buildKeyValueCardHtml(String cardTitle, String[][] rows, AccentPalette accent) {
        StringBuilder rowsHtml = new StringBuilder();
        for (String[] row : rows) {
            if (row[1] == null || row[1].isBlank()) continue;
            rowsHtml.append("<tr>")
                    .append("<td style=\"padding:4px 0;font-size:12px;color:#64748B;width:118px;vertical-align:top;\">")
                    .append(escapeHtml(row[0]))
                    .append("</td>")
                    .append("<td style=\"padding:4px 0;font-size:13px;font-weight:600;color:#0F172A;vertical-align:top;\">")
                    .append(escapeHtml(row[1].trim()))
                    .append("</td>")
                    .append("</tr>");
        }
        if (rowsHtml.isEmpty()) {
            return "";
        }
        return """
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-left:3px solid %s;border-radius:10px;margin:0 0 16px 0;">
                  <tr>
                    <td style="padding:12px 14px;">
                      <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:%s;">
                        %s
                      </p>
                      <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0">
                        %s
                      </table>
                    </td>
                  </tr>
                </table>
                """.formatted(accent.primary(), accent.primary(), escapeHtml(cardTitle), rowsHtml);
    }

    private static String buildVariantCardText(MailTemplateCatalog.LayoutVariant variant, Map<String, String> vars) {
        return switch (variant) {
            case OTP -> {
                String otp = blankToNull(vars.get("otpCode"));
                yield otp == null ? "" : "Ma OTP: " + otp;
            }
            case INTERVIEW -> joinNonBlankLines(
                    prefixIfPresent("Thoi gian: ", vars.get("interviewTime")),
                    prefixIfPresent("Dia diem / Link: ", vars.get("interviewLocation")),
                    prefixIfPresent("Luu y: ", vars.get("interviewNote")),
                    prefixIfPresent("Google Calendar: ", sanitizeHttpUrl(vars.get("calendarUrl"))));
            case EVENT -> joinNonBlankLines(
                    prefixIfPresent("Su kien: ", vars.get("eventTitle")),
                    prefixIfPresent("Thoi gian: ", vars.get("eventTime")),
                    prefixIfPresent("Dia diem: ", vars.get("eventLocation")));
            case CERTIFICATE -> joinNonBlankLines(
                    prefixIfPresent("Ma chung nhan: ", vars.get("certificateCode")),
                    prefixIfPresent("Su kien: ", vars.get("eventTitle")));
            case TASK -> joinNonBlankLines(
                    prefixIfPresent("Cong viec: ", vars.get("taskTitle")),
                    prefixIfPresent("Han chot: ", vars.get("taskDeadline")),
                    prefixIfPresent("Trang thai: ", vars.get("taskStatus")));
            case STANDARD -> "";
        };
    }

    private static String buildHtml(
            String subject,
            String brandName,
            String logoUrl,
            String badge,
            String heading,
            String greeting,
            String body,
            String variantCardHtml,
            String ctaLabel,
            String ctaUrl,
            String signature,
            String footerNote,
            AccentPalette accent) {
        String logoHtml = logoUrl == null ? "" :
                "<img src=\"" + escapeHtml(logoUrl) + "\" alt=\"" + escapeHtml(brandName)
                        + "\" width=\"28\" height=\"28\" style=\"display:inline-block;vertical-align:middle;border-radius:6px;margin-right:8px;object-fit:cover;\" />";
        String badgeHtml = (badge == null || badge.isBlank()) ? "" :
                "<span style=\"display:inline-block;background-color:" + accent.softBg() + ";border:1px solid " + accent.border()
                        + ";border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;color:" + accent.primary() + ";\">"
                        + escapeHtml(badge) + "</span>";
        String greetingHtml = (greeting == null || greeting.isBlank()) ? "" :
                "<p style=\"margin:0 0 12px 0;font-size:13px;line-height:1.55;color:#334155;\">" + escapeHtml(greeting) + "</p>";
        String bodyHtml = escapeHtml(body).replace("\r\n", "\n").replace("\n", "<br />");
        String ctaHtml = (ctaLabel != null && !ctaLabel.isBlank() && ctaUrl != null)
                ? """
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;">
                    <tr>
                      <td style="background-color:%s;border-radius:8px;">
                        <a href="%s" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;font-size:13px;font-weight:700;color:#FFFFFF;text-decoration:none;">
                          %s
                        </a>
                      </td>
                    </tr>
                  </table>
                  """.formatted(accent.primary(), escapeHtml(ctaUrl), escapeHtml(ctaLabel))
                : "";
        String signatureHtml = signature == null ? "" :
                "<p style=\"margin:12px 0 0 0;padding-top:10px;border-top:1px solid #F1F5F9;font-size:12px;line-height:1.55;color:#475569;\">"
                        + escapeHtml(signature).replace("\r\n", "\n").replace("\n", "<br />") + "</p>";

        return """
                <!DOCTYPE html>
                <html lang="vi">
                <head>
                  <meta charset="UTF-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                  <title>%s</title>
                </head>
                <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
                  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;padding:24px 12px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
                          <tr>
                            <td style="height:4px;background-color:%s;font-size:0;line-height:0;">&nbsp;</td>
                          </tr>
                          <tr>
                            <td style="padding:22px 24px;">
                              <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px 0;">
                                <tr>
                                  <td style="vertical-align:middle;">
                                    %s<span style="font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:%s;vertical-align:middle;">%s</span>
                                  </td>
                                  <td align="right" style="vertical-align:middle;">
                                    %s
                                  </td>
                                </tr>
                              </table>
                              <h1 style="margin:4px 0 14px 0;font-size:19px;line-height:1.35;font-weight:800;color:#0F172A;">
                                %s
                              </h1>
                              %s
                              <div style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:13px 15px;margin:0 0 16px 0;font-size:13.5px;line-height:1.65;color:#1E293B;">
                                %s
                              </div>
                              %s
                              %s
                              %s
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:12px 24px;background-color:#F8FAFC;border-top:1px solid #F1F5F9;font-size:11px;line-height:1.55;color:#64748B;">
                              %s
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                escapeHtml(subject),
                accent.primary(),
                logoHtml,
                accent.primary(),
                escapeHtml(brandName),
                badgeHtml,
                escapeHtml(heading),
                greetingHtml,
                bodyHtml,
                variantCardHtml,
                ctaHtml,
                signatureHtml,
                escapeHtml(firstNonBlank(footerNote, "VJU ClubHub · Trường Đại học Việt Nhật · ĐHQGHN")));
    }

    private static String buildPlainText(
            String brandName,
            String badge,
            String greeting,
            String heading,
            String body,
            String variantCardText,
            String ctaLabel,
            String ctaUrl,
            String signature,
            String footerNote) {
        StringBuilder sb = new StringBuilder();
        sb.append(brandName.toUpperCase(java.util.Locale.ROOT));
        if (badge != null && !badge.isBlank()) {
            sb.append(" · ").append(badge);
        }
        sb.append("\n\n");
        if (heading != null && !heading.isBlank()) {
            sb.append(heading).append("\n");
        }
        if (greeting != null && !greeting.isBlank()) {
            sb.append(greeting).append("\n\n");
        }
        if (body != null && !body.isBlank()) {
            sb.append(body).append("\n\n");
        }
        if (variantCardText != null && !variantCardText.isBlank()) {
            sb.append(variantCardText).append("\n\n");
        }
        if (ctaUrl != null && !ctaUrl.isBlank()) {
            sb.append(ctaLabel != null && !ctaLabel.isBlank() ? ctaLabel + ": " : "Chi tiet: ")
                    .append(ctaUrl).append("\n\n");
        }
        if (signature != null && !signature.isBlank()) {
            sb.append(signature).append("\n\n");
        }
        sb.append("-- ").append(firstNonBlank(footerNote, "VJU ClubHub · Truong Dai hoc Viet Nhat · DHQGHN"));
        return sb.toString();
    }

    public static String interpolate(String template, Map<String, String> variables) {
        if (template == null || template.isEmpty() || variables == null || variables.isEmpty()) {
            return template == null ? "" : template;
        }
        Matcher matcher = PLACEHOLDER_PATTERN.matcher(template);
        StringBuffer out = new StringBuffer(template.length() + 32);
        while (matcher.find()) {
            String key = matcher.group(1);
            String val = variables.getOrDefault(key, "");
            matcher.appendReplacement(out, Matcher.quoteReplacement(val == null ? "" : val));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static AccentPalette resolveAccent(String tone) {
        if (tone == null) {
            return new AccentPalette("#8E1F32", "#FFF1F2", "#FECDD3");
        }
        return switch (tone.trim().toUpperCase(java.util.Locale.ROOT)) {
            case "SLATE" -> new AccentPalette("#1E293B", "#F1F5F9", "#CBD5E1");
            case "EMERALD" -> new AccentPalette("#047857", "#ECFDF5", "#A7F3D0");
            case "AMBER" -> new AccentPalette("#B45309", "#FFFBEB", "#FDE68A");
            default -> new AccentPalette("#8E1F32", "#FFF1F2", "#FECDD3");
        };
    }

    private static String formatOtp(String raw) {
        String trimmed = raw == null ? "" : raw.trim();
        if (trimmed.length() == 6 && trimmed.chars().allMatch(Character::isDigit)) {
            return trimmed.substring(0, 3) + " " + trimmed.substring(3);
        }
        return trimmed;
    }

    private static String sanitizeHttpUrl(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        String trimmed = url.trim();
        if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
            return trimmed;
        }
        return null;
    }

    private static String prefixIfPresent(String prefix, String value) {
        return (value == null || value.isBlank()) ? "" : prefix + value.trim();
    }

    private static String joinNonBlankLines(String... lines) {
        StringBuilder sb = new StringBuilder();
        for (String line : lines) {
            if (line == null || line.isBlank()) continue;
            if (!sb.isEmpty()) sb.append('\n');
            sb.append(line);
        }
        return sb.toString();
    }

    private static String nonNull(String value) {
        return value == null ? "" : value;
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private static String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c.trim();
            }
        }
        return "";
    }

    public static String escapeHtml(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        StringBuilder out = new StringBuilder(value.length() + 16);
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&#39;");
                default -> out.append(c);
            }
        }
        return out.toString();
    }
}
