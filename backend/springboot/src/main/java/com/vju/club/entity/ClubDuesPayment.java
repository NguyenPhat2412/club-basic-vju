package com.vju.club.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "club_dues_payments")
@Getter
@Setter
public class ClubDuesPayment extends TimestampedEntity {
    public static final String STATUS_UNPAID = "UNPAID";
    public static final String STATUS_PAID = "PAID";

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cycle_id", nullable = false, updatable = false)
    private ClubDuesCycle cycle;

    @Column(name = "club_id", nullable = false, updatable = false)
    private UUID clubId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false, updatable = false)
    private Membership membership;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @Column(nullable = false)
    private long amount;

    @Column(nullable = false, length = 24)
    private String status = STATUS_UNPAID;

    @Column(name = "paid_at")
    private OffsetDateTime paidAt;

    @Column(name = "marked_by")
    private UUID markedBy;

    @Column(name = "finance_transaction_id")
    private UUID financeTransactionId;

    @Column(name = "reminded_at")
    private OffsetDateTime remindedAt;
}
