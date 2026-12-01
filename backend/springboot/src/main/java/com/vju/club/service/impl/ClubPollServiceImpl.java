package com.vju.club.service.impl;

import com.vju.club.dto.request.CastPollVoteRequest;
import com.vju.club.dto.request.CreateClubPollRequest;
import com.vju.club.dto.request.UpdateClubPollStatusRequest;
import com.vju.club.dto.response.ClubPollOptionResponse;
import com.vju.club.dto.response.ClubPollResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubPoll;
import com.vju.club.entity.ClubPollOption;
import com.vju.club.entity.ClubPollVote;
import com.vju.club.entity.Department;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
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
import com.vju.club.service.AuditService;
import com.vju.club.service.ClubPollService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClubPollServiceImpl implements ClubPollService {
    public static final String PERMISSION_VIEW = "poll.view";
    public static final String PERMISSION_CREATE = "poll.create";
    public static final String PERMISSION_VOTE = "poll.vote";

    private final ClubPollRepository pollRepository;
    private final ClubPollOptionRepository optionRepository;
    private final ClubPollVoteRepository voteRepository;
    private final ClubRepository clubRepository;
    private final DepartmentRepository departmentRepository;
    private final MembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;

    @Override
    @Transactional(readOnly = true)
    public List<ClubPollResponse> list(Actor actor, UUID clubId, ClubPollStatus status, UUID departmentId) {
        requirePollReadAccess(actor, clubId);
        requireClub(clubId);

        OffsetDateTime now = OffsetDateTime.now();
        List<ClubPoll> polls = pollRepository.findByClub_IdOrderByCreatedAtDesc(clubId).stream()
                .filter(p -> departmentId == null || (p.getDepartment() != null && departmentId.equals(p.getDepartment().getId())))
                .filter(p -> matchesStatusFilter(p, status, now))
                .toList();

        if (polls.isEmpty()) {
            return List.of();
        }

        List<UUID> pollIds = polls.stream().map(ClubPoll::getId).toList();
        Map<UUID, List<ClubPollOption>> optionsByPoll = new HashMap<>();
        for (ClubPollOption opt : optionRepository.findByPoll_IdInOrderBySortOrderAscIdAsc(pollIds)) {
            optionsByPoll.computeIfAbsent(opt.getPoll().getId(), k -> new ArrayList<>()).add(opt);
        }

        Map<UUID, List<ClubPollVote>> votesByPoll = new HashMap<>();
        for (ClubPollVote vote : voteRepository.findByPoll_IdIn(pollIds)) {
            votesByPoll.computeIfAbsent(vote.getPoll().getId(), k -> new ArrayList<>()).add(vote);
        }

        return polls.stream()
                .map(p -> toResponse(
                        p,
                        optionsByPoll.getOrDefault(p.getId(), List.of()),
                        votesByPoll.getOrDefault(p.getId(), List.of()),
                        actor.id(),
                        now
                ))
                .toList();
    }

    @Override
    @Transactional
    public ClubPollResponse create(Actor actor, UUID clubId, CreateClubPollRequest request) {
        authorizationService.require(actor, PERMISSION_CREATE, clubId, null);
        Club club = requireClub(clubId);
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Câu lạc bộ đang ngừng hoạt động.");
        }

        String title = request.title() == null ? "" : request.title().strip();
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POLL_TITLE", "Tiêu đề biểu quyết không được để trống.");
        }
        List<String> normalizedOptions = normalizeOptions(request.options());
        Department department = resolveDepartment(clubId, request.departmentId());
        User creator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy người tạo."));

        ClubPoll poll = new ClubPoll();
        poll.setClub(club);
        poll.setDepartment(department);
        poll.setTitle(title);
        poll.setDescription(blankToNull(request.description()));
        poll.setStatus(ClubPollStatus.OPEN);
        poll.setAllowMultiple(Boolean.TRUE.equals(request.allowMultiple()));
        poll.setAnonymous(Boolean.TRUE.equals(request.anonymous()));
        poll.setClosesAt(request.closesAt());
        poll.setCreatedByUser(creator);

        ClubPoll savedPoll = pollRepository.saveAndFlush(poll);

        List<ClubPollOption> savedOptions = new ArrayList<>(normalizedOptions.size());
        for (int i = 0; i < normalizedOptions.size(); i++) {
            ClubPollOption option = new ClubPollOption();
            option.setPoll(savedPoll);
            option.setLabel(normalizedOptions.get(i));
            option.setSortOrder(i);
            savedOptions.add(optionRepository.save(option));
        }
        optionRepository.flush();

        auditService.record(actor.id(), AuditAction.CLUB_UPDATED, savedPoll.getId(), clubId, null, snapshot(savedPoll));
        return toResponse(savedPoll, savedOptions, List.of(), actor.id(), OffsetDateTime.now());
    }

    @Override
    @Transactional
    public ClubPollResponse vote(Actor actor, UUID clubId, UUID pollId, CastPollVoteRequest request) {
        authorizationService.require(actor, PERMISSION_VOTE, clubId, null);
        ClubPoll poll = pollRepository.findByIdAndClub_Id(pollId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "POLL_NOT_FOUND", "Không tìm thấy biểu quyết."));

        OffsetDateTime now = OffsetDateTime.now();
        if (isEffectivelyClosed(poll, now)) {
            throw new ApiException(HttpStatus.CONFLICT, "POLL_CLOSED", "Biểu quyết đã đóng, không thể thay đổi bình chọn.");
        }

        Set<UUID> uniqueOptionIds = new LinkedHashSet<>(request.optionIds() == null ? List.of() : request.optionIds());
        if (uniqueOptionIds.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_VOTE", "Vui lòng chọn ít nhất một phương án.");
        }
        if (!poll.isAllowMultiple() && uniqueOptionIds.size() > 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SINGLE_CHOICE_ONLY", "Biểu quyết này chỉ cho phép chọn một phương án.");
        }

        List<ClubPollOption> options = optionRepository.findByPoll_IdOrderBySortOrderAscIdAsc(pollId);
        Map<UUID, ClubPollOption> optionMap = new HashMap<>();
        for (ClubPollOption opt : options) {
            optionMap.put(opt.getId(), opt);
        }

        for (UUID optId : uniqueOptionIds) {
            if (!optionMap.containsKey(optId)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POLL_OPTION", "Phương án bình chọn không thuộc biểu quyết này.");
            }
        }

        User voter = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy người bình chọn."));

        voteRepository.deleteByPoll_IdAndUser_Id(pollId, actor.id());
        voteRepository.flush();

        for (UUID optId : uniqueOptionIds) {
            ClubPollVote vote = new ClubPollVote();
            vote.setPoll(poll);
            vote.setOption(optionMap.get(optId));
            vote.setUser(voter);
            voteRepository.save(vote);
        }
        voteRepository.flush();

        List<ClubPollVote> updatedVotes = voteRepository.findByPoll_Id(pollId);
        return toResponse(poll, options, updatedVotes, actor.id(), now);
    }

    @Override
    @Transactional
    public ClubPollResponse updateStatus(Actor actor, UUID clubId, UUID pollId, UpdateClubPollStatusRequest request) {
        authorizationService.require(actor, PERMISSION_CREATE, clubId, null);
        ClubPoll poll = pollRepository.findByIdAndClub_Id(pollId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "POLL_NOT_FOUND", "Không tìm thấy biểu quyết."));

        Map<String, Object> before = snapshot(poll);
        poll.setStatus(request.status());
        ClubPoll saved = pollRepository.saveAndFlush(poll);
        auditService.recordChange(actor.id(), AuditAction.CLUB_UPDATED, saved.getId(), clubId, before, snapshot(saved));

        List<ClubPollOption> options = optionRepository.findByPoll_IdOrderBySortOrderAscIdAsc(pollId);
        List<ClubPollVote> votes = voteRepository.findByPoll_Id(pollId);
        return toResponse(saved, options, votes, actor.id(), OffsetDateTime.now());
    }

    @Override
    @Transactional
    public void delete(Actor actor, UUID clubId, UUID pollId) {
        authorizationService.require(actor, PERMISSION_CREATE, clubId, null);
        ClubPoll poll = pollRepository.findByIdAndClub_Id(pollId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "POLL_NOT_FOUND", "Không tìm thấy biểu quyết."));
        Map<String, Object> before = snapshot(poll);
        pollRepository.delete(poll);
        pollRepository.flush();
        auditService.record(actor.id(), AuditAction.CLUB_UPDATED, pollId, clubId, before, null);
    }

    private void requirePollReadAccess(Actor actor, UUID clubId) {
        if (authorizationService.hasPermission(actor, PERMISSION_VIEW, clubId, null)
                || authorizationService.hasPermission(actor, PERMISSION_CREATE, clubId, null)
                || authorizationService.hasPermission(actor, PERMISSION_VOTE, clubId, null)
                || membershipRepository.existsByUser_IdAndClub_IdAndStatus(actor.id(), clubId, MembershipStatus.ACTIVE)) {
            return;
        }
        authorizationService.require(actor, PERMISSION_VIEW, clubId, null);
    }

    private Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Không tìm thấy câu lạc bộ."));
    }

    private Department resolveDepartment(UUID clubId, UUID departmentId) {
        if (departmentId == null) {
            return null;
        }
        Department dept = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEPARTMENT_NOT_FOUND", "Không tìm thấy ban chuyên môn."));
        if (dept.getClub() == null || !clubId.equals(dept.getClub().getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DEPARTMENT_CLUB_MISMATCH", "Ban chuyên môn không thuộc câu lạc bộ này.");
        }
        return dept;
    }

    private List<String> normalizeOptions(List<String> rawOptions) {
        if (rawOptions == null || rawOptions.size() < 2 || rawOptions.size() > 10) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POLL_OPTIONS", "Biểu quyết cần từ 2 đến 10 phương án.");
        }
        List<String> cleaned = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (String raw : rawOptions) {
            String label = raw == null ? "" : raw.strip();
            if (label.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_POLL_OPTIONS", "Nội dung phương án không được để trống.");
            }
            if (!seen.add(label.toLowerCase())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "DUPLICATE_POLL_OPTION", "Các phương án bình chọn không được trùng lặp.");
            }
            cleaned.add(label);
        }
        return cleaned;
    }

    private boolean matchesStatusFilter(ClubPoll poll, ClubPollStatus filter, OffsetDateTime now) {
        if (filter == null) return true;
        boolean closed = isEffectivelyClosed(poll, now);
        return filter == ClubPollStatus.CLOSED ? closed : !closed;
    }

    private boolean isEffectivelyClosed(ClubPoll poll, OffsetDateTime now) {
        return poll.getStatus() == ClubPollStatus.CLOSED
                || (poll.getClosesAt() != null && !poll.getClosesAt().isAfter(now));
    }

    private String blankToNull(String value) {
        if (value == null) return null;
        String stripped = value.strip();
        return stripped.isEmpty() ? null : stripped;
    }

    private ClubPollResponse toResponse(
            ClubPoll poll,
            List<ClubPollOption> options,
            List<ClubPollVote> votes,
            UUID currentUserId,
            OffsetDateTime now
    ) {
        Map<UUID, Long> countsByOption = new HashMap<>();
        Set<UUID> uniqueVoters = new LinkedHashSet<>();
        List<UUID> myOptionIds = new ArrayList<>();

        for (ClubPollVote vote : votes) {
            UUID optionId = vote.getOption().getId();
            UUID voterId = vote.getUser().getId();
            countsByOption.merge(optionId, 1L, Long::sum);
            uniqueVoters.add(voterId);
            if (currentUserId != null && currentUserId.equals(voterId)) {
                myOptionIds.add(optionId);
            }
        }

        long totalVoters = uniqueVoters.size();
        long totalVotes = votes.size();

        List<ClubPollOptionResponse> optionResponses = options.stream()
                .map(opt -> {
                    long count = countsByOption.getOrDefault(opt.getId(), 0L);
                    int percentage = totalVoters > 0
                            ? Math.min(100, (int) Math.round((count * 100.0) / totalVoters))
                            : 0;
                    return new ClubPollOptionResponse(opt.getId(), opt.getLabel(), opt.getSortOrder(), count, percentage);
                })
                .toList();

        return new ClubPollResponse(
                poll.getId(),
                poll.getClub().getId(),
                poll.getDepartment() != null ? poll.getDepartment().getId() : null,
                poll.getDepartment() != null ? poll.getDepartment().getName() : null,
                poll.getTitle(),
                poll.getDescription(),
                poll.getStatus().name(),
                poll.isAllowMultiple(),
                poll.isAnonymous(),
                poll.getClosesAt(),
                isEffectivelyClosed(poll, now),
                poll.getCreatedByUser().getId(),
                poll.getCreatedByUser().getFullName(),
                poll.getCreatedAt(),
                poll.getUpdatedAt(),
                totalVoters,
                totalVotes,
                myOptionIds,
                optionResponses
        );
    }

    private Map<String, Object> snapshot(ClubPoll poll) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("entity", "club_poll");
        map.put("title", poll.getTitle());
        map.put("status", poll.getStatus().name());
        map.put("allowMultiple", poll.isAllowMultiple());
        map.put("anonymous", poll.isAnonymous());
        map.put("departmentId", poll.getDepartment() != null ? poll.getDepartment().getId() : null);
        return map;
    }
}
