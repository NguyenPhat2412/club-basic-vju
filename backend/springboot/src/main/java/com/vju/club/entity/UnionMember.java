package com.vju.club.entity;

import com.vju.club.enums.UnionBookStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "union_members")
@Getter
@Setter
public class UnionMember extends TimestampedEntity {
    @Column(name = "student_code", nullable = false, updatable = false, length = 50)
    private String studentCode;

    @Column(name = "full_name", nullable = false, length = 200)
    private String fullName;

    @Column(nullable = false, length = 30)
    private String cohort;

    @Column(nullable = false, length = 120)
    private String branch;

    @Enumerated(EnumType.STRING)
    @Column(name = "book_status", nullable = false, length = 16)
    private UnionBookStatus bookStatus = UnionBookStatus.NOT_SUBMITTED;
}
