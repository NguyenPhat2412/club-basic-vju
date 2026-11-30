package com.vju.club.service;

import com.vju.club.dto.request.ClubActivityTypePatchRequest;
import com.vju.club.dto.request.ClubActivityTypeRequest;
import com.vju.club.dto.response.ClubActivityTypeResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubActivityType;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.DepartmentStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubActivityTypeRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.impl.ClubActivityTypeServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClubActivityTypeServiceTest {

    @Mock private ClubActivityTypeRepository activityTypeRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private EventRepository eventRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private AuditService auditService;

    private ClubActivityTypeServiceImpl service;
    private UUID clubId;
    private Club club;
    private Actor actor;

    @BeforeEach
    void setUp() {
        service = new ClubActivityTypeServiceImpl(
                activityTypeRepository, clubRepository, eventRepository, authorizationService, auditService);
        clubId = UUID.randomUUID();
        club = new Club();
        club.setId(clubId);
        club.setCode("VJUS");
        club.setName("CLB Bóng đá VJU");
        club.setStatus(ClubStatus.ACTIVE);
        actor = new Actor(UUID.randomUUID());
    }

    @Test
    void createGeneratesNormalizedVietnameseCodeAndWalkInFlag() {
        when(authorizationService.hasPermission(actor, "event.create", clubId, null)).thenReturn(true);
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(activityTypeRepository.countByClub_Id(clubId)).thenReturn(4L);
        when(activityTypeRepository.existsByClub_IdAndNameIgnoreCase(clubId, "Đá giao hữu định kỳ")).thenReturn(false);
        when(activityTypeRepository.existsByClub_IdAndCodeIgnoreCase(clubId, "DA_GIAO_HUU_DINH_KY")).thenReturn(false);
        when(activityTypeRepository.saveAndFlush(any(ClubActivityType.class))).thenAnswer(inv -> {
            ClubActivityType t = inv.getArgument(0);
            t.setId(UUID.randomUUID());
            return t;
        });

        ClubActivityTypeResponse res = service.create(actor, clubId,
                new ClubActivityTypeRequest(null, "Đá giao hữu định kỳ", "Giao hữu cuối tuần", true, null));

        assertEquals("DA_GIAO_HUU_DINH_KY", res.code());
        assertEquals("Đá giao hữu định kỳ", res.name());
        assertTrue(res.allowMemberWalkInAttendance());
        assertEquals("ACTIVE", res.status());
    }

    @Test
    void deleteBlocksWhenEventsStillUseType() {
        UUID typeId = UUID.randomUUID();
        ClubActivityType type = new ClubActivityType();
        type.setId(typeId);
        type.setClub(club);
        type.setCode("PRACTICE");
        type.setName("Tập luyện");
        when(authorizationService.hasPermission(actor, "event.update", clubId, null)).thenReturn(true);
        when(activityTypeRepository.findByIdAndClub_Id(typeId, clubId)).thenReturn(Optional.of(type));
        when(eventRepository.countByActivityType_Id(typeId)).thenReturn(3L);

        ApiException ex = assertThrows(ApiException.class, () -> service.delete(actor, clubId, typeId));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("ACTIVITY_TYPE_IN_USE", ex.getCode());
    }

    @Test
    void resolveForEventRejectsInactiveTypeForNewEventButAllowsUnchangedExistingEvent() {
        ClubActivityType inactive = new ClubActivityType();
        inactive.setId(UUID.randomUUID());
        inactive.setClub(club);
        inactive.setCode("LEGACY");
        inactive.setName("Hoạt động cũ");
        inactive.setStatus(DepartmentStatus.INACTIVE);

        when(activityTypeRepository.countByClub_Id(clubId)).thenReturn(5L);
        when(activityTypeRepository.findByClub_IdAndCodeIgnoreCase(clubId, "LEGACY")).thenReturn(Optional.of(inactive));

        ApiException ex = assertThrows(ApiException.class, () -> service.resolveForEvent(club, "LEGACY", null));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("EVENT_TYPE_INACTIVE", ex.getCode());

        ClubActivityType unchanged = service.resolveForEvent(club, "LEGACY", "LEGACY");
        assertEquals("LEGACY", unchanged.getCode());
    }

    @Test
    void updateChangesStatusAndWalkInSetting() {
        UUID typeId = UUID.randomUUID();
        ClubActivityType type = new ClubActivityType();
        type.setId(typeId);
        type.setClub(club);
        type.setCode("TRAINING");
        type.setName("Tập luyện");
        type.setStatus(DepartmentStatus.ACTIVE);
        when(authorizationService.hasPermission(actor, "event.update", clubId, null)).thenReturn(true);
        when(activityTypeRepository.findByIdAndClub_Id(typeId, clubId)).thenReturn(Optional.of(type));
        when(activityTypeRepository.saveAndFlush(any(ClubActivityType.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.countByActivityType_Id(typeId)).thenReturn(2L);

        ClubActivityTypeResponse res = service.update(actor, clubId, typeId,
                new ClubActivityTypePatchRequest("Tập luyện chuyên môn", null, true, DepartmentStatus.INACTIVE, 10));

        assertEquals("Tập luyện chuyên môn", res.name());
        assertTrue(res.allowMemberWalkInAttendance());
        assertEquals("INACTIVE", res.status());
        assertEquals(2L, res.eventCount());
        verify(auditService).recordChange(eq(actor.id()), any(), eq(typeId), eq(clubId), any(), any());
    }
}
