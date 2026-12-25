package com.vju.club.entity;

import lombok.Setter;
import lombok.Getter;
import com.vju.club.enums.ClubApplicationStatus;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "club_applications")
@Getter
@Setter
public class ClubApplication extends TimestampedEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "applicant_id", nullable = false)
    private User applicant;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "club_id", nullable = false)
    private Club club;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "form_id")
    private ClubApplicationForm form;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "preferred_department_id")
    private Department preferredDepartment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "secondary_department_id")
    private Department secondaryDepartment;

    @Column(name = "applicant_phone", length = 30)
    private String applicantPhone;

    @Column(name = "faculty_major", length = 150)
    private String facultyMajor;

    @Column(name = "academic_year", length = 50)
    private String academicYear;

    @Column(name = "gpa", length = 20)
    private String gpa;

    @Column(name = "social_portfolio_url", length = 500)
    private String socialPortfolioUrl;

    @Column(name = "self_introduction", length = 2000)
    private String selfIntroduction;

    @Column(name = "skills_experience", length = 2000)
    private String skillsExperience;

    @Column(name = "availability", length = 500)
    private String availability;

    @Column(nullable = false, length = 2000)
    private String message;

    @Column(name = "custom_answers", nullable = false, columnDefinition = "TEXT")
    private String customAnswers = "{}";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ClubApplicationStatus status = ClubApplicationStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private OffsetDateTime reviewedAt;

    @Column(name = "review_note", length = 1000)
    private String reviewNote;

    @Column(name = "internal_note", length = 1000)
    private String internalNote;

    @Column(name = "cancelled_at")
    private OffsetDateTime cancelledAt;

    @Column(name = "interview_at")
    private OffsetDateTime interviewAt;

    @Column(name = "interview_location", length = 500)
    private String interviewLocation;

    @Column(name = "interview_note", length = 1000)
    private String interviewNote;

    @Column(name = "interview_reminder_sent_at")
    private OffsetDateTime interviewReminderSentAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "interview_rsvp_status", length = 24)
    private com.vju.club.enums.InterviewRsvpStatus interviewRsvpStatus;

    @Column(name = "interview_rsvp_note", length = 500)
    private String interviewRsvpNote;

    @Column(name = "interview_rsvp_at")
    private OffsetDateTime interviewRsvpAt;

    @Column(name = "interview_score_motivation")
    private Short interviewScoreMotivation;

    @Column(name = "interview_score_skills")
    private Short interviewScoreSkills;

    @Column(name = "interview_score_fit")
    private Short interviewScoreFit;

    @Column(name = "interview_evaluation_note", length = 1000)
    private String interviewEvaluationNote;

    @Column(name = "interview_evaluated_at")
    private OffsetDateTime interviewEvaluatedAt;

    @Column(name = "interview_evaluated_by")
    private UUID interviewEvaluatedBy;

    @Version
    @Column(nullable = false)
    private long version;
}
