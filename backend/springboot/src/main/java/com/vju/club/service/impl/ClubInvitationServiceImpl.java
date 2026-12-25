package com.vju.club.service.impl;

import com.vju.club.dto.request.CreateClubInvitationsRequest;
import com.vju.club.dto.response.AcceptClubInvitationResponse;
import com.vju.club.dto.response.BatchClubInvitationResponse;
import com.vju.club.dto.response.ClubInvitationResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.dto.response.PublicClubInvitationResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubInvitation;
import com.vju.club.entity.Department;
import com.vju.club.entity.DepartmentMember;
import com.vju.club.entity.Membership;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.ClubInvitationStatus;
import com.vju.club.enums.ClubInvitationType;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.common.MembershipConstants;
import com.vju.club.common.OffsetLimitRequest;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubInvitationRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.ClubInvitationService;
import com.vju.club.service.NotificationService;
import com.vju.club.service.mail.MailDispatchCommand;
import com.vju.club.service.mail.MailDispatchService;
import com.vju.club.service.mail.MailTemplateCatalog;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ClubInvitationServiceImpl implements ClubInvitationService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}$");
    private static final Pattern NAMED_EMAIL_PATTERN = Pattern.compile("^([^<]+)<([^>]+)>$");
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter VN_EXPIRY_FMT = DateTimeFormatter.ofPattern("HH:mm · dd/MM/yyyy");
    private static final int DEFAULT_EXPIRY_DAYS = 7;

    private final ClubInvitationRepository invitationRepository;
    private final ClubRepository clubRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final DepartmentMemberRepository departmentMemberRepository;
    private final UserRoleRepository userRoleRepository;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final Clock clock;

    @Autowired(required = false)
    private MailDispatchService mailDispatchService;

    @Value("${app.public-frontend-url:}")
    private String publicFrontendUrl = "";

    @Value("${app.cors.allowed-origins:http://localhost:3001}")
    private String corsAllowedOrigins = "http://localhost:3001";

    @Override
    @Transactional
    public BatchClubInvitationResponse createBatch(Actor actor, UUID clubId, CreateClubInvitationsRequest request) {
        ClubInvitationType inviteType = parseInviteType(request.inviteType());
        if (inviteType == ClubInvitationType.JOIN_DIRECT) {
            authorizationService.require(actor, MembershipConstants.PERMISSION_ADD, clubId, null);
        } else {
            requireAnyClubInvitePermission(actor, clubId);
        }

        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Club not found"));
        User inviter = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Actor user not found"));
        Department department = resolveDepartment(clubId, request.departmentId());

        int expiryDays = request.expiresInDays() == null ? DEFAULT_EXPIRY_DAYS : request.expiresInDays();
        OffsetDateTime now = OffsetDateTime.now(clock);
        OffsetDateTime expiresAt = now.plusDays(expiryDays);
        String note = blankToNull(request.note());

        List<ClubInvitationResponse> created = new ArrayList<>();
        List<BatchClubInvitationResponse.SkippedClubInvitationResponse> skipped = new ArrayList<>();
        Set<String> seenEmails = new LinkedHashSet<>();
        int emailsQueued = 0;

        for (String rawInput : request.emails()) {
            ParsedInvitee parsed = parseInvitee(rawInput);
            if (parsed == null) {
                skipped.add(new BatchClubInvitationResponse.SkippedClubInvitationResponse(
                        rawInput == null ? "" : rawInput.trim(),
                        "INVALID_EMAIL"));
                continue;
            }
            if (!seenEmails.add(parsed.email())) {
                skipped.add(new BatchClubInvitationResponse.SkippedClubInvitationResponse(
                        parsed.email(), "DUPLICATE_IN_REQUEST"));
                continue;
            }

            Optional<User> existingUser = userRepository.findByEmailIgnoreCase(parsed.email());
            if (existingUser.isPresent()
                    && membershipRepository.existsByUser_IdAndClub_IdAndStatus(
                            existingUser.get().getId(), clubId, MembershipStatus.ACTIVE)) {
                skipped.add(new BatchClubInvitationResponse.SkippedClubInvitationResponse(
                        parsed.email(), "ALREADY_ACTIVE_MEMBER"));
                continue;
            }

            // Revoke superseded pending invite for same club + email so only latest token is active.
            invitationRepository.findLatestPendingByClubAndEmail(clubId, parsed.email())
                    .ifPresent(prev -> {
                        prev.setStatus(ClubInvitationStatus.REVOKED);
                        invitationRepository.save(prev);
                    });

            String rawToken = generateRawToken();
            ClubInvitation invitation = new ClubInvitation();
            invitation.setClub(club);
            invitation.setEmail(parsed.email());
            invitation.setInviteeName(parsed.name() != null
                    ? parsed.name()
                    : existingUser.map(User::getFullName).orElse(null));
            invitation.setInviteType(inviteType);
            invitation.setDepartment(department);
            invitation.setTokenHash(sha256Hex(rawToken));
            invitation.setStatus(ClubInvitationStatus.PENDING);
            invitation.setNote(note);
            invitation.setInvitedBy(inviter);
            invitation.setExpiresAt(expiresAt);
            invitation.setLastSentAt(now);

            ClubInvitation saved = invitationRepository.saveAndFlush(invitation);
            String inviteUrl = buildInviteUrl(rawToken);
            if (dispatchInvitationEmail(saved, existingUser.map(User::getId).orElse(null), inviteUrl)) {
                emailsQueued++;
            }

            auditService.record(actor.id(), AuditAction.CLUB_INVITATION_CREATED, saved.getId(), clubId,
                    null, Map.of(
                            "email", saved.getEmail(),
                            "inviteType", saved.getInviteType().name(),
                            "departmentId", department != null ? department.getId().toString() : ""));
            created.add(toResponse(saved, inviteUrl));
        }

        return new BatchClubInvitationResponse(created, skipped, emailsQueued);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ClubInvitationResponse> listForClub(Actor actor, UUID clubId, String status, int offset, int limit) {
        requireAnyClubInvitePermission(actor, clubId);
        ClubInvitationStatus parsedStatus = parseStatusFilter(status);
        Page<ClubInvitation> page = invitationRepository.findByClubFiltered(
                clubId, parsedStatus, new OffsetLimitRequest(offset, limit, Sort.by(Sort.Order.desc("createdAt"))));
        OffsetDateTime now = OffsetDateTime.now(clock);
        List<ClubInvitationResponse> items = page.getContent().stream()
                .map(inv -> toResponse(inv, null, effectiveStatus(inv, now)))
                .toList();
        return new PageResponse<>(items, page.getTotalElements(), offset, limit);
    }

    @Override
    @Transactional
    public ClubInvitationResponse resend(Actor actor, UUID clubId, UUID invitationId) {
        ClubInvitation invitation = invitationRepository.findByIdAndClubId(invitationId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVITATION_NOT_FOUND", "Club invitation not found"));
        if (invitation.getInviteType() == ClubInvitationType.JOIN_DIRECT) {
            authorizationService.require(actor, MembershipConstants.PERMISSION_ADD, clubId, null);
        } else {
            requireAnyClubInvitePermission(actor, clubId);
        }
        if (invitation.getStatus() == ClubInvitationStatus.ACCEPTED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_ALREADY_ACCEPTED", "Invitation was already accepted");
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        String rawToken = generateRawToken();
        invitation.setTokenHash(sha256Hex(rawToken));
        invitation.setStatus(ClubInvitationStatus.PENDING);
        invitation.setExpiresAt(now.plusDays(DEFAULT_EXPIRY_DAYS));
        invitation.setLastSentAt(now);
        ClubInvitation saved = invitationRepository.saveAndFlush(invitation);

        String inviteUrl = buildInviteUrl(rawToken);
        UUID existingUserId = userRepository.findByEmailIgnoreCase(saved.getEmail()).map(User::getId).orElse(null);
        dispatchInvitationEmail(saved, existingUserId, inviteUrl);

        return toResponse(saved, inviteUrl);
    }

    @Override
    @Transactional
    public void revoke(Actor actor, UUID clubId, UUID invitationId) {
        ClubInvitation invitation = invitationRepository.findByIdAndClubId(invitationId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVITATION_NOT_FOUND", "Club invitation not found"));
        if (invitation.getInviteType() == ClubInvitationType.JOIN_DIRECT) {
            authorizationService.require(actor, MembershipConstants.PERMISSION_ADD, clubId, null);
        } else {
            requireAnyClubInvitePermission(actor, clubId);
        }
        if (invitation.getStatus() == ClubInvitationStatus.ACCEPTED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_ALREADY_ACCEPTED", "Accepted invitations cannot be revoked");
        }
        invitation.setStatus(ClubInvitationStatus.REVOKED);
        invitationRepository.saveAndFlush(invitation);
        auditService.record(actor.id(), AuditAction.CLUB_INVITATION_REVOKED, invitation.getId(), clubId,
                Map.of("email", invitation.getEmail()), Map.of("status", ClubInvitationStatus.REVOKED.name()));
    }

    @Override
    @Transactional(readOnly = true)
    public PublicClubInvitationResponse getPublicByToken(String token) {
        ClubInvitation invitation = findByRawToken(token);
        OffsetDateTime now = OffsetDateTime.now(clock);
        ClubInvitationStatus effective = effectiveStatus(invitation, now);
        Club club = invitation.getClub();
        Department dept = invitation.getDepartment();
        return new PublicClubInvitationResponse(
                invitation.getId(),
                club.getId(),
                club.getCode(),
                club.getName(),
                club.getLogoUrl(),
                dept != null ? dept.getId() : null,
                dept != null ? dept.getName() : null,
                invitation.getInviteType().name(),
                invitation.getEmail(),
                invitation.getInviteeName(),
                invitation.getNote(),
                invitation.getInvitedBy() != null ? invitation.getInvitedBy().getFullName() : null,
                effective.name(),
                effective == ClubInvitationStatus.EXPIRED,
                invitation.getExpiresAt());
    }

    @Override
    @Transactional
    public AcceptClubInvitationResponse acceptByToken(Actor actor, String token) {
        ClubInvitation invitation = findByRawToken(token);
        OffsetDateTime now = OffsetDateTime.now(clock);
        ClubInvitationStatus effective = effectiveStatus(invitation, now);
        if (effective == ClubInvitationStatus.ACCEPTED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_ALREADY_ACCEPTED",
                    "Lời mời này đã được sử dụng trước đó.");
        }
        if (effective == ClubInvitationStatus.REVOKED) {
            throw new ApiException(HttpStatus.GONE, "INVITATION_REVOKED",
                    "Lời mời này đã bị Ban Chủ nhiệm thu hồi.");
        }
        if (effective == ClubInvitationStatus.EXPIRED) {
            throw new ApiException(HttpStatus.GONE, "INVITATION_EXPIRED",
                    "Lời mời này đã hết hạn. Vui lòng liên hệ Ban Chủ nhiệm để gửi lại.");
        }

        User user = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        if (user.getEmail() == null || !user.getEmail().equalsIgnoreCase(invitation.getEmail())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_EMAIL_MISMATCH",
                    "Lời mời này dành cho email " + invitation.getEmail()
                            + ". Vui lòng đăng nhập đúng tài khoản email được mời.");
        }

        Club club = invitation.getClub();
        Department dept = invitation.getDepartment();
        UUID membershipId = null;
        String redirectPath;

        if (invitation.getInviteType() == ClubInvitationType.JOIN_DIRECT) {
            Membership membership = membershipRepository
                    .findFirstByUser_IdAndClub_IdAndStatusNot(user.getId(), club.getId(), MembershipStatus.LEFT)
                    .orElseGet(() -> {
                        Membership m = new Membership();
                        m.setUser(user);
                        m.setClub(club);
                        m.setJoinedAt(now);
                        return m;
                    });
            membership.setStatus(MembershipStatus.ACTIVE);
            if (membership.getJoinedAt() == null) {
                membership.setJoinedAt(now);
            }
            Membership savedMembership = membershipRepository.saveAndFlush(membership);
            membershipId = savedMembership.getId();

            if (userRoleRepository != null) {
                userRoleRepository.grantJoinRoles(user.getId(), club.getId(), invitation.getInvitedBy().getId());
            }
            if (dept != null && departmentMemberRepository.findByDepartment_IdAndMembership_Id(dept.getId(), savedMembership.getId()).isEmpty()) {
                DepartmentMember dm = new DepartmentMember();
                dm.setDepartment(dept);
                dm.setMembership(savedMembership);
                dm.setClubId(club.getId());
                dm.setJoinedAt(now);
                departmentMemberRepository.saveAndFlush(dm);
            }
            if (notificationService != null && invitation.getInvitedBy() != null) {
                notificationService.create(
                        invitation.getInvitedBy().getId(),
                        "Thành viên đã chấp nhận lời mời - " + club.getName(),
                        user.getFullName() + " (" + user.getEmail() + ") đã chấp nhận lời mời và chính thức tham gia " + club.getName() + ".",
                        "CLUB",
                        club.getId(),
                        "club-invite-accepted:" + invitation.getId());
            }
            redirectPath = "/clubs/" + club.getId();
        } else {
            redirectPath = "/clubs/" + club.getId() + "/apply"
                    + (dept != null ? "?departmentId=" + dept.getId() : "");
        }

        invitation.setStatus(ClubInvitationStatus.ACCEPTED);
        invitation.setAcceptedAt(now);
        invitation.setAcceptedUser(user);
        invitationRepository.saveAndFlush(invitation);

        auditService.record(user.getId(), AuditAction.CLUB_INVITATION_ACCEPTED, invitation.getId(), club.getId(),
                Map.of("status", ClubInvitationStatus.PENDING.name()),
                Map.of("status", ClubInvitationStatus.ACCEPTED.name(), "inviteType", invitation.getInviteType().name()));

        return new AcceptClubInvitationResponse(
                invitation.getId(),
                club.getId(),
                club.getCode(),
                club.getName(),
                invitation.getInviteType().name(),
                membershipId,
                dept != null ? dept.getId() : null,
                redirectPath);
    }

    private void requireAnyClubInvitePermission(Actor actor, UUID clubId) {
        if (!authorizationService.hasPermission(actor, MembershipConstants.PERMISSION_ADD, clubId, null)
                && !authorizationService.hasPermission(actor, "application.review", clubId, null)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "Missing required club permission: member.add or application.review");
        }
    }

    private Department resolveDepartment(UUID clubId, UUID departmentId) {
        if (departmentId == null) return null;
        return departmentRepository.findById(departmentId)
                .filter(d -> d.getClub() != null && d.getClub().getId().equals(clubId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEPARTMENT_NOT_FOUND",
                        "Department does not belong to this club"));
    }

    private ClubInvitation findByRawToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "INVITATION_NOT_FOUND", "Invitation not found");
        }
        return invitationRepository.findByTokenHash(sha256Hex(rawToken.trim()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVITATION_NOT_FOUND",
                        "Liên kết lời mời không tồn tại hoặc không hợp lệ."));
    }

    private boolean dispatchInvitationEmail(ClubInvitation invitation, UUID recipientUserId, String inviteUrl) {
        if (mailDispatchService == null) return false;
        Map<String, String> vars = new LinkedHashMap<>();
        String displayName = invitation.getInviteeName() != null && !invitation.getInviteeName().isBlank()
                ? invitation.getInviteeName()
                : invitation.getEmail().substring(0, invitation.getEmail().indexOf('@'));
        vars.put("fullName", displayName);
        vars.put("clubName", invitation.getClub().getName());
        vars.put("departmentName", invitation.getDepartment() != null
                ? invitation.getDepartment().getName()
                : "Toàn CLB");
        vars.put("inviteTypeLabel", invitation.getInviteType() == ClubInvitationType.JOIN_DIRECT
                ? "gia nhập thành viên chính thức"
                : "ứng tuyển gia nhập CLB");
        vars.put("message", invitation.getNote() != null && !invitation.getNote().isBlank()
                ? invitation.getNote()
                : "Ban Chủ nhiệm trân trọng mời bạn kết nối và tham gia cùng CLB trên VJU ClubHub.");
        vars.put("expiresAt", invitation.getExpiresAt().atZoneSameInstant(VN_ZONE).format(VN_EXPIRY_FMT));
        vars.put("actionUrl", inviteUrl);
        mailDispatchService.dispatchAsync(MailDispatchCommand.of(
                invitation.getClub().getId(),
                MailTemplateCatalog.CLUB_MEMBER_INVITATION,
                recipientUserId,
                invitation.getEmail(),
                displayName,
                vars));
        return true;
    }

    private String buildInviteUrl(String rawToken) {
        String base = publicFrontendUrl;
        if (base == null || base.isBlank()) {
            base = corsAllowedOrigins == null || corsAllowedOrigins.isBlank()
                    ? "http://localhost:3001"
                    : corsAllowedOrigins.split(",")[0].trim();
        }
        return base.trim().replaceAll("/+$", "") + "/invite/" + rawToken;
    }

    private ClubInvitationResponse toResponse(ClubInvitation inv, String inviteUrl) {
        return toResponse(inv, inviteUrl, effectiveStatus(inv, OffsetDateTime.now(clock)));
    }

    private ClubInvitationResponse toResponse(ClubInvitation inv, String inviteUrl, ClubInvitationStatus status) {
        return new ClubInvitationResponse(
                inv.getId(),
                inv.getClub().getId(),
                inv.getClub().getCode(),
                inv.getClub().getName(),
                inv.getEmail(),
                inv.getInviteeName(),
                inv.getInviteType().name(),
                inv.getDepartment() != null ? inv.getDepartment().getId() : null,
                inv.getDepartment() != null ? inv.getDepartment().getName() : null,
                status.name(),
                inv.getNote(),
                inv.getInvitedBy() != null ? inv.getInvitedBy().getId() : null,
                inv.getInvitedBy() != null ? inv.getInvitedBy().getFullName() : null,
                inv.getExpiresAt(),
                inv.getAcceptedAt(),
                inv.getAcceptedUser() != null ? inv.getAcceptedUser().getId() : null,
                inv.getLastSentAt(),
                inv.getCreatedAt(),
                inviteUrl);
    }

    private static ClubInvitationStatus effectiveStatus(ClubInvitation inv, OffsetDateTime now) {
        if (inv.getStatus() == ClubInvitationStatus.PENDING
                && inv.getExpiresAt() != null
                && !inv.getExpiresAt().isAfter(now)) {
            return ClubInvitationStatus.EXPIRED;
        }
        return inv.getStatus();
    }

    private static ClubInvitationType parseInviteType(String raw) {
        try {
            return ClubInvitationType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INVITE_TYPE",
                    "inviteType must be JOIN_DIRECT or APPLY_FORM");
        }
    }

    private static ClubInvitationStatus parseStatusFilter(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return ClubInvitationStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INVITATION_STATUS",
                    "status must be PENDING, ACCEPTED, REVOKED, or EXPIRED");
        }
    }

    private record ParsedInvitee(String email, String name) { }

    private static ParsedInvitee parseInvitee(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        String name = null;
        String email = trimmed;
        Matcher m = NAMED_EMAIL_PATTERN.matcher(trimmed);
        if (m.matches()) {
            name = blankToNull(m.group(1));
            email = m.group(2).trim();
        }
        email = email.toLowerCase(Locale.ROOT);
        if (!EMAIL_PATTERN.matcher(email).matches()) return null;
        return new ParsedInvitee(email, name);
    }

    private static String generateRawToken() {
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private static String blankToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
