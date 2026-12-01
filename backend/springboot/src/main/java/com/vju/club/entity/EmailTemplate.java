package com.vju.club.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "email_templates")
@Getter
@Setter
public class EmailTemplate extends TimestampedEntity {
    public static final String SCOPE_SYSTEM = "SYSTEM";
    public static final String SCOPE_CLUB = "CLUB";

    @Column(name = "scope", nullable = false, length = 16)
    private String scope;

    @Column(name = "club_id")
    private UUID clubId;

    @Column(name = "template_key", nullable = false, length = 64)
    private String templateKey;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    @Column(name = "subject_template", nullable = false, length = 255)
    private String subjectTemplate;

    @Column(name = "badge_label", length = 80)
    private String badgeLabel;

    @Column(name = "heading_template", nullable = false, length = 200)
    private String headingTemplate;

    @Column(name = "greeting_template", length = 200)
    private String greetingTemplate;

    @Column(name = "body_template", nullable = false, columnDefinition = "TEXT")
    private String bodyTemplate;

    @Column(name = "cta_label", length = 80)
    private String ctaLabel;

    @Column(name = "cta_url_template", length = 500)
    private String ctaUrlTemplate;

    @Column(name = "footer_note", length = 400)
    private String footerNote;
}
