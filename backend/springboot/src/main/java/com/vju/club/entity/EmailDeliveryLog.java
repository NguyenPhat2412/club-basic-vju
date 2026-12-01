package com.vju.club.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "email_delivery_logs")
@Getter
@Setter
public class EmailDeliveryLog extends TimestampedEntity {
    public static final String SOURCE_SYSTEM_SMTP = "SYSTEM_SMTP";
    public static final String SOURCE_CLUB_SMTP = "CLUB_SMTP";

    public static final String STATUS_QUEUED = "QUEUED";
    public static final String STATUS_SENT = "SENT";
    public static final String STATUS_FAILED = "FAILED";
    public static final String STATUS_SKIPPED = "SKIPPED";

    @Column(name = "club_id")
    private UUID clubId;

    @Column(name = "template_key", nullable = false, length = 64)
    private String templateKey;

    @Column(name = "recipient_user_id")
    private UUID recipientUserId;

    @Column(name = "recipient_email", nullable = false, length = 320)
    private String recipientEmail;

    @Column(name = "recipient_name", length = 160)
    private String recipientName;

    @Column(name = "subject", nullable = false, length = 255)
    private String subject;

    @Column(name = "transport_source", nullable = false, length = 24)
    private String transportSource = SOURCE_SYSTEM_SMTP;

    @Column(name = "status", nullable = false, length = 20)
    private String status = STATUS_QUEUED;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "retry_count", nullable = false)
    private int retryCount = 0;

    @Column(name = "variables_json", columnDefinition = "TEXT")
    private String variablesJson;

    @Column(name = "sent_at")
    private OffsetDateTime sentAt;
}
