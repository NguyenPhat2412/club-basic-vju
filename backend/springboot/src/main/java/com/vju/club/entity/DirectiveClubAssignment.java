package com.vju.club.entity;

import com.vju.club.enums.DirectiveAssignmentStatus;
import com.vju.club.enums.DirectiveEvaluationRating;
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
import java.util.UUID;

@Entity
@Table(name = "directive_club_assignments")
@Getter
@Setter
public class DirectiveClubAssignment extends TimestampedEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "directive_id", nullable = false)
    private YouthUnionDirective directive;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "club_id", nullable = false)
    private Club club;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private DirectiveAssignmentStatus status = DirectiveAssignmentStatus.ASSIGNED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "linked_event_id")
    private Event linkedEvent;

    @Column(name = "club_note", length = 1000)
    private String clubNote;

    @Column(name = "report_summary", columnDefinition = "TEXT")
    private String reportSummary;

    @Column(name = "report_url", length = 500)
    private String reportUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "evaluation_rating", length = 24)
    private DirectiveEvaluationRating evaluationRating;

    @Column(name = "evaluation_score")
    private Short evaluationScore;

    @Column(name = "evaluation_note", length = 1000)
    private String evaluationNote;

    @Column(name = "responded_by")
    private UUID respondedBy;

    @Column(name = "responded_at")
    private OffsetDateTime respondedAt;

    @Column(name = "submitted_at")
    private OffsetDateTime submittedAt;

    @Column(name = "evaluated_by")
    private UUID evaluatedBy;

    @Column(name = "evaluated_at")
    private OffsetDateTime evaluatedAt;
}
