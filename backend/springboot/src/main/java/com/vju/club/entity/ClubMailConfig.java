package com.vju.club.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "club_mail_configs")
@Getter
@Setter
public class ClubMailConfig extends TimestampedEntity {
    public static final String MODE_SYSTEM_FALLBACK = "SYSTEM_FALLBACK";
    public static final String MODE_CLUB_SMTP = "CLUB_SMTP";

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "club_id", nullable = false, unique = true)
    private Club club;

    @Column(name = "transport_mode", nullable = false, length = 24)
    private String transportMode = MODE_SYSTEM_FALLBACK;

    @Column(name = "from_name", length = 120)
    private String fromName;

    @Column(name = "reply_to_email", length = 320)
    private String replyToEmail;

    @Column(name = "signature_text", length = 500)
    private String signatureText;

    @Column(name = "accent_tone", nullable = false, length = 24)
    private String accentTone = "CRIMSON";

    @Column(name = "show_club_logo", nullable = false)
    private boolean showClubLogo = true;

    @Column(name = "smtp_host", length = 255)
    private String smtpHost;

    @Column(name = "smtp_port", nullable = false)
    private int smtpPort = 587;

    @Column(name = "smtp_username", length = 320)
    private String smtpUsername;

    @Column(name = "smtp_password_encrypted", columnDefinition = "TEXT")
    private String smtpPasswordEncrypted;

    @Column(name = "smtp_from_email", length = 320)
    private String smtpFromEmail;

    @Column(name = "smtp_start_tls", nullable = false)
    private boolean smtpStartTls = true;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;
}
