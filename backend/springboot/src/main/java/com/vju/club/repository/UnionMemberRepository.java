package com.vju.club.repository;

import com.vju.club.entity.UnionMember;
import com.vju.club.enums.UnionBookStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UnionMemberRepository extends JpaRepository<UnionMember, UUID> {
    /** Empty strings mean "no filter". */
    @Query("""
            SELECT m FROM UnionMember m
            WHERE (:cohort = '' OR m.cohort = :cohort)
              AND (:branch = '' OR m.branch = :branch)
              AND m.bookStatus IN :statuses
              AND (:search = '' OR lower(m.fullName) LIKE concat('%', :search, '%')
                   OR lower(m.studentCode) LIKE concat('%', :search, '%'))
            """)
    Page<UnionMember> search(@Param("search") String search, @Param("cohort") String cohort,
                             @Param("branch") String branch, @Param("statuses") Collection<UnionBookStatus> statuses,
                             Pageable page);

    List<UnionMember> findByStudentCodeIn(Collection<String> studentCodes);

    Optional<UnionMember> findByStudentCode(String studentCode);

    @Query("SELECT DISTINCT m.cohort FROM UnionMember m ORDER BY m.cohort")
    List<String> findCohorts();

    @Query("SELECT DISTINCT m.branch FROM UnionMember m ORDER BY m.branch")
    List<String> findBranches();
}
