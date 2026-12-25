package com.vju.club.service.impl;

import com.vju.club.common.CertificateConstants;
import com.vju.club.common.MembershipConstants;
import com.vju.club.common.OffsetLimitRequest;
import com.vju.club.dto.UnionMemberDtos.ImportUnionMemberError;
import com.vju.club.dto.UnionMemberDtos.ImportUnionMembersRequest;
import com.vju.club.dto.UnionMemberDtos.ImportUnionMembersResponse;
import com.vju.club.dto.UnionMemberDtos.UnionMemberListResponse;
import com.vju.club.dto.UnionMemberDtos.UnionMemberResponse;
import com.vju.club.dto.UnionMemberDtos.UnionMemberRow;
import com.vju.club.entity.Club;
import com.vju.club.entity.UnionMember;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.UnionBookStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.UnionMemberRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Youth Union member book. Reading needs the training-point report permission and editing needs member.update,
 * both held for the whole Youth Union (or globally): a department-only or regular-club grant is not enough.
 */
@Service
@RequiredArgsConstructor
public class UnionMemberServiceImpl {
    private final UnionMemberRepository repository;
    private final UserRepository userRepository;
    private final PermissionAuthorizationService authorizationService;
    private final YouthUnionAuthorizationSupport youthUnion;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public UnionMemberListResponse list(Actor actor, String search, String cohort, String branch,
                                        UnionBookStatus bookStatus, int offset, int limit) {
        authorizationService.require(actor, CertificateConstants.PERMISSION_REPORT_TRAINING_POINTS, youthUnionId(), null);
        var page = repository.search(clean(search).toLowerCase(Locale.ROOT), clean(cohort), clean(branch),
                bookStatus == null ? EnumSet.allOf(UnionBookStatus.class) : EnumSet.of(bookStatus),
                new OffsetLimitRequest(offset, limit, Sort.by("branch", "studentCode")));
        return new UnionMemberListResponse(page.getContent().stream().map(UnionMemberServiceImpl::toResponse).toList(),
                page.getTotalElements(), offset, limit, repository.findCohorts(), repository.findBranches());
    }

    /** The signed-in student's own record. Only admins or Google sign-in set an account's student code. */
    @Transactional(readOnly = true)
    public Optional<UnionMemberResponse> mine(Actor actor) {
        return userRepository.findById(actor.id())
                .map(User::getStudentCode)
                .flatMap(code -> repository.findByStudentCode(normalizeCode(code)))
                .map(UnionMemberServiceImpl::toResponse);
    }

    /** Adds or updates members by student code. Invalid rows are reported and skipped; valid rows are saved. */
    @Transactional
    public ImportUnionMembersResponse importMembers(Actor actor, ImportUnionMembersRequest request) {
        UUID clubId = youthUnionId();
        authorizationService.require(actor, MembershipConstants.PERMISSION_UPDATE, clubId, null);

        if (clubId == null) {
            throw new ApiException(HttpStatus.CONFLICT, "YOUTH_UNION_NOT_FOUND", "Hệ thống chưa có đơn vị Đoàn Thanh niên");
        }

        List<UnionMemberRow> rows = request.rows();
        Map<String, UnionMember> existing = repository
                .findByStudentCodeIn(rows.stream().map(row -> normalizeCode(row.studentCode())).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(UnionMember::getStudentCode, Function.identity()));
        Set<String> seen = new HashSet<>();
        List<UnionMember> toSave = new ArrayList<>();
        List<ImportUnionMemberError> errors = new ArrayList<>();
        int created = 0;
        for (int i = 0; i < rows.size(); i++) {
            UnionMemberRow row = rows.get(i);
            String code = normalizeCode(row.studentCode());
            UnionMember member = existing.get(code);
            boolean isNew = member == null;
            String status = clean(row.bookStatus()).toUpperCase(Locale.ROOT);
            String problem = null;
            if (code.isEmpty()) {
                problem = "Thiếu MSSV";
            } else if (!seen.add(code)) {
                problem = "MSSV bị trùng trong danh sách nhập";
            } else if (isNew && (clean(row.fullName()).isEmpty() || clean(row.cohort()).isEmpty()
                    || clean(row.branch()).isEmpty())) {
                problem = "Đoàn viên mới cần đủ họ tên, khóa và chi đoàn";
            } else if (!status.isEmpty() && parseStatus(status).isEmpty()) {
                problem = "Tình trạng sổ không hợp lệ";
            }
            if (problem != null) {
                errors.add(new ImportUnionMemberError(i + 1, code, problem));
                continue;
            }
            if (isNew) {
                member = new UnionMember();
                member.setStudentCode(code);
                created++;
            }
            if (!clean(row.fullName()).isEmpty()) member.setFullName(clean(row.fullName()));
            if (!clean(row.cohort()).isEmpty()) member.setCohort(clean(row.cohort()));
            if (!clean(row.branch()).isEmpty()) member.setBranch(clean(row.branch()));
            parseStatus(status).ifPresent(member::setBookStatus);
            toSave.add(member);
        }
        repository.saveAllAndFlush(toSave);
        int updated = toSave.size() - created;
        if (!toSave.isEmpty()) {
            auditService.record(actor.id(), AuditAction.UNION_MEMBERS_SAVED, clubId, clubId, null,
                    Map.of("createdCount", created, "updatedCount", updated));
        }
        return new ImportUnionMembersResponse(rows.size(), created, updated, errors);
    }

    @Transactional
    public void delete(Actor actor, UUID id) {
        UUID clubId = youthUnionId();
        authorizationService.require(actor, MembershipConstants.PERMISSION_UPDATE, clubId, null);
        UnionMember member = repository.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                "UNION_MEMBER_NOT_FOUND", "Không tìm thấy đoàn viên trong sổ"));
        repository.delete(member);
        auditService.record(actor.id(), AuditAction.UNION_MEMBER_DELETED, id, clubId,
                Map.of("studentCode", member.getStudentCode(), "branch", member.getBranch(), "bookStatus", member.getBookStatus()), null);
    }

    private UUID youthUnionId() {
        return youthUnion.findYouthUnionClub().map(Club::getId).orElse(null);
    }

    private static Optional<UnionBookStatus> parseStatus(String value) {
        return EnumSet.allOf(UnionBookStatus.class).stream().filter(s -> s.name().equals(value)).findFirst();
    }

    private static String clean(String value) {
        return value == null ? "" : value.strip();
    }

    private static String normalizeCode(String value) {
        return clean(value).toUpperCase(Locale.ROOT);
    }

    private static UnionMemberResponse toResponse(UnionMember m) {
        return new UnionMemberResponse(m.getId(), m.getStudentCode(), m.getFullName(), m.getCohort(), m.getBranch(),
                m.getBookStatus(), m.getUpdatedAt());
    }
}
