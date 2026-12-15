package com.vju.club.service.impl;

import com.vju.club.common.TaskConstants;
import com.vju.club.dto.request.UpdateTaskProgressRequest;
import com.vju.club.dto.request.UpdateTaskRequest;
import com.vju.club.dto.response.TaskResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.Department;
import com.vju.club.entity.Event;
import com.vju.club.entity.Task;
import com.vju.club.entity.User;
import com.vju.club.enums.EventStatus;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.enums.TaskPriority;
import com.vju.club.enums.TaskStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.TaskMapperImpl;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.EventRegistrationRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.TaskRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TaskServiceImplTest {
    private static final Instant FIXED_INSTANT = Instant.parse("2026-12-01T08:00:00Z");
    private static final OffsetDateTime FIXED_NOW = OffsetDateTime.ofInstant(FIXED_INSTANT, ZoneOffset.UTC);

    private TaskRepository taskRepository;
    private MembershipRepository membershipRepository;
    private PermissionAuthorizationService authorizationService;
    private NotificationService notificationService;
    private AuditService auditService;
    private TaskServiceImpl service;

    private UUID clubId;
    private UUID deptId;
    private UUID taskId;
    private UUID assigneeId;
    private UUID assignerId;
    private UUID managerId;
    private UUID outsiderId;
    private Task task;

    @BeforeEach
    void setUp() {
        taskRepository = mock(TaskRepository.class);
        membershipRepository = mock(MembershipRepository.class);
        authorizationService = mock(PermissionAuthorizationService.class);
        notificationService = mock(NotificationService.class);
        auditService = mock(AuditService.class);

        service = new TaskServiceImpl(
                taskRepository,
                mock(ClubRepository.class),
                mock(DepartmentRepository.class),
                mock(DepartmentMemberRepository.class),
                mock(EventRepository.class),
                mock(EventRegistrationRepository.class),
                membershipRepository,
                mock(UserRepository.class),
                authorizationService,
                notificationService,
                auditService,
                Clock.fixed(FIXED_INSTANT, ZoneOffset.UTC),
                new TaskMapperImpl()
        );

        clubId = UUID.randomUUID();
        deptId = UUID.randomUUID();
        taskId = UUID.randomUUID();
        assigneeId = UUID.randomUUID();
        assignerId = UUID.randomUUID();
        managerId = UUID.randomUUID();
        outsiderId = UUID.randomUUID();

        Club club = new Club();
        club.setId(clubId);
        club.setCode("VJUP");
        club.setName("VJU Photography");

        Department dept = new Department();
        dept.setId(deptId);
        dept.setClub(club);
        dept.setName("Media");

        User assignee = new User();
        assignee.setId(assigneeId);
        assignee.setFullName("Assignee");

        User assigner = new User();
        assigner.setId(assignerId);
        assigner.setFullName("Assigner");

        task = new Task();
        task.setId(taskId);
        task.setClub(club);
        task.setDepartment(dept);
        task.setTitle("Chụp ảnh sự kiện");
        task.setPriority(TaskPriority.MEDIUM);
        task.setStatus(TaskStatus.TODO);
        task.setProgressPercent(0);
        task.setDeadline(FIXED_NOW.plusDays(2));
        task.setAssignee(assignee);
        task.setAssigner(assigner);

        when(taskRepository.findWithRelationsById(taskId)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void managerWithTaskUpdateInScopeCanMoveKanbanProgressAndNotifiesAssignee() {
        Actor manager = new Actor(managerId);
        when(authorizationService.hasPermission(manager, TaskConstants.PERMISSION_UPDATE, clubId, deptId))
                .thenReturn(true);

        TaskResponse updated = service.updateProgress(
                manager,
                taskId,
                new UpdateTaskProgressRequest(TaskStatus.IN_PROGRESS, 50, null, null)
        );

        assertThat(updated.status()).isEqualTo("IN_PROGRESS");
        assertThat(updated.progressPercent()).isEqualTo(50);
        verify(notificationService).create(eq(assigneeId), any(), any(), eq("TASK"), eq(taskId), eq(null));
    }

    @Test
    void assigneeCanUpdateOwnProgressWhenActiveMember() {
        Actor assignee = new Actor(assigneeId);
        when(authorizationService.hasPermission(assignee, TaskConstants.PERMISSION_UPDATE, clubId, deptId))
                .thenReturn(false);
        when(membershipRepository.existsByUser_IdAndClub_IdAndStatus(assigneeId, clubId, MembershipStatus.ACTIVE))
                .thenReturn(true);

        TaskResponse updated = service.updateProgress(
                assignee,
                taskId,
                new UpdateTaskProgressRequest(TaskStatus.DONE, 100, null, null)
        );

        assertThat(updated.status()).isEqualTo("DONE");
        assertThat(updated.progressPercent()).isEqualTo(100);
        verify(notificationService).create(eq(assignerId), any(), any(), eq("TASK"), eq(taskId), eq(null));
    }

    @Test
    void inactiveAssigneeWithoutTaskUpdateIsRejected() {
        Actor assignee = new Actor(assigneeId);
        when(authorizationService.hasPermission(assignee, TaskConstants.PERMISSION_UPDATE, clubId, deptId))
                .thenReturn(false);
        when(membershipRepository.existsByUser_IdAndClub_IdAndStatus(assigneeId, clubId, MembershipStatus.ACTIVE))
                .thenReturn(false);

        assertThatThrownBy(() -> service.updateProgress(
                assignee,
                taskId,
                new UpdateTaskProgressRequest(TaskStatus.IN_PROGRESS, 30, null, null)
        ))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(api.getCode()).isEqualTo("PERMISSION_DENIED");
                });
    }

    @Test
    void nonAssigneeWithoutTaskUpdateIsRejected() {
        Actor outsider = new Actor(outsiderId);
        when(authorizationService.hasPermission(outsider, TaskConstants.PERMISSION_UPDATE, clubId, deptId))
                .thenReturn(false);

        assertThatThrownBy(() -> service.updateProgress(
                outsider,
                taskId,
                new UpdateTaskProgressRequest(TaskStatus.IN_PROGRESS, 50, null, null)
        ))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(api.getCode()).isEqualTo("PERMISSION_DENIED");
                });
    }

    @Test
    void managerCanCancelOverdueTaskEvenWhenPastDeadlineIsSubmitted() {
        Actor manager = new Actor(managerId);
        OffsetDateTime pastDeadline = FIXED_NOW.minusHours(3).plusSeconds(42);
        task.setStatus(TaskStatus.IN_PROGRESS);
        task.setDeadline(pastDeadline);
        when(authorizationService.hasPermission(manager, TaskConstants.PERMISSION_UPDATE, clubId, null))
                .thenReturn(true);

        TaskResponse cancelled = service.update(
                manager,
                taskId,
                new UpdateTaskRequest(
                        task.getTitle(),
                        null,
                        TaskPriority.MEDIUM,
                        pastDeadline.withSecond(0).withNano(0),
                        assigneeId,
                        TaskStatus.CANCELLED
                )
        );

        assertThat(cancelled.status()).isEqualTo("CANCELLED");
        assertThat(cancelled.deadline()).isEqualTo(pastDeadline);
    }

    @Test
    void managerCanCancelTaskLinkedToCompletedEvent() {
        Actor manager = new Actor(managerId);
        Event completedEvent = new Event();
        completedEvent.setId(UUID.randomUUID());
        completedEvent.setStatus(EventStatus.COMPLETED);
        task.setEvent(completedEvent);
        task.setDeadline(FIXED_NOW.minusDays(1));
        when(authorizationService.hasPermission(manager, TaskConstants.PERMISSION_UPDATE, clubId, null))
                .thenReturn(true);

        TaskResponse cancelled = service.update(
                manager,
                taskId,
                new UpdateTaskRequest(null, null, null, null, null, TaskStatus.CANCELLED)
        );

        assertThat(cancelled.status()).isEqualTo("CANCELLED");
    }

    @Test
    void managerCanUpdateMetadataWithoutChangingMinuteTruncatedPastDeadline() {
        Actor manager = new Actor(managerId);
        OffsetDateTime pastDeadline = FIXED_NOW.minusMinutes(15).plusSeconds(35);
        task.setDeadline(pastDeadline);
        when(authorizationService.hasPermission(manager, TaskConstants.PERMISSION_UPDATE, clubId, null))
                .thenReturn(true);

        TaskResponse updated = service.update(
                manager,
                taskId,
                new UpdateTaskRequest(
                        "Cập nhật tên việc",
                        null,
                        TaskPriority.HIGH,
                        pastDeadline.withSecond(0).withNano(0),
                        assigneeId,
                        null
                )
        );

        assertThat(updated.title()).isEqualTo("Cập nhật tên việc");
        assertThat(updated.priority()).isEqualTo("HIGH");
        assertThat(updated.deadline()).isEqualTo(pastDeadline);
    }

    @Test
    void managerReschedulingTaskToNewPastDeadlineIsStillRejected() {
        Actor manager = new Actor(managerId);
        when(authorizationService.hasPermission(manager, TaskConstants.PERMISSION_UPDATE, clubId, null))
                .thenReturn(true);

        assertThatThrownBy(() -> service.update(
                manager,
                taskId,
                new UpdateTaskRequest(null, null, null, FIXED_NOW.minusHours(1), null, null)
        ))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(api.getCode()).isEqualTo("INVALID_TASK_DEADLINE");
                });
    }
}
