package com.vju.club.entity;

import com.vju.club.enums.DepartmentStatus;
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

@Entity
@Table(name = "club_activity_types")
@Getter
@Setter
public class ClubActivityType extends TimestampedEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "club_id", nullable = false, updatable = false)
    private Club club;

    @Column(nullable = false, length = 64)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(name = "allow_member_walk_in_attendance", nullable = false)
    private boolean allowMemberWalkInAttendance;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private DepartmentStatus status = DepartmentStatus.ACTIVE;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;
}
