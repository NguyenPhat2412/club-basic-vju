package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.dto.AttendanceImportDtos.AttendanceImportRow;
import com.vju.club.dto.AttendanceImportDtos.ImportAttendanceError;
import com.vju.club.dto.AttendanceImportDtos.ImportAttendanceRequest;
import com.vju.club.dto.AttendanceImportDtos.ImportAttendanceResponse;
import com.vju.club.entity.Event;
import com.vju.club.entity.EventAttendance;
import com.vju.club.entity.EventRegistration;
import com.vju.club.entity.User;
import com.vju.club.enums.AttendanceStatus;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.EventParticipantType;
import com.vju.club.enums.EventRegistrationStatus;
import com.vju.club.enums.EventStatus;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.EventAttendanceRepository;
import com.vju.club.repository.EventRegistrationRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventAttendanceCsvImportServiceImpl {
    private final EventRepository eventRepository;
    private final EventRegistrationRepository registrationRepository;
    private final EventAttendanceRepository attendanceRepository;
    private final MembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;
    private final Clock clock;

    @Transactional
    public ImportAttendanceResponse importAttendance(Actor actor, UUID eventId, ImportAttendanceRequest request) {
        Event event = eventRepository.lockById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        Event loaded = eventRepository.findWithRelationsById(eventId).orElse(event);
        UUID clubId = loaded.getClub().getId();
        UUID deptId = loaded.getDepartment() == null ? null : loaded.getDepartment().getId();

        boolean allowed = authorizationService.hasPermission(actor, EventConstants.PERMISSION_ATTENDANCE, clubId, deptId)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_ATTENDANCE_EDIT, clubId, deptId);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        if (loaded.getStatus() == EventStatus.DRAFT
                || loaded.getStatus() == EventStatus.PENDING_APPROVAL
                || loaded.getStatus() == EventStatus.REVISION_REQUESTED
                || loaded.getStatus() == EventStatus.PLAN_APPROVED
                || loaded.getStatus() == EventStatus.CANCELLED
                || loaded.getStartTime() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "EVENT_NOT_HELD",
                    "Không thể nhập điểm danh cho sự kiện nháp, chờ duyệt, chưa chốt lịch hoặc đã huỷ");
        }
        if (loaded.getAttendanceLockedAt() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "ATTENDANCE_LOCKED",
                    "Bảng điểm danh sự kiện đã được chốt sổ SHA-256, không thể nhập thêm");
        }
        if (OffsetDateTime.now(clock).isBefore(loaded.getStartTime())) {
            throw new ApiException(HttpStatus.CONFLICT, "EVENT_NOT_STARTED",
                    "Chỉ nhập điểm danh sau khi sự kiện đã bắt đầu");
        }

        User checker = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "Actor not found"));

        boolean autoRegister = request.autoRegisterMissing() == null || request.autoRegisterMissing();
        String editReason = request.reason() != null && !request.reason().isBlank()
                ? request.reason().strip()
                : "Nhập danh sách điểm danh từ file CSV";

        Map<UUID, EventRegistration> existingRegs = new HashMap<>();
        for (EventRegistration reg : registrationRepository.findByEvent_Id(eventId)) {
            existingRegs.put(reg.getUser().getId(), reg);
        }
        Map<UUID, EventAttendance> existingAtts = new HashMap<>();
        for (EventAttendance att : attendanceRepository.findByEvent_IdOrderByCheckedAtAsc(eventId)) {
            existingAtts.put(att.getUser().getId(), att);
        }
        Set<UUID> activeClubMemberIds = new HashSet<>(membershipRepository.findActiveUserIdsByClubId(clubId));

        OffsetDateTime now = OffsetDateTime.now(clock);
        int importedCount = 0;
        int createdRegistrationsCount = 0;
        int updatedCount = 0;
        int skippedCount = 0;
        List<ImportAttendanceError> errors = new ArrayList<>();
        Set<UUID> processedUsers = new HashSet<>();

        List<EventRegistration> regsToSave = new ArrayList<>();
        List<EventAttendance> attsToSave = new ArrayList<>();

        List<AttendanceImportRow> rows = request.rows();
        for (int i = 0; i < rows.size(); i++) {
            int rowNumber = i + 1;
            AttendanceImportRow row = rows.get(i);
            String studentCode = row.studentCode() == null ? "" : row.studentCode().strip();
            String email = row.email() == null ? "" : row.email().strip();
            String identifier = !studentCode.isEmpty() ? studentCode : (!email.isEmpty() ? email : "(trống)");

            if (studentCode.isEmpty() && email.isEmpty()) {
                skippedCount++;
                errors.add(new ImportAttendanceError(rowNumber, identifier, "Thiếu cả MSSV và Email"));
                continue;
            }

            User user = resolveUser(studentCode, email);
            if (user == null) {
                skippedCount++;
                errors.add(new ImportAttendanceError(rowNumber, identifier, "Không tìm thấy tài khoản khớp MSSV/Email trong hệ thống"));
                continue;
            }
            if (!processedUsers.add(user.getId())) {
                skippedCount++;
                errors.add(new ImportAttendanceError(rowNumber, identifier, "Trùng lặp sinh viên trong cùng file nhập"));
                continue;
            }

            EventRegistration reg = existingRegs.get(user.getId());
            if (reg == null || reg.getStatus() != EventRegistrationStatus.REGISTERED) {
                if (!autoRegister) {
                    skippedCount++;
                    errors.add(new ImportAttendanceError(rowNumber, identifier, "Sinh viên chưa đăng ký tham gia sự kiện"));
                    continue;
                }
                if (reg == null) {
                    reg = new EventRegistration();
                    reg.setEvent(loaded);
                    reg.setUser(user);
                    reg.setParticipantType(activeClubMemberIds.contains(user.getId())
                            ? EventParticipantType.MEMBER
                            : EventParticipantType.CTV);
                    reg.setRegisteredAt(now);
                    reg.setNote("Đồng bộ từ CSV điểm danh");
                } else {
                    reg.setStatus(EventRegistrationStatus.REGISTERED);
                    reg.setCancelledAt(null);
                }
                existingRegs.put(user.getId(), reg);
                regsToSave.add(reg);
                createdRegistrationsCount++;
            }

            AttendanceStatus targetStatus = row.status() != null ? row.status() : AttendanceStatus.PRESENT;
            EventAttendance existing = existingAtts.get(user.getId());
            if (existing == null) {
                EventAttendance att = new EventAttendance();
                att.setEvent(loaded);
                att.setUser(user);
                att.setStatus(targetStatus);
                att.setNote("Nhập CSV điểm danh");
                att.setCheckedBy(checker);
                att.setCheckedAt(now);
                existingAtts.put(user.getId(), att);
                attsToSave.add(att);
                importedCount++;
            } else {
                existing.setStatus(targetStatus);
                existing.setEditReason(editReason);
                existing.setCheckedBy(checker);
                existing.setCheckedAt(now);
                attsToSave.add(existing);
                updatedCount++;
            }
        }

        if (!regsToSave.isEmpty()) {
            registrationRepository.saveAllAndFlush(regsToSave);
        }
        if (!attsToSave.isEmpty()) {
            attendanceRepository.saveAllAndFlush(attsToSave);
        }

        Map<String, Object> after = new LinkedHashMap<>();
        after.put("action", "CSV_ATTENDANCE_IMPORT");
        after.put("totalRows", rows.size());
        after.put("importedCount", importedCount);
        after.put("createdRegistrationsCount", createdRegistrationsCount);
        after.put("updatedCount", updatedCount);
        after.put("skippedCount", skippedCount);
        auditService.record(actor.id(), AuditAction.EVENT_ATTENDANCE_UPDATED, eventId, clubId, null, after);

        return new ImportAttendanceResponse(
                rows.size(),
                importedCount,
                createdRegistrationsCount,
                updatedCount,
                skippedCount,
                errors
        );
    }

    private User resolveUser(String studentCode, String email) {
        if (!studentCode.isEmpty()) {
            User byCode = userRepository.findByStudentCodeIgnoreCase(studentCode).orElse(null);
            if (byCode != null) {
                return byCode;
            }
        }
        if (!email.isEmpty()) {
            return userRepository.findByEmailIgnoreCase(email).orElse(null);
        }
        return null;
    }
}
