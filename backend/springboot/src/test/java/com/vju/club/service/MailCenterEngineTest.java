package com.vju.club.service;

import com.vju.club.entity.Club;
import com.vju.club.entity.ClubMailConfig;
import com.vju.club.entity.EmailDeliveryLog;
import com.vju.club.entity.EmailTemplate;
import com.vju.club.entity.SystemSettings;
import com.vju.club.repository.ClubMailConfigRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.SystemSettingsRepository;
import com.vju.club.service.mail.MailTemplateCatalog;
import com.vju.club.service.mail.MailTemplateRenderer;
import com.vju.club.service.mail.MailTransportResolver;
import org.junit.jupiter.api.Test;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class MailCenterEngineTest {

    @Test
    void catalogHasDistinctSystemAndClubScopes() {
        assertThat(MailTemplateCatalog.all()).hasSize(15);
        assertThat(MailTemplateCatalog.byScope(EmailTemplate.SCOPE_SYSTEM)).hasSize(5);
        assertThat(MailTemplateCatalog.byScope(EmailTemplate.SCOPE_CLUB)).hasSize(10);
        assertThat(MailTemplateCatalog.find(MailTemplateCatalog.CLUB_MEMBER_INVITATION)).isPresent();
        assertThat(MailTemplateCatalog.find(MailTemplateCatalog.AUTH_PASSWORD_RESET_OTP))
                .get().extracting(MailTemplateCatalog.TemplateDefinition::sensitive).isEqualTo(true);
        assertThat(MailTemplateCatalog.find(MailTemplateCatalog.CLUB_INTERVIEW_INVITE))
                .get().extracting(MailTemplateCatalog.TemplateDefinition::layoutVariant)
                .isEqualTo(MailTemplateCatalog.LayoutVariant.INTERVIEW);
    }

    @Test
    void rendererEscapesHtmlAndRendersInterviewVariantWithClubBranding() {
        var def = MailTemplateCatalog.find(MailTemplateCatalog.CLUB_INTERVIEW_INVITE).orElseThrow();
        var content = new MailTemplateRenderer.TemplateContent(
                def.defaultSubject(), def.defaultBadge(), def.defaultHeading(),
                def.defaultGreeting(), def.defaultBody(), def.defaultCtaLabel(),
                def.defaultCtaUrl(), def.defaultFooterNote());
        var brand = new MailTemplateRenderer.BrandProfile(
                "VJU Academic Club", "EMERALD", "https://clubhub.vju.ac.vn/logo.png", "Ban Chủ nhiệm VAC");

        var rendered = MailTemplateRenderer.render(def, content, brand, Map.of(
                "fullName", "<script>alert(1)</script>Minh Anh",
                "clubName", "VJU Academic Club",
                "interviewTime", "18:30 · 04/12/2026",
                "interviewLocation", "Phòng 305 Mỹ Đình",
                "interviewNote", "Mang thẻ SV",
                "message", "Hẹn gặp bạn!",
                "actionUrl", "https://clubhub.vju.ac.vn/applications"
        ));

        assertThat(rendered.subject()).contains("VJU Academic Club");
        assertThat(rendered.html())
                .doesNotContain("<script>")
                .contains("&lt;script&gt;alert(1)&lt;/script&gt;Minh Anh")
                .contains("Thông tin lịch phỏng vấn")
                .contains("Phòng 305 Mỹ Đình")
                .contains("#047857")
                .contains("Ban Chủ nhiệm VAC");
        assertThat(rendered.plainText()).contains("Phòng 305 Mỹ Đình");
    }

    @Test
    void transportResolverFallsBackToSystemWithClubReplyToAndSwitchesToClubSmtp() {
        SystemSettingsRepository settingsRepo = mock(SystemSettingsRepository.class);
        ClubMailConfigRepository clubConfigRepo = mock(ClubMailConfigRepository.class);
        ClubRepository clubRepo = mock(ClubRepository.class);

        SystemSettings sys = new SystemSettings();
        sys.setSmtpHost("smtp.vju.ac.vn");
        sys.setSmtpPort(587);
        sys.setSmtpFromEmail("noreply@vju.ac.vn");
        sys.setSmtpFromName("VJU ClubHub");
        when(settingsRepo.findSingleton()).thenReturn(Optional.of(sys));

        UUID clubId = UUID.randomUUID();
        Club club = new Club();
        club.setId(clubId);
        club.setName("CLB Robot VJU");
        club.setContactEmail("robot@vju.ac.vn");
        when(clubRepo.findById(clubId)).thenReturn(Optional.of(club));
        when(clubConfigRepo.findByClub_Id(clubId)).thenReturn(Optional.empty());

        MailTransportResolver resolver = new MailTransportResolver(settingsRepo, clubConfigRepo, clubRepo);
        var fallback = resolver.resolveForClub(clubId);
        assertThat(fallback.transportSource()).isEqualTo(EmailDeliveryLog.SOURCE_SYSTEM_SMTP);
        assertThat(fallback.host()).isEqualTo("smtp.vju.ac.vn");
        assertThat(fallback.fromName()).isEqualTo("CLB Robot VJU");
        assertThat(fallback.replyToEmail()).isEqualTo("robot@vju.ac.vn");

        ClubMailConfig custom = new ClubMailConfig();
        custom.setClub(club);
        custom.setTransportMode(ClubMailConfig.MODE_CLUB_SMTP);
        custom.setSmtpHost("smtp.gmail.com");
        custom.setSmtpPort(587);
        custom.setSmtpUsername("robot.vju@gmail.com");
        custom.setSmtpFromEmail("robot.vju@gmail.com");
        custom.setFromName("Ban Truyền Thông Robot");
        custom.setReplyToEmail("contact.robot@gmail.com");
        when(clubConfigRepo.findByClub_Id(clubId)).thenReturn(Optional.of(custom));

        var clubSmtp = resolver.resolveForClub(clubId);
        assertThat(clubSmtp.transportSource()).isEqualTo(EmailDeliveryLog.SOURCE_CLUB_SMTP);
        assertThat(clubSmtp.host()).isEqualTo("smtp.gmail.com");
        assertThat(clubSmtp.fromName()).isEqualTo("Ban Truyền Thông Robot");
        assertThat(clubSmtp.replyToEmail()).isEqualTo("contact.robot@gmail.com");
    }
}
