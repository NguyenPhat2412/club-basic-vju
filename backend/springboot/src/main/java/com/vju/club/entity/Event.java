package com.vju.club.entity;

import com.vju.club.enums.CampusZone;
import com.vju.club.enums.EventActivityTier;
import com.vju.club.enums.EventPlanCategory;
import com.vju.club.enums.EventScale;
import com.vju.club.enums.EventStatus;
import com.vju.club.enums.EventType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "events")
@Getter
@Setter
public class Event extends TimestampedEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "club_id", nullable = false, updatable = false)
    private Club club;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 4000)
    private String description;

    @Column(name = "event_type", nullable = false, length = 64)
    private String eventType = EventType.CLUB_EVENT.name();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_type_id")
    private ClubActivityType activityType;

    public void setEventType(String eventType) {
        this.eventType = eventType == null || eventType.isBlank() ? EventType.CLUB_EVENT.name() : eventType.strip();
    }

    public void setEventType(EventType eventType) {
        this.eventType = eventType == null ? EventType.CLUB_EVENT.name() : eventType.name();
    }

    @Column(length = 300)
    private String location;

    @Column(name = "start_time")
    private OffsetDateTime startTime;

    @Column(name = "end_time")
    private OffsetDateTime endTime;

    @Column(name = "registration_deadline")
    private OffsetDateTime registrationDeadline;

    @Column(name = "allow_ctv", nullable = false)
    private boolean allowCtv;

    @Column(name = "allow_public_attendees", nullable = false)
    private boolean allowPublicAttendees;

    @Column(name = "requires_submission", nullable = false)
    private boolean requiresSubmission;

    @Column(name = "max_participants")
    private Integer maxParticipants;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private EventStatus status = EventStatus.DRAFT;

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "academic_term", length = 16)
    private String academicTerm;

    @Column(name = "academic_year", length = 16)
    private String academicYear;

    @Enumerated(EnumType.STRING)
    @Column(name = "plan_category", nullable = false, length = 24)
    private EventPlanCategory planCategory = EventPlanCategory.GENERAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "activity_tier", length = 16)
    private EventActivityTier activityTier;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_scale", nullable = false, length = 16)
    private EventScale eventScale = EventScale.CAMPUS;

    @Enumerated(EnumType.STRING)
    @Column(name = "campus_zone", length = 16)
    private CampusZone campusZone;

    @Column(name = "tentative_time_label", length = 160)
    private String tentativeTimeLabel;

    @Column(name = "duration_label", length = 80)
    private String durationLabel;

    @Column(name = "requested_budget_vnd")
    private Long requestedBudgetVnd;

    @Column(name = "external_co_hosts", length = 300)
    private String externalCoHosts;

    @Column(name = "plan_document_url", length = 500)
    private String planDocumentUrl;

    @Column(name = "budget_document_url", length = 500)
    private String budgetDocumentUrl;

    @Column(name = "post_report_url", length = 500)
    private String postReportUrl;

    @Column(name = "plan_notes", length = 1000)
    private String planNotes;

    @Column(name = "attendance_locked_at")
    private OffsetDateTime attendanceLockedAt;

    @Column(name = "attendance_locked_by")
    private UUID attendanceLockedBy;

    @Column(name = "attendance_signature_sha256", length = 64)
    private String attendanceSignatureSha256;

    @Column(name = "certificate_template_url", length = 500)
    private String certificateTemplateUrl;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_event_id")
    private Event parentEvent;

    @Column(name = "booth_code", length = 32)
    private String boothCode;

    @Column(name = "venue_map_url", length = 500)
    private String venueMapUrl;

    @Column(name = "facebook_post_url", length = 500)
    private String facebookPostUrl;

    @Column(name = "recap_album_url", length = 500)
    private String recapAlbumUrl;

    @Column(name = "allow_shuttle_bus", nullable = false)
    private boolean allowShuttleBus;

    @Column(name = "approval_note", length = 1000)
    private String approvalNote;

    @Column(name = "submitted_for_approval_at")
    private OffsetDateTime submittedForApprovalAt;

    @Column(name = "submitted_for_approval_by")
    private UUID submittedForApprovalBy;

    @Column(name = "approved_by")
    private UUID approvedBy;

    @Column(name = "approved_at")
    private OffsetDateTime approvedAt;

    @Column(name = "training_points", precision = 4, scale = 1)
    private java.math.BigDecimal trainingPoints;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 24)
    private com.vju.club.enums.EventSourceType sourceType = com.vju.club.enums.EventSourceType.CLUB_INITIATIVE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "directive_id")
    private YouthUnionDirective directive;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "event_co_hosts",
            joinColumns = @JoinColumn(name = "event_id"),
            inverseJoinColumns = @JoinColumn(name = "club_id")
    )
    @org.hibernate.annotations.BatchSize(size = 50)
    private Set<Club> coHosts = new LinkedHashSet<>();
}
