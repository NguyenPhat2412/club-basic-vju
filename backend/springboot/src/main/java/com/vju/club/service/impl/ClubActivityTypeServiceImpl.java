package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.config.CacheConfig;
import com.vju.club.dto.request.ClubActivityTypePatchRequest;
import com.vju.club.dto.request.ClubActivityTypeRequest;
import com.vju.club.dto.response.ClubActivityTypeResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubActivityType;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.DepartmentStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubActivityTypeRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.ClubActivityTypeService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClubActivityTypeServiceImpl implements ClubActivityTypeService {
    private static final int MAX_ACTIVITY_TYPES_PER_CLUB = 50;

    private record DefaultSpec(String code, String name, String description, boolean walkIn, int sortOrder) {}

    private static final List<DefaultSpec> DEFAULT_SPECS = List.of(
            new DefaultSpec("CLUB_EVENT", "Sự kiện câu lạc bộ",
                    "Sự kiện chuyên đề, giao lưu hoặc chương trình do CLB tổ chức.", false, 1),
            new DefaultSpec("MEETING", "Lịch sinh hoạt nội bộ CLB",
                    "Buổi họp, tập luyện định kỳ nội bộ; thành viên CLB có thể điểm danh trực tiếp không cần đăng ký trước.", true, 2),
            new DefaultSpec("WORKSHOP", "Workshop / Hội thảo",
                    "Hội thảo chuyên môn, chia sẻ kỹ năng hoặc đào tạo.", false, 3),
            new DefaultSpec("RECRUITMENT", "Phỏng vấn / Tuyển CTV sự kiện",
                    "Buổi phỏng vấn tuyển quân, ngày hội giới thiệu CLB hoặc tuyển CTV chạy sự kiện.", false, 4)
    );

    private final ClubActivityTypeRepository activityTypeRepository;
    private final ClubRepository clubRepository;
    private final EventRepository eventRepository;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;

    @Override
    @Transactional
    public PageResponse<ClubActivityTypeResponse> list(Actor actor, UUID clubId, boolean activeOnly) {
        requireAnyClubEventPerm(actor, clubId,
                EventConstants.PERMISSION_VIEW, EventConstants.PERMISSION_CREATE, EventConstants.PERMISSION_UPDATE, "club.view");
        Club club = requireClub(clubId);
        ensureDefaultsForClub(club);
        List<ClubActivityType> rows = activityTypeRepository.findByClub_IdOrderBySortOrderAscNameAscIdAsc(clubId);
        if (activeOnly) {
            rows = rows.stream().filter(t -> t.getStatus() == DepartmentStatus.ACTIVE).toList();
        }
        Map<UUID, Long> counts = countEventsByTypeIds(rows.stream().map(ClubActivityType::getId).toList());
        List<ClubActivityTypeResponse> items = rows.stream()
                .map(t -> toResponse(t, counts.getOrDefault(t.getId(), 0L)))
                .toList();
        return new PageResponse<>(items, items.size(), 0, Math.max(items.size(), 1));
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public ClubActivityTypeResponse create(Actor actor, UUID clubId, ClubActivityTypeRequest request) {
        requireAnyClubEventPerm(actor, clubId, EventConstants.PERMISSION_CREATE, EventConstants.PERMISSION_UPDATE, "club.update");
        Club club = requireClub(clubId);
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Câu lạc bộ đang ngừng hoạt động.");
        }
        ensureDefaultsForClub(club);
        if (activityTypeRepository.countByClub_Id(clubId) >= MAX_ACTIVITY_TYPES_PER_CLUB) {
            throw new ApiException(HttpStatus.CONFLICT, "ACTIVITY_TYPE_LIMIT_REACHED",
                    "Mỗi câu lạc bộ chỉ được tạo tối đa " + MAX_ACTIVITY_TYPES_PER_CLUB + " loại hoạt động.");
        }
        String name = request.name().strip();
        if (name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACTIVITY_TYPE_NAME", "Tên loại hoạt động không được để trống.");
        }
        if (activityTypeRepository.existsByClub_IdAndNameIgnoreCase(clubId, name)) {
            throw new ApiException(HttpStatus.CONFLICT, "ACTIVITY_TYPE_NAME_TAKEN", "Tên loại hoạt động này đã tồn tại trong CLB.");
        }
        String code = resolveUniqueCode(clubId, request.code(), name);
        ClubActivityType entity = new ClubActivityType();
        entity.setClub(club);
        entity.setCode(code);
        entity.setName(name);
        entity.setDescription(request.description() == null ? null : blankToNull(request.description()));
        entity.setAllowMemberWalkInAttendance(Boolean.TRUE.equals(request.allowMemberWalkInAttendance()));
        entity.setStatus(DepartmentStatus.ACTIVE);
        entity.setSortOrder(request.sortOrder() != null ? request.sortOrder() : (int) activityTypeRepository.countByClub_Id(clubId) + 1);
        ClubActivityType saved = activityTypeRepository.saveAndFlush(entity);
        auditService.record(actor.id(), AuditAction.ACTIVITY_TYPE_CREATED, saved.getId(), clubId, null, snapshot(saved));
        return toResponse(saved, 0L);
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public ClubActivityTypeResponse update(Actor actor, UUID clubId, UUID activityTypeId, ClubActivityTypePatchRequest request) {
        requireAnyClubEventPerm(actor, clubId, EventConstants.PERMISSION_UPDATE, EventConstants.PERMISSION_CREATE, "club.update");
        ClubActivityType entity = activityTypeRepository.findByIdAndClub_Id(activityTypeId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ACTIVITY_TYPE_NOT_FOUND", "Không tìm thấy loại hoạt động."));
        Map<String, Object> before = snapshot(entity);
        if (request.name() != null) {
            String name = request.name().strip();
            if (name.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACTIVITY_TYPE_NAME", "Tên loại hoạt động không được để trống.");
            }
            if (!entity.getName().equalsIgnoreCase(name)
                    && activityTypeRepository.existsByClub_IdAndNameIgnoreCase(clubId, name)) {
                throw new ApiException(HttpStatus.CONFLICT, "ACTIVITY_TYPE_NAME_TAKEN", "Tên loại hoạt động này đã tồn tại trong CLB.");
            }
            entity.setName(name);
        }
        if (request.description() != null) {
            entity.setDescription(blankToNull(request.description()));
        }
        if (request.allowMemberWalkInAttendance() != null) {
            entity.setAllowMemberWalkInAttendance(request.allowMemberWalkInAttendance());
        }
        if (request.status() != null) {
            entity.setStatus(request.status());
        }
        if (request.sortOrder() != null) {
            entity.setSortOrder(request.sortOrder());
        }
        ClubActivityType saved = activityTypeRepository.saveAndFlush(entity);
        auditService.recordChange(actor.id(), AuditAction.ACTIVITY_TYPE_UPDATED, saved.getId(), clubId, before, snapshot(saved));
        long count = eventRepository.countByActivityType_Id(saved.getId());
        return toResponse(saved, count);
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public void delete(Actor actor, UUID clubId, UUID activityTypeId) {
        requireAnyClubEventPerm(actor, clubId, EventConstants.PERMISSION_UPDATE, EventConstants.PERMISSION_CREATE, "club.update");
        ClubActivityType entity = activityTypeRepository.findByIdAndClub_Id(activityTypeId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ACTIVITY_TYPE_NOT_FOUND", "Không tìm thấy loại hoạt động."));
        long usedCount = eventRepository.countByActivityType_Id(activityTypeId);
        if (usedCount > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "ACTIVITY_TYPE_IN_USE",
                    "Loại hoạt động này đang gắn với " + usedCount + " sự kiện. Hãy chuyển sang Tạm ẩn thay vì xoá.");
        }
        Map<String, Object> before = snapshot(entity);
        activityTypeRepository.delete(entity);
        activityTypeRepository.flush();
        auditService.record(actor.id(), AuditAction.ACTIVITY_TYPE_DELETED, activityTypeId, clubId, before, null);
    }

    @Override
    @Transactional
    public void ensureDefaultsForClub(Club club) {
        if (club == null || club.getId() == null) return;
        if (activityTypeRepository.countByClub_Id(club.getId()) > 0) return;
        for (DefaultSpec spec : DEFAULT_SPECS) {
            ClubActivityType item = new ClubActivityType();
            item.setClub(club);
            item.setCode(spec.code());
            item.setName(spec.name());
            item.setDescription(spec.description());
            item.setAllowMemberWalkInAttendance(spec.walkIn());
            item.setStatus(DepartmentStatus.ACTIVE);
            item.setSortOrder(spec.sortOrder());
            activityTypeRepository.save(item);
        }
        activityTypeRepository.flush();
    }

    @Override
    @Transactional
    public ClubActivityType resolveForEvent(Club club, String requestedCode, String existingCode) {
        ensureDefaultsForClub(club);
        String code = (requestedCode == null || requestedCode.isBlank())
                ? "CLUB_EVENT"
                : requestedCode.strip().toUpperCase(Locale.ROOT);
        ClubActivityType found = activityTypeRepository.findByClub_IdAndCodeIgnoreCase(club.getId(), code).orElse(null);
        if (found == null) {
            DefaultSpec fallback = DEFAULT_SPECS.stream().filter(d -> d.code().equals(code)).findFirst().orElse(null);
            if (fallback != null) {
                ClubActivityType created = new ClubActivityType();
                created.setClub(club);
                created.setCode(fallback.code());
                created.setName(fallback.name());
                created.setDescription(fallback.description());
                created.setAllowMemberWalkInAttendance(fallback.walkIn());
                created.setStatus(DepartmentStatus.ACTIVE);
                created.setSortOrder(fallback.sortOrder());
                found = activityTypeRepository.saveAndFlush(created);
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EVENT_TYPE",
                        "Loại hoạt động không tồn tại trong danh mục của câu lạc bộ.");
            }
        }
        boolean unchanged = existingCode != null && existingCode.equalsIgnoreCase(found.getCode());
        if (found.getStatus() != DepartmentStatus.ACTIVE && !unchanged) {
            throw new ApiException(HttpStatus.CONFLICT, "EVENT_TYPE_INACTIVE",
                    "Loại hoạt động \"" + found.getName() + "\" đang tạm ẩn, không thể chọn cho sự kiện mới.");
        }
        return found;
    }

    private void requireAnyClubEventPerm(Actor actor, UUID clubId, String... permissions) {
        for (String perm : permissions) {
            if (authorizationService.hasPermission(actor, perm, clubId, null)) {
                return;
            }
        }
        authorizationService.require(actor, permissions[0], clubId, null);
    }

    private Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Club not found"));
    }

    private String resolveUniqueCode(UUID clubId, String rawCode, String name) {
        boolean explicit = rawCode != null && !rawCode.isBlank();
        String base = normalizeCode(explicit ? rawCode : name);
        if (base.isEmpty()) {
            base = "ACTIVITY";
        }
        if (base.length() > 56) {
            base = base.substring(0, 56);
        }
        if (explicit) {
            if (activityTypeRepository.existsByClub_IdAndCodeIgnoreCase(clubId, base)) {
                throw new ApiException(HttpStatus.CONFLICT, "ACTIVITY_TYPE_CODE_TAKEN",
                        "Mã loại hoạt động \"" + base + "\" đã tồn tại trong CLB.");
            }
            return base;
        }
        String candidate = base;
        int suffix = 2;
        while (activityTypeRepository.existsByClub_IdAndCodeIgnoreCase(clubId, candidate)) {
            candidate = base + "_" + suffix++;
        }
        return candidate;
    }

    static String normalizeCode(String input) {
        if (input == null) return "";
        String replaced = input.strip().replace('Đ', 'D').replace('đ', 'd');
        String ascii = Normalizer.normalize(replaced, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return ascii.toUpperCase(Locale.ROOT)
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("(^_+)|(_+$)", "");
    }

    private String blankToNull(String value) {
        String stripped = value.strip();
        return stripped.isEmpty() ? null : stripped;
    }

    private Map<UUID, Long> countEventsByTypeIds(List<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, Long> result = new HashMap<>();
        for (Object[] row : eventRepository.countByActivityTypeIds(ids)) {
            if (row[0] instanceof UUID id && row[1] instanceof Number n) {
                result.put(id, n.longValue());
            }
        }
        return result;
    }

    private ClubActivityTypeResponse toResponse(ClubActivityType t, long eventCount) {
        return new ClubActivityTypeResponse(
                t.getId(),
                t.getClub().getId(),
                t.getCode(),
                t.getName(),
                t.getDescription(),
                t.isAllowMemberWalkInAttendance(),
                t.getStatus().name(),
                t.getSortOrder(),
                eventCount,
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }

    private Map<String, Object> snapshot(ClubActivityType t) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("code", t.getCode());
        map.put("name", t.getName());
        map.put("description", t.getDescription());
        map.put("allowMemberWalkInAttendance", t.isAllowMemberWalkInAttendance());
        map.put("status", t.getStatus().name());
        map.put("sortOrder", t.getSortOrder());
        return map;
    }
}
