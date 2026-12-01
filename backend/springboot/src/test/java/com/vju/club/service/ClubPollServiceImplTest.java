package com.vju.club.service;

import com.vju.club.dto.request.CastPollVoteRequest;
import com.vju.club.dto.request.CreateClubPollRequest;
import com.vju.club.dto.request.UpdateClubPollStatusRequest;
import com.vju.club.dto.response.ClubPollResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubPoll;
import com.vju.club.entity.ClubPollOption;
import com.vju.club.entity.ClubPollVote;
import com.vju.club.entity.User;
import com.vju.club.enums.ClubPollStatus;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubPollOptionRepository;
import com.vju.club.repository.ClubPollRepository;
import com.vju.club.repository.ClubPollVoteRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.impl.ClubPollServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClubPollServiceImplTest {

    @Mock private ClubPollRepository pollRepository;
    @Mock private ClubPollOptionRepository optionRepository;
    @Mock private ClubPollVoteRepository voteRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private UserRepository userRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private AuditService auditService;

    private ClubPollServiceImpl service;
    private UUID clubId;
    private Club club;
    private Actor actor;
    private User user;

    @BeforeEach
    void setUp() {
        service = new ClubPollServiceImpl(
                pollRepository, optionRepository, voteRepository, clubRepository,
                departmentRepository, membershipRepository, userRepository, authorizationService, auditService
        );
        clubId = UUID.randomUUID();
        club = new Club();
        club.setId(clubId);
        club.setCode("VJUM");
        club.setName("CLB Truyền thông VJU");
        club.setStatus(ClubStatus.ACTIVE);

        UUID userId = UUID.randomUUID();
        actor = new Actor(userId);
        user = new User();
        user.setId(userId);
        user.setFullName("Trần Thị B");
    }

    @Test
    void listAllowsActiveClubMemberAndComputesVotePercentages() {
        when(authorizationService.hasPermission(actor, "poll.view", clubId, null)).thenReturn(false);
        when(authorizationService.hasPermission(actor, "poll.create", clubId, null)).thenReturn(false);
        when(authorizationService.hasPermission(actor, "poll.vote", clubId, null)).thenReturn(false);
        when(membershipRepository.existsByUser_IdAndClub_IdAndStatus(actor.id(), clubId, MembershipStatus.ACTIVE)).thenReturn(true);
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));

        ClubPoll poll = poll(false, ClubPollStatus.OPEN, OffsetDateTime.now().plusDays(1));
        ClubPollOption optA = option(poll, "Thứ 7 buổi sáng", 0);
        ClubPollOption optB = option(poll, "Chủ nhật buổi chiều", 1);

        User otherUser = new User();
        otherUser.setId(UUID.randomUUID());
        otherUser.setFullName("Lê C");

        ClubPollVote v1 = vote(poll, optA, user);
        ClubPollVote v2 = vote(poll, optA, otherUser);

        when(pollRepository.findByClub_IdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(poll));
        when(optionRepository.findByPoll_IdInOrderBySortOrderAscIdAsc(List.of(poll.getId()))).thenReturn(List.of(optA, optB));
        when(voteRepository.findByPoll_IdIn(List.of(poll.getId()))).thenReturn(List.of(v1, v2));

        List<ClubPollResponse> result = service.list(actor, clubId, null, null);
        assertEquals(1, result.size());
        ClubPollResponse res = result.getFirst();
        assertFalse(res.isClosed());
        assertEquals(2L, res.totalVoters());
        assertEquals(List.of(optA.getId()), res.myOptionIds());
        assertEquals(100, res.options().get(0).percentage());
        assertEquals(0, res.options().get(1).percentage());
    }

    @Test
    void createValidatesOptionsAndSavesPoll() {
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(userRepository.findById(actor.id())).thenReturn(Optional.of(user));
        when(pollRepository.saveAndFlush(any(ClubPoll.class))).thenAnswer(inv -> {
            ClubPoll p = inv.getArgument(0);
            p.setId(UUID.randomUUID());
            return p;
        });
        when(optionRepository.save(any(ClubPollOption.class))).thenAnswer(inv -> {
            ClubPollOption o = inv.getArgument(0);
            o.setId(UUID.randomUUID());
            return o;
        });

        CreateClubPollRequest req = new CreateClubPollRequest(
                "Chọn địa điểm Teambuilding",
                "Bình chọn trước thứ 6",
                null,
                true,
                false,
                OffsetDateTime.now().plusDays(3),
                List.of("Ba Vì", "Sóc Sơn", "Tam Đảo")
        );

        ClubPollResponse created = service.create(actor, clubId, req);
        assertEquals("Chọn địa điểm Teambuilding", created.title());
        assertTrue(created.allowMultiple());
        assertEquals(3, created.options().size());
        verify(authorizationService).require(actor, "poll.create", clubId, null);

        CreateClubPollRequest duplicateOptions = new CreateClubPollRequest(
                "Trùng phương án", null, null, false, false, null, List.of("A", "a")
        );
        ApiException dupEx = assertThrows(ApiException.class, () -> service.create(actor, clubId, duplicateOptions));
        assertEquals(HttpStatus.BAD_REQUEST, dupEx.getStatus());
        assertEquals("DUPLICATE_POLL_OPTION", dupEx.getCode());
    }

    @Test
    void voteEnforcesSingleChoiceAndAllowsMultiChoiceAndRejectsExpiredPoll() {
        ClubPoll singlePoll = poll(false, ClubPollStatus.OPEN, OffsetDateTime.now().plusHours(6));
        ClubPollOption opt1 = option(singlePoll, "Phương án 1", 0);
        ClubPollOption opt2 = option(singlePoll, "Phương án 2", 1);

        when(pollRepository.findByIdAndClub_Id(singlePoll.getId(), clubId)).thenReturn(Optional.of(singlePoll));

        ApiException multiRejected = assertThrows(
                ApiException.class,
                () -> service.vote(actor, clubId, singlePoll.getId(), new CastPollVoteRequest(List.of(opt1.getId(), opt2.getId())))
        );
        assertEquals(HttpStatus.BAD_REQUEST, multiRejected.getStatus());
        assertEquals("SINGLE_CHOICE_ONLY", multiRejected.getCode());

        ClubPoll multiPoll = poll(true, ClubPollStatus.OPEN, OffsetDateTime.now().plusHours(6));
        ClubPollOption m1 = option(multiPoll, "Thứ 2", 0);
        ClubPollOption m2 = option(multiPoll, "Thứ 4", 1);
        when(pollRepository.findByIdAndClub_Id(multiPoll.getId(), clubId)).thenReturn(Optional.of(multiPoll));
        when(optionRepository.findByPoll_IdOrderBySortOrderAscIdAsc(multiPoll.getId())).thenReturn(List.of(m1, m2));
        when(userRepository.findById(actor.id())).thenReturn(Optional.of(user));
        when(voteRepository.findByPoll_Id(multiPoll.getId()))
                .thenReturn(List.of(vote(multiPoll, m1, user), vote(multiPoll, m2, user)));

        ClubPollResponse voted = service.vote(actor, clubId, multiPoll.getId(), new CastPollVoteRequest(List.of(m1.getId(), m2.getId())));
        verify(voteRepository).deleteByPoll_IdAndUser_Id(multiPoll.getId(), actor.id());
        verify(voteRepository, times(2)).save(any(ClubPollVote.class));
        assertEquals(1L, voted.totalVoters());
        assertEquals(2L, voted.totalVotes());
        assertEquals(2, voted.myOptionIds().size());

        ClubPoll expiredPoll = poll(false, ClubPollStatus.OPEN, OffsetDateTime.now().minusMinutes(5));
        when(pollRepository.findByIdAndClub_Id(expiredPoll.getId(), clubId)).thenReturn(Optional.of(expiredPoll));

        ApiException closedEx = assertThrows(
                ApiException.class,
                () -> service.vote(actor, clubId, expiredPoll.getId(), new CastPollVoteRequest(List.of(UUID.randomUUID())))
        );
        assertEquals(HttpStatus.CONFLICT, closedEx.getStatus());
        assertEquals("POLL_CLOSED", closedEx.getCode());
    }

    @Test
    void updateStatusClosesPollAndDeleteRemovesPoll() {
        ClubPoll poll = poll(false, ClubPollStatus.OPEN, null);
        when(pollRepository.findByIdAndClub_Id(poll.getId(), clubId)).thenReturn(Optional.of(poll));
        when(pollRepository.saveAndFlush(any(ClubPoll.class))).thenAnswer(inv -> inv.getArgument(0));
        when(optionRepository.findByPoll_IdOrderBySortOrderAscIdAsc(poll.getId())).thenReturn(List.of());
        when(voteRepository.findByPoll_Id(poll.getId())).thenReturn(List.of());

        ClubPollResponse closed = service.updateStatus(actor, clubId, poll.getId(), new UpdateClubPollStatusRequest(ClubPollStatus.CLOSED));
        assertEquals("CLOSED", closed.status());
        assertTrue(closed.isClosed());

        service.delete(actor, clubId, poll.getId());
        verify(pollRepository).delete(poll);
        verify(authorizationService, times(2)).require(actor, "poll.create", clubId, null);
    }

    private ClubPoll poll(boolean allowMultiple, ClubPollStatus status, OffsetDateTime closesAt) {
        ClubPoll p = new ClubPoll();
        p.setId(UUID.randomUUID());
        p.setClub(club);
        p.setTitle("Biểu quyết mẫu");
        p.setStatus(status);
        p.setAllowMultiple(allowMultiple);
        p.setAnonymous(false);
        p.setClosesAt(closesAt);
        p.setCreatedByUser(user);
        return p;
    }

    private ClubPollOption option(ClubPoll poll, String label, int order) {
        ClubPollOption opt = new ClubPollOption();
        opt.setId(UUID.randomUUID());
        opt.setPoll(poll);
        opt.setLabel(label);
        opt.setSortOrder(order);
        return opt;
    }

    private ClubPollVote vote(ClubPoll poll, ClubPollOption opt, User voter) {
        ClubPollVote v = new ClubPollVote();
        v.setId(UUID.randomUUID());
        v.setPoll(poll);
        v.setOption(opt);
        v.setUser(voter);
        return v;
    }
}
