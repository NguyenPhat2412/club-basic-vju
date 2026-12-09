package com.vju.club.entity;

import com.vju.club.enums.DirectiveStatus;
import com.vju.club.enums.EventSourceType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;

@Entity
@Table(name = "youth_union_directives")
@Getter
@Setter
public class YouthUnionDirective extends TimestampedEntity {

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 24)
    private EventSourceType sourceType = EventSourceType.VJU_ANNUAL;

    @Column(name = "external_ref_no", length = 64)
    private String externalRefNo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_department_id")
    private Department ownerDepartment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_user_id", nullable = false)
    private User ownerUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "campaign_event_id")
    private Event campaignEvent;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "attachment_document_id")
    private Document attachmentDocument;

    @Column(name = "academic_term", length = 16)
    private String academicTerm;

    @Column(name = "due_at", nullable = false)
    private OffsetDateTime dueAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private DirectiveStatus status = DirectiveStatus.DRAFT;

    @Column(name = "reminder_sent_at")
    private OffsetDateTime reminderSentAt;
}
