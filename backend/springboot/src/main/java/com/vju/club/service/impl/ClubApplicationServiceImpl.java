package com.vju.club.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vju.club.common.OffsetLimitRequest;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.error.ApiException;
import com.vju.club.enums.AuditAction;
import com.vju.club.service.AuditService;
import com.vju.club.entity.Club;
import com.vju.club.enums.ClubStatus;
import com.vju.club.repository.ClubRepository;
import com.vju.club.dto.request.CreateClubApplicationRequest;
import com.vju.club.dto.request.EvaluateInterviewRequest;
import com.vju.club.dto.request.FormFieldDefinition;
import com.vju.club.dto.request.ReviewClubApplicationRequest;
import com.vju.club.dto.request.ScheduleInterviewRequest;
import com.vju.club.dto.request.UpdateClubApplicationRequest;
import com.vju.club.dto.request.UpsertClubApplicationFormRequest;
import com.vju.club.dto.response.ClubApplicationFileResponse;
import com.vju.club.dto.response.ClubApplicationFormResponse;
import com.vju.club.dto.response.ClubApplicationResponse;
import com.vju.club.dto.response.ClubApplicationSummaryResponse;
import com.vju.club.entity.ClubApplication;
import com.vju.club.entity.ClubApplicationFile;
import com.vju.club.entity.ClubApplicationForm;
import com.vju.club.enums.ClubApplicationStatus;
import com.vju.club.mapper.ClubApplicationMapper;
import com.vju.club.repository.ClubApplicationFileRepository;
import com.vju.club.repository.ClubApplicationFormRepository;
import com.vju.club.repository.ClubApplicationRepository;
import com.vju.club.service.ClubApplicationService;
import com.vju.club.specification.ClubApplicationSpecifications;
import com.vju.club.entity.Department;
import com.vju.club.enums.DepartmentStatus;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.entity.DepartmentMember;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.dto.record.DocumentContent;
import com.vju.club.dto.record.UploadedFile;
import com.vju.club.enums.DocumentFileType;
import com.vju.club.exception.DocumentStorageException;
import com.vju.club.exception.UnsupportedDocumentTypeException;
import com.vju.club.service.DocumentFileInspector;
import com.vju.club.storage.DocumentStorage;
import com.vju.club.entity.Membership;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.service.NotificationService;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.entity.User;
import com.vju.club.enums.UserStatus;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.dto.response.SystemSettingsResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import com.vju.club.service.SystemSettingsService;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Collections;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ClubApplicationServiceImpl implements ClubApplicationService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter INTERVIEW_TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");
    private static final Set<String> VALID_FORM_STATUSES = Set.of("DRAFT", "OPEN", "CLOSED");
    private static final Set<String> VALID_FILE_CATEGORIES = Set.of(
            "FORM_TEMPLATE_DOC",
            "FORM_POSTER_IMAGE",
            "APPLICANT_DOC",
            "APPLICANT_CV_PDF",
            "APPLICANT_IMAGE",
            "APPLICANT_ATTACHMENT"
    );
    private static final Set<DocumentFileType> ALLOWED_APPLICATION_FILE_TYPES = EnumSet.of(
            DocumentFileType.PDF,
            DocumentFileType.DOC,
            DocumentFileType.DOCX,
            DocumentFileType.PNG,
            DocumentFileType.JPG,
            DocumentFileType.GIF,
            DocumentFileType.WEBP
    );

    private final ClubApplicationRepository applicationRepository;
    private final ClubRepository clubRepository;
    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;
    private final Clock clock;
    private final NotificationService notificationService;
    private final ClubApplicationMapper clubApplicationMapper;
    private final UserRoleRepository userRoleRepository;
    private final ClubApplicationFormRepository formRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.vju.club.service.mail.MailDispatchService mailDispatchService;
    private final ClubApplicationFileRepository fileRepository;
    private final DepartmentRepository departmentRepository;
    private final DepartmentMemberRepository departmentMemberRepository;
    private final DocumentFileInspector fileInspector;
    private final DocumentStorage documentStorage;
    private final SystemSettingsService settingsService;

    // -----------------------------------------------------------------------------------------
    // 1. Club Application Form Builder (CRUD + Template Docs/PDF/Poster Images)
    // -----------------------------------------------------------------------------------------

    @Override
    @Transactional(readOnly = true)
    public ClubApplicationFormResponse getActiveFormForClub(Actor actor, UUID clubId) {
        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        List<ClubApplicationFormResponse.DepartmentOption> departments = activeDepartmentOptions(clubId);
        if (formRepository == null) {
            return synthesizedDefaultForm(club, departments);
        }
        return formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "OPEN")
                .or(() -> formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "CLOSED"))
                .map(form -> toFormResponse(form, club, filesForForm(form.getId()), departments, countSubmittedForForm(form.getId())))
                .orElseGet(() -> synthesizedDefaultForm(club, departments));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ClubApplicationFormResponse> listFormsForClub(Actor actor, UUID clubId) {
        requireAnyPermission(actor, clubId, "application.manage_form", "application.view");
        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        if (formRepository == null) return Collections.emptyList();
        List<ClubApplicationForm> forms = formRepository.findByClub_IdOrderByIsDefaultDescCreatedAtDesc(clubId);
        List<ClubApplicationFormResponse.DepartmentOption> departments = activeDepartmentOptions(clubId);
        List<UUID> formIds = forms.stream().map(ClubApplicationForm::getId).toList();
        Map<UUID, List<ClubApplicationFileResponse>> filesByForm = filesByFormIds(formIds);
        Map<UUID, Long> countsByForm = countSubmittedByFormIds(formIds);
        return forms.stream()
                .map(form -> toFormResponse(
                        form,
                        club,
                        filesByForm.getOrDefault(form.getId(), Collections.emptyList()),
                        departments,
                        countsByForm.getOrDefault(form.getId(), 0L)))
                .toList();
    }

    @Override
    @Transactional
    public ClubApplicationFormResponse createForm(Actor actor, UUID clubId, UpsertClubApplicationFormRequest request) {
        requireAnyPermission(actor, clubId, "application.manage_form", "application.review");
        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw conflict("CLUB_INACTIVE", "Club is inactive");
        }
        ClubApplicationForm form = new ClubApplicationForm();
        form.setClub(club);
        applyFormRequest(form, request);
        if (form.isDefault()) {
            unsetOtherDefaultForms(clubId, null);
        }
        ClubApplicationForm saved = formRepository.saveAndFlush(form);
        auditService.record(actor.id(), AuditAction.APPLICATION_FORM_CREATED, saved.getId(), clubId, null,
                Map.of("title", saved.getTitle(), "status", saved.getStatus(), "isDefault", saved.isDefault()));
        return toFormResponse(saved, club, Collections.emptyList(), activeDepartmentOptions(clubId), 0L);
    }

    @Override
    @Transactional
    public ClubApplicationFormResponse updateForm(Actor actor, UUID clubId, UUID formId,
                                                  UpsertClubApplicationFormRequest request) {
        requireAnyPermission(actor, clubId, "application.manage_form", "application.review");
        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        ClubApplicationForm form = formRepository.findByIdAndClub_Id(formId, clubId)
                .orElseThrow(() -> notFound("APPLICATION_FORM_NOT_FOUND", "Application form not found"));
        Map<String, Object> before = Map.of(
                "title", form.getTitle(),
                "status", form.getStatus(),
                "isDefault", form.isDefault()
        );
        applyFormRequest(form, request);
        if (club.getStatus() != ClubStatus.ACTIVE && "OPEN".equalsIgnoreCase(form.getStatus())) {
            throw conflict("CLUB_INACTIVE", "Club is inactive");
        }
        if (form.isDefault()) {
            unsetOtherDefaultForms(clubId, form.getId());
        }
        ClubApplicationForm saved = formRepository.saveAndFlush(form);
        auditService.record(actor.id(), AuditAction.APPLICATION_FORM_UPDATED, saved.getId(), clubId, before,
                Map.of("title", saved.getTitle(), "status", saved.getStatus(), "isDefault", saved.isDefault()));
        return toFormResponse(saved, club, filesForForm(saved.getId()), activeDepartmentOptions(clubId), countSubmittedForForm(saved.getId()));
    }

    @Override
    @Transactional
    public void deleteForm(Actor actor, UUID clubId, UUID formId) {
        requireAnyPermission(actor, clubId, "application.manage_form", "application.review");
        ClubApplicationForm form = formRepository.findByIdAndClub_Id(formId, clubId)
                .orElseThrow(() -> notFound("APPLICATION_FORM_NOT_FOUND", "Application form not found"));
        if (fileRepository != null && documentStorage != null) {
            for (ClubApplicationFile file : fileRepository.findByForm_IdOrderByCreatedAtAsc(formId)) {
                safeDeleteStorageKey(file.getStoragePath());
            }
        }
        Map<String, Object> before = Map.of("title", form.getTitle(), "status", form.getStatus());
        formRepository.delete(form);
        formRepository.flush();
        auditService.record(actor.id(), AuditAction.APPLICATION_FORM_DELETED, formId, clubId, before, null);
    }

    @Override
    @Transactional
    public ClubApplicationFileResponse uploadFormFile(Actor actor, UUID clubId, UUID formId,
                                                      String fileCategory, UploadedFile file) {
        requireAnyPermission(actor, clubId, "application.manage_form", "application.review");
        ClubApplicationForm form = formRepository.findByIdAndClub_Id(formId, clubId)
                .orElseThrow(() -> notFound("APPLICATION_FORM_NOT_FOUND", "Application form not found"));
        String normalizedCategory = normalizeFileCategory(fileCategory, "FORM_TEMPLATE_DOC");
        ClubApplicationFile saved = inspectAndStoreFile(actor.id(), form.getClub(), form, null, normalizedCategory, file);
        return clubApplicationMapper.toFileResponse(saved);
    }

    @Override
    @Transactional
    public void deleteFormFile(Actor actor, UUID clubId, UUID formId, UUID fileId) {
        requireAnyPermission(actor, clubId, "application.manage_form", "application.review");
        formRepository.findByIdAndClub_Id(formId, clubId)
                .orElseThrow(() -> notFound("APPLICATION_FORM_NOT_FOUND", "Application form not found"));
        ClubApplicationFile file = fileRepository.findByIdAndForm_Id(fileId, formId)
                .orElseThrow(() -> notFound("APPLICATION_FILE_NOT_FOUND", "Application form file not found"));
        safeDeleteStorageKey(file.getStoragePath());
        fileRepository.delete(file);
        fileRepository.flush();
    }

    // -----------------------------------------------------------------------------------------
    // 2. Club Applications (Detailed CRUD + File Attachments + Review/Approve)
    // -----------------------------------------------------------------------------------------

    @Override
    @Transactional
    public ClubApplicationResponse create(Actor actor, UUID clubId, CreateClubApplicationRequest request) {
        UUID targetApplicantId = request.applicantId() != null ? request.applicantId() : actor.id();
        boolean createdByManager = !targetApplicantId.equals(actor.id());
        if (createdByManager) {
            requireAnyPermission(actor, clubId, "application.create");
        }
        User applicant = findUser(targetApplicantId);
        if (applicant.getStatus() != UserStatus.ACTIVE) {
            throw conflict("USER_INACTIVE", "User account is inactive");
        }
        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw conflict("CLUB_INACTIVE", "Club is inactive");
        }
        if (membershipRepository.findFirstByUser_IdAndClub_IdAndStatusNot(
                targetApplicantId, clubId, MembershipStatus.LEFT).isPresent()) {
            throw conflict("ALREADY_CLUB_MEMBER", "User already has a membership in this club");
        }
        if (applicationRepository.findByApplicant_IdAndClub_IdAndStatus(
                targetApplicantId, clubId, ClubApplicationStatus.PENDING).isPresent()) {
            throw conflict("APPLICATION_ALREADY_PENDING", "An application is already pending");
        }
        ClubApplicationForm form = null;
        if (formRepository != null) {
            // A manager entering an application on someone's behalf may use any form at any time.
            form = createdByManager
                    ? resolveFormForClub(clubId, request.formId())
                    : resolveAcceptingForm(club, request.formId());
        }
        if (!createdByManager) {
            enforceStudentLimits(targetApplicantId, club, form);
        }

        ClubApplication application = new ClubApplication();
        application.setApplicant(applicant);
        application.setClub(club);
        application.setMessage(request.message().trim());
        application.setStatus(ClubApplicationStatus.PENDING);

        if (form != null) {
            application.setForm(form);
            if (!createdByManager) {
                validateRequiredCustomFields(form, request.customAnswers(),
                        request.preferredDepartmentId(), request.secondaryDepartmentId());
            }
        }
        applyDetailedFields(
                application,
                clubId,
                request.preferredDepartmentId(),
                request.secondaryDepartmentId(),
                request.applicantPhone(),
                request.facultyMajor(),
                request.academicYear(),
                request.gpa(),
                request.socialPortfolioUrl(),
                request.selfIntroduction(),
                request.skillsExperience(),
                request.availability(),
                request.customAnswers()
        );

        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_CREATED, saved.getId(), clubId, null,
                Map.of("applicantId", targetApplicantId, "clubId", clubId, "status", saved.getStatus()));
        if (!createdByManager && notificationService != null && userRoleRepository != null) {
            Set<UUID> leaderIds = new java.util.LinkedHashSet<>();
            for (var ur : userRoleRepository.findActiveLeadershipInClub(clubId)) {
                if (ur.getDepartment() == null
                        || ur.getDepartment().getId().equals(request.preferredDepartmentId())
                        || ur.getDepartment().getId().equals(request.secondaryDepartmentId())) {
                    leaderIds.add(ur.getUser().getId());
                }
            }
            leaderIds.remove(targetApplicantId);
            String title = "Đơn ứng tuyển mới vào " + club.getName();
            String msg = applicant.getFullName() + " vừa nộp đơn đăng ký gia nhập " + club.getName() + ".";
            String eventKey = "APPLICATION_CREATED:" + saved.getId();
            for (UUID leaderId : leaderIds) {
                notificationService.create(leaderId, title, msg, "CLUB_APPLICATION_REVIEW", clubId, eventKey);
            }
        }
        if (!createdByManager && mailDispatchService != null && applicant.getEmail() != null && !applicant.getEmail().isBlank()) {
            Map<String, String> mailVars = new LinkedHashMap<>();
            mailVars.put("fullName", applicant.getFullName() != null ? applicant.getFullName() : applicant.getEmail());
            mailVars.put("clubName", club.getName());
            mailVars.put("departmentName", saved.getPreferredDepartment() != null ? saved.getPreferredDepartment().getName() : "Ban chung");
            mailVars.put("message", "Hồ sơ đăng ký gia nhập của bạn đã được ghi nhận. Ban Chủ nhiệm sẽ xem xét và thông báo kết quả sớm nhất.");
            mailVars.put("actionUrl", "");
            mailDispatchService.dispatchAsync(com.vju.club.service.mail.MailDispatchCommand.of(
                    clubId,
                    com.vju.club.service.mail.MailTemplateCatalog.CLUB_APPLICATION_RECEIVED,
                    applicant.getId(),
                    applicant.getEmail(),
                    applicant.getFullName(),
                    mailVars));
        }
        List<ClubApplicationFileResponse> attachments = filesForApplication(saved.getId());
        return createdByManager
                ? clubApplicationMapper.toResponse(saved, null, attachments)
                : clubApplicationMapper.toApplicantResponse(saved, null, attachments);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ClubApplicationSummaryResponse> listMine(
            Actor actor, ClubApplicationStatus status, UUID clubId, String sort, int offset, int limit) {
        OffsetLimitRequest page = new OffsetLimitRequest(offset, limit, applicationSort(sort));
        Specification<ClubApplication> spec = Specification.where(ClubApplicationSpecifications.forApplicant(actor.id()))
                .and(ClubApplicationSpecifications.hasStatus(status))
                .and(ClubApplicationSpecifications.forClub(clubId));
        Page<ClubApplication> applicationPage = applicationRepository.findAll(spec, page);
        Map<UUID, List<ClubApplicationFileResponse>> filesByApp = filesByApplicationIds(
                applicationPage.getContent().stream().map(ClubApplication::getId).toList());
        List<ClubApplicationSummaryResponse> items = applicationPage.getContent().stream()
                .map(app -> clubApplicationMapper.toSummary(
                        app,
                        filesByApp.getOrDefault(app.getId(), Collections.emptyList()).size()))
                .toList();
        return new PageResponse<>(items, applicationPage.getTotalElements(), offset, limit);
    }

    @Override
    @Transactional(readOnly = true)
    public ClubApplicationResponse getMine(Actor actor, UUID applicationId) {
        ClubApplication application = applicationRepository.findByIdAndApplicant_Id(applicationId, actor.id())
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        return clubApplicationMapper.toApplicantResponse(application, null, filesForApplication(application.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse updateMine(Actor actor, UUID applicationId, UpdateClubApplicationRequest request) {
        ClubApplication application = applicationRepository.findForUpdateByIdAndApplicant_Id(applicationId, actor.id())
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        if (application.getStatus() != ClubApplicationStatus.PENDING) {
            throw conflict("APPLICATION_CANNOT_BE_UPDATED", "Only pending applications can be updated");
        }
        Map<String, Object> before = pendingAuditValues(application);
        if (request.message() != null) {
            if (request.message().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MESSAGE", "Application message cannot be blank");
            }
            application.setMessage(request.message().trim());
        }
        if (application.getForm() != null && request.customAnswers() != null) {
            UUID prefId = request.preferredDepartmentId() != null
                    ? request.preferredDepartmentId()
                    : (application.getPreferredDepartment() != null ? application.getPreferredDepartment().getId() : null);
            UUID secId = request.secondaryDepartmentId() != null
                    ? request.secondaryDepartmentId()
                    : (application.getSecondaryDepartment() != null ? application.getSecondaryDepartment().getId() : null);
            validateRequiredCustomFields(application.getForm(), request.customAnswers(), prefId, secId);
        }
        applyDetailedFields(
                application,
                application.getClub().getId(),
                request.preferredDepartmentId(),
                request.secondaryDepartmentId(),
                request.applicantPhone(),
                request.facultyMajor(),
                request.academicYear(),
                request.gpa(),
                request.socialPortfolioUrl(),
                request.selfIntroduction(),
                request.skillsExperience(),
                request.availability(),
                request.customAnswers()
        );
        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_UPDATED, saved.getId(), saved.getClub().getId(),
                before, pendingAuditValues(saved));
        return clubApplicationMapper.toApplicantResponse(saved, null, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse cancel(Actor actor, UUID applicationId) {
        ClubApplication application = applicationRepository.findForUpdateByIdAndApplicant_Id(applicationId, actor.id())
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        if (application.getStatus() != ClubApplicationStatus.PENDING) {
            throw conflict("APPLICATION_CANNOT_BE_CANCELLED", "Only pending applications can be cancelled");
        }
        Map<String, Object> before = pendingAuditValues(application);
        application.setStatus(ClubApplicationStatus.CANCELLED);
        application.setCancelledAt(now());
        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_CANCELLED, saved.getId(), saved.getClub().getId(),
                before, applicationAuditValues(saved, saved.getStatus(), null));
        return clubApplicationMapper.toApplicantResponse(saved, null, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public com.vju.club.dto.response.ApplicationStatusCountsResponse reviewSummary(Actor actor) {
        // same rule as listForClub: a global grant sees every club, otherwise only clubs granted at CLUB scope
        List<ClubApplicationRepository.StatusCount> rows;
        List<ClubApplication> recent;
        OffsetLimitRequest newest = new OffsetLimitRequest(0, 6, applicationSort(null));
        if (authorizationService.hasGlobalPermission(actor, "application.view")) {
            rows = applicationRepository.countByStatus();
            recent = applicationRepository.findAll((Specification<ClubApplication>) (root, query, cb) -> cb.conjunction(), newest).getContent();
        } else {
            java.util.Set<UUID> clubIds = authorizationService.getPermittedClubIds(actor, "application.view");
            if (clubIds.isEmpty()) {
                rows = List.of();
                recent = List.of();
            } else {
                rows = applicationRepository.countByStatusForClubs(clubIds);
                Specification<ClubApplication> inClubs = (root, query, cb) -> root.get("club").get("id").in(clubIds);
                recent = applicationRepository.findAll(inClubs, newest).getContent();
            }
        }
        Map<UUID, List<ClubApplicationFileResponse>> filesByApp = filesByApplicationIds(
                recent.stream().map(ClubApplication::getId).toList());
        List<ClubApplicationSummaryResponse> recentItems = recent.stream()
                .map(app -> clubApplicationMapper.toSummary(
                        app, filesByApp.getOrDefault(app.getId(), Collections.emptyList()).size()))
                .toList();
        Map<ClubApplicationStatus, Long> byStatus = new java.util.EnumMap<>(ClubApplicationStatus.class);
        rows.forEach(row -> byStatus.put(row.getStatus(), row.getTotal()));
        long pending = byStatus.getOrDefault(ClubApplicationStatus.PENDING, 0L);
        long approved = byStatus.getOrDefault(ClubApplicationStatus.APPROVED, 0L);
        long rejected = byStatus.getOrDefault(ClubApplicationStatus.REJECTED, 0L);
        long cancelled = byStatus.getOrDefault(ClubApplicationStatus.CANCELLED, 0L);
        return new com.vju.club.dto.response.ApplicationStatusCountsResponse(
                pending, approved, rejected, cancelled, pending + approved + rejected + cancelled, recentItems);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ClubApplicationResponse> listForClub(Actor actor, UUID clubId,
                                                             ClubApplicationStatus status, String search,
                                                             OffsetDateTime createdFrom, OffsetDateTime createdTo,
                                                             String sort, int offset, int limit) {
        if (!authorizationService.hasPermission(actor, "application.view", clubId, null)) {
            throw forbidden();
        }
        if (!clubRepository.existsById(clubId)) {
            throw notFound("CLUB_NOT_FOUND", "Club not found");
        }
        OffsetLimitRequest page = new OffsetLimitRequest(offset, limit, applicationSort(sort));
        Specification<ClubApplication> spec = Specification.where(ClubApplicationSpecifications.forClub(clubId))
                .and(ClubApplicationSpecifications.hasStatus(status))
                .and(ClubApplicationSpecifications.applicantKeyword(search))
                .and(ClubApplicationSpecifications.createdBetween(createdFrom, createdTo));
        Page<ClubApplication> applicationPage = applicationRepository.findAll(spec, page);
        Map<UUID, List<ClubApplicationFileResponse>> filesByApp = filesByApplicationIds(
                applicationPage.getContent().stream().map(ClubApplication::getId).toList());
        List<ClubApplicationResponse> items = applicationPage.getContent().stream()
                .map(app -> clubApplicationMapper.toResponse(
                        app,
                        null,
                        filesByApp.getOrDefault(app.getId(), Collections.emptyList())))
                .toList();
        return new PageResponse<>(items, applicationPage.getTotalElements(), offset, limit);
    }

    @Override
    @Transactional(readOnly = true)
    public ClubApplicationResponse getForClub(Actor actor, UUID clubId, UUID applicationId) {
        requireAnyPermission(actor, clubId, "application.view", "application.view_detail");
        ClubApplication application = applicationRepository.findByIdAndClub_Id(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        return clubApplicationMapper.toResponse(application, null, filesForApplication(application.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse updateForClub(Actor actor, UUID clubId, UUID applicationId,
                                                 UpdateClubApplicationRequest request) {
        requireAnyPermission(actor, clubId, "application.update", "application.review");
        ClubApplication application = applicationRepository.findForReview(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        if (request.status() != null && request.status() != application.getStatus()) {
            throw conflict("APPLICATION_STATUS_TRANSITION_NOT_ALLOWED",
                    "Application status must be transitioned via dedicated approve, reject, or cancel endpoints");
        }
        Map<String, Object> before = applicationAuditValues(application, application.getStatus(), null);

        if (request.message() != null && !request.message().isBlank()) {
            application.setMessage(request.message().trim());
        }
        applyDetailedFields(
                application,
                clubId,
                request.preferredDepartmentId(),
                request.secondaryDepartmentId(),
                request.applicantPhone(),
                request.facultyMajor(),
                request.academicYear(),
                request.gpa(),
                request.socialPortfolioUrl(),
                request.selfIntroduction(),
                request.skillsExperience(),
                request.availability(),
                request.customAnswers()
        );

        if (request.reviewNote() != null) {
            application.setReviewNote(blankToNull(request.reviewNote()));
        }
        if (request.internalNote() != null) {
            application.setInternalNote(blankToNull(request.internalNote()));
        }

        Membership linkedMembership = null;
        if (request.assignDepartmentId() != null && application.getStatus() == ClubApplicationStatus.APPROVED) {
            Department targetDept = resolveClubDepartment(clubId, request.assignDepartmentId());
            if (targetDept != null && departmentMemberRepository != null) {
                linkedMembership = membershipRepository
                        .findFirstByUser_IdAndClub_IdAndStatusNot(
                                application.getApplicant().getId(), clubId, MembershipStatus.LEFT)
                        .orElse(null);
                if (linkedMembership == null || linkedMembership.getStatus() != MembershipStatus.ACTIVE) {
                    throw conflict("MEMBERSHIP_NOT_ACTIVE", "Only active memberships can be assigned to a department");
                }
                if (departmentMemberRepository
                        .findByDepartment_IdAndMembership_Id(targetDept.getId(), linkedMembership.getId()).isEmpty()) {
                    DepartmentMember dm = new DepartmentMember();
                    dm.setDepartment(targetDept);
                    dm.setMembership(linkedMembership);
                    dm.setClubId(clubId);
                    dm.setJoinedAt(now());
                    departmentMemberRepository.saveAndFlush(dm);
                }
            }
        }

        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_UPDATED, saved.getId(), clubId,
                before, applicationAuditValues(saved, saved.getStatus(), linkedMembership != null ? linkedMembership.getId() : null));
        return clubApplicationMapper.toResponse(saved, linkedMembership, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationFileResponse uploadApplicationFile(Actor actor, UUID applicationId,
                                                             String fileCategory, UploadedFile file) {
        ClubApplication application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        UUID clubId = application.getClub().getId();
        boolean isOwner = application.getApplicant().getId().equals(actor.id());
        if (!isOwner && !authorizationService.hasPermission(actor, "application.update", clubId, null)
                && !authorizationService.hasPermission(actor, "application.review", clubId, null)) {
            throw forbidden();
        }
        if (isOwner && application.getStatus() != ClubApplicationStatus.PENDING) {
            throw conflict("APPLICATION_NOT_PENDING", "Attachments can only be added while the application is pending");
        }
        int maxAttachments = application.getForm() != null ? application.getForm().getMaxAttachments() : 5;
        if (application.getForm() != null && !application.getForm().isAllowAttachments()) {
            throw conflict("ATTACHMENTS_DISABLED", "This application form does not accept file attachments");
        }
        if (fileRepository != null && fileRepository.countByApplication_Id(applicationId) >= maxAttachments) {
            throw conflict("MAX_ATTACHMENTS_EXCEEDED", "Maximum number of attachments (" + maxAttachments + ") reached");
        }
        String normalizedCategory = normalizeFileCategory(fileCategory, "APPLICANT_ATTACHMENT");
        ClubApplicationFile saved = inspectAndStoreFile(
                actor.id(), application.getClub(), null, application, normalizedCategory, file);
        return clubApplicationMapper.toFileResponse(saved);
    }

    @Override
    @Transactional
    public void deleteApplicationFile(Actor actor, UUID applicationId, UUID fileId) {
        ClubApplication application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        UUID clubId = application.getClub().getId();
        boolean isOwner = application.getApplicant().getId().equals(actor.id());
        if (!isOwner && !authorizationService.hasPermission(actor, "application.update", clubId, null)
                && !authorizationService.hasPermission(actor, "application.review", clubId, null)) {
            throw forbidden();
        }
        if (isOwner && application.getStatus() != ClubApplicationStatus.PENDING) {
            throw conflict("APPLICATION_NOT_PENDING", "Attachments can only be removed while the application is pending");
        }
        ClubApplicationFile file = fileRepository.findByIdAndApplication_Id(fileId, applicationId)
                .orElseThrow(() -> notFound("APPLICATION_FILE_NOT_FOUND", "Application attachment not found"));
        safeDeleteStorageKey(file.getStoragePath());
        fileRepository.delete(file);
        fileRepository.flush();
    }

    @Override
    @Transactional(readOnly = true)
    public DocumentContent downloadFile(Actor actor, UUID fileId) {
        if (fileRepository == null || documentStorage == null) {
            throw notFound("APPLICATION_FILE_NOT_FOUND", "Application file not found");
        }
        ClubApplicationFile file = fileRepository.findById(fileId)
                .orElseThrow(() -> notFound("APPLICATION_FILE_NOT_FOUND", "Application file not found"));
        if (file.getApplication() != null) {
            ClubApplication application = file.getApplication();
            UUID clubId = file.getClub().getId();
            boolean isOwner = application.getApplicant().getId().equals(actor.id());
            boolean isReviewer = authorizationService.hasPermission(actor, "application.view", clubId, null)
                    || authorizationService.hasPermission(actor, "application.view_detail", clubId, null)
                    || authorizationService.hasPermission(actor, "application.review", clubId, null);
            if (!isOwner && !isReviewer) {
                throw forbidden();
            }
        }
        DocumentStorage.StoredObject stored = documentStorage.open(file.getStoragePath());
        return new DocumentContent(
                file.getOriginalName(),
                file.getContentType(),
                file.getSizeBytes(),
                file.getChecksumSha256(),
                1,
                stored.content()
        );
    }

    @Override
    @Transactional
    public ClubApplicationResponse approve(Actor actor, UUID clubId, UUID applicationId,
                                           ReviewClubApplicationRequest request) {
        requireAnyPermission(actor, clubId, "application.approve", "application.review");
        ClubApplication application = applicationRepository.findForReview(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        ensurePending(application);
        if (application.getClub().getStatus() != ClubStatus.ACTIVE) {
            throw conflict("CLUB_INACTIVE", "Club is inactive");
        }
        if (application.getApplicant().getStatus() != UserStatus.ACTIVE) {
            throw conflict("USER_INACTIVE", "The applicant's account is inactive");
        }
        if (membershipRepository.findFirstByUser_IdAndClub_IdAndStatusNot(
                application.getApplicant().getId(), clubId, MembershipStatus.LEFT).isPresent()) {
            throw conflict("DUPLICATE_MEMBERSHIP", "User already has a current membership in this club");
        }
        enforceClubLimit(application.getApplicant().getId());
        if (application.getForm() != null && application.getForm().isRequireAttachment()
                && fileRepository != null && fileRepository.countByApplication_Id(applicationId) == 0) {
            throw conflict("APPLICATION_ATTACHMENT_REQUIRED", "This form requires an attachment before the application can be approved");
        }

        User reviewer = findUser(actor.id());
        Membership membership = new Membership();
        membership.setUser(application.getApplicant());
        membership.setClub(application.getClub());
        membership.setStatus(MembershipStatus.ACTIVE);
        membership.setJoinedAt(now());
        Membership savedMembership = membershipRepository.saveAndFlush(membership);
        if (userRoleRepository != null) {
            userRoleRepository.grantJoinRoles(application.getApplicant().getId(), clubId, actor.id());
        }

        Department targetDepartment = resolveApprovalDepartment(clubId, application, request);
        if (targetDepartment != null && departmentMemberRepository != null) {
            if (departmentMemberRepository.findByDepartment_IdAndMembership_Id(
                    targetDepartment.getId(), savedMembership.getId()).isEmpty()) {
                DepartmentMember dm = new DepartmentMember();
                dm.setDepartment(targetDepartment);
                dm.setMembership(savedMembership);
                dm.setClubId(clubId);
                dm.setJoinedAt(now());
                DepartmentMember savedDm = departmentMemberRepository.saveAndFlush(dm);
                auditService.record(actor.id(), AuditAction.DEPARTMENT_MEMBER_ADDED, savedDm.getId(), clubId, null,
                        Map.of("departmentId", targetDepartment.getId(), "membershipId", savedMembership.getId()));
            }
        }

        Map<String, Object> approvalBefore = pendingAuditValues(application);
        application.setStatus(ClubApplicationStatus.APPROVED);
        application.setReviewedBy(reviewer);
        application.setReviewedAt(now());
        application.setReviewNote(normalizeNote(request));
        application.setInternalNote(normalizeInternalNote(request));
        ClubApplication saved = applicationRepository.saveAndFlush(application);
        Map<String, Object> membershipAfter = new LinkedHashMap<>();
        membershipAfter.put("userId", application.getApplicant().getId());
        membershipAfter.put("clubId", clubId);
        membershipAfter.put("applicationId", saved.getId());
        membershipAfter.put("status", MembershipStatus.ACTIVE);
        membershipAfter.put("joinRolesGranted", true);
        auditService.record(actor.id(), AuditAction.MEMBERSHIP_CREATED, savedMembership.getId(), clubId, null,
                membershipAfter);
        Map<String, Object> approvalAfter = applicationAuditValues(application, saved.getStatus(), savedMembership.getId());
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_APPROVED, saved.getId(), clubId,
                approvalBefore, approvalAfter);
        if (notificationService != null) {
            notificationService.create(application.getApplicant().getId(), "Đơn đăng ký được duyệt",
                    "Bạn đã được chấp nhận vào " + application.getClub().getName() + ".",
                    "CLUB_APPLICATION", saved.getId(), "APPLICATION_REVIEWED:" + saved.getId());
        }
        return clubApplicationMapper.toResponse(saved, savedMembership, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse reject(Actor actor, UUID clubId, UUID applicationId,
                                          ReviewClubApplicationRequest request) {
        requireAnyPermission(actor, clubId, "application.reject", "application.review");
        ClubApplication application = applicationRepository.findForReview(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        ensurePending(application);
        User reviewer = findUser(actor.id());
        Map<String, Object> rejectionBefore = pendingAuditValues(application);
        application.setStatus(ClubApplicationStatus.REJECTED);
        application.setReviewedBy(reviewer);
        application.setReviewedAt(now());
        application.setReviewNote(normalizeNote(request));
        application.setInternalNote(normalizeInternalNote(request));
        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_REJECTED, saved.getId(), clubId,
                rejectionBefore,
                applicationAuditValues(saved, saved.getStatus(), null));
        if (notificationService != null) {
            notificationService.create(application.getApplicant().getId(), "Đơn đăng ký bị từ chối",
                    "Đơn đăng ký vào " + application.getClub().getName() + " đã bị từ chối.",
                    "CLUB_APPLICATION", saved.getId(), "APPLICATION_REVIEWED:" + saved.getId());
        }
        return clubApplicationMapper.toResponse(saved, null, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse scheduleInterview(Actor actor, UUID clubId, UUID applicationId,
                                                     ScheduleInterviewRequest request) {
        requireAnyPermission(actor, clubId, "application.review");
        ClubApplication application = applicationRepository.findForReview(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        ensureInterviewAllowedStatus(application);

        OffsetDateTime normalizedAt = request.interviewAt().withOffsetSameInstant(ZoneOffset.UTC);
        String normalizedLocation = request.interviewLocation().trim();
        String normalizedNote = blankToNull(request.interviewNote());

        Map<String, Object> before = interviewAuditValues(application);
        boolean timeChanged = application.getInterviewAt() == null
                || !application.getInterviewAt().toInstant().equals(normalizedAt.toInstant());
        boolean locationChanged = !Objects.equals(application.getInterviewLocation(), normalizedLocation);

        application.setInterviewAt(normalizedAt);
        application.setInterviewLocation(normalizedLocation);
        application.setInterviewNote(normalizedNote);
        if (timeChanged || locationChanged) {
            application.setInterviewReminderSentAt(null);
            application.setInterviewRsvpStatus(com.vju.club.enums.InterviewRsvpStatus.PENDING);
            application.setInterviewRsvpNote(null);
            application.setInterviewRsvpAt(null);
        } else if (application.getInterviewRsvpStatus() == null) {
            application.setInterviewRsvpStatus(com.vju.club.enums.InterviewRsvpStatus.PENDING);
        }

        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_UPDATED, saved.getId(), clubId,
                before, interviewAuditValues(saved));

        if (notificationService != null) {
            String formattedTime = formatInterviewTime(normalizedAt);
            String title = "Lịch phỏng vấn / gặp mặt - " + saved.getClub().getName();
            StringBuilder msg = new StringBuilder();
            msg.append(saved.getClub().getName())
                    .append(" đã sắp xếp lịch phỏng vấn / gặp mặt đầu tiên vào ")
                    .append(formattedTime)
                    .append(" tại ")
                    .append(normalizedLocation)
                    .append(".");
            if (normalizedNote != null) {
                msg.append(" Ghi chú: ").append(normalizedNote);
            }
            msg.append(" Xem chi tiết: /applications?applicationId=").append(saved.getId());
            String eventKey = "app-interview:" + saved.getId() + ":" + normalizedAt.toEpochSecond();
            notificationService.create(
                    saved.getApplicant().getId(),
                    title,
                    msg.toString(),
                    "CLUB_APPLICATION",
                    saved.getId(),
                    eventKey
            );
        }
        return clubApplicationMapper.toResponse(saved, null, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public com.vju.club.dto.response.BatchScheduleInterviewResponse batchScheduleInterviews(
            Actor actor,
            UUID clubId,
            com.vju.club.dto.request.BatchScheduleInterviewRequest request) {
        requireAnyPermission(actor, clubId, "application.review");
        int interval = request.intervalMinutes() == null ? 0 : request.intervalMinutes();
        List<ClubApplicationResponse> scheduled = new java.util.ArrayList<>();
        List<com.vju.club.dto.response.BatchScheduleInterviewResponse.SkippedInterviewItem> skipped = new java.util.ArrayList<>();
        Set<UUID> seen = new java.util.LinkedHashSet<>();
        int slotIndex = 0;

        for (UUID appId : request.applicationIds()) {
            if (appId == null || !seen.add(appId)) {
                continue;
            }
            java.util.Optional<ClubApplication> opt = applicationRepository.findForReview(appId, clubId);
            if (opt.isEmpty()) {
                skipped.add(new com.vju.club.dto.response.BatchScheduleInterviewResponse.SkippedInterviewItem(
                        appId, "NOT_FOUND"));
                continue;
            }
            ClubApplication app = opt.get();
            if (app.getStatus() == ClubApplicationStatus.REJECTED || app.getStatus() == ClubApplicationStatus.CANCELLED) {
                skipped.add(new com.vju.club.dto.response.BatchScheduleInterviewResponse.SkippedInterviewItem(
                        appId, "STATUS_" + app.getStatus().name()));
                continue;
            }
            OffsetDateTime slotAt = request.firstInterviewAt().plusMinutes((long) slotIndex * interval);
            slotIndex++;
            ScheduleInterviewRequest single = new ScheduleInterviewRequest(
                    slotAt, request.interviewLocation(), request.interviewNote());
            scheduled.add(scheduleInterview(actor, clubId, appId, single));
        }
        return new com.vju.club.dto.response.BatchScheduleInterviewResponse(scheduled, skipped);
    }

    @Override
    @Transactional
    public ClubApplicationResponse respondInterviewRsvp(
            Actor actor,
            UUID applicationId,
            com.vju.club.dto.request.RespondInterviewRsvpRequest request) {
        ClubApplication application = applicationRepository.findByIdAndApplicant_Id(applicationId, actor.id())
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        ensureInterviewAllowedStatus(application);
        if (application.getInterviewAt() == null) {
            throw conflict("INTERVIEW_NOT_SCHEDULED", "Interview schedule has not been set for this application");
        }
        com.vju.club.enums.InterviewRsvpStatus nextRsvp;
        try {
            nextRsvp = com.vju.club.enums.InterviewRsvpStatus.valueOf(
                    request.rsvpStatus().trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INTERVIEW_RSVP",
                    "rsvpStatus must be CONFIRMED or RESCHEDULE_REQUESTED");
        }
        if (nextRsvp == com.vju.club.enums.InterviewRsvpStatus.PENDING) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INTERVIEW_RSVP",
                    "rsvpStatus must be CONFIRMED or RESCHEDULE_REQUESTED");
        }
        String note = blankToNull(request.note());
        if (nextRsvp == com.vju.club.enums.InterviewRsvpStatus.RESCHEDULE_REQUESTED && note == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "RESCHEDULE_NOTE_REQUIRED",
                    "Vui lòng ghi rõ lý do hoặc khung giờ mong muốn khi xin đổi lịch phỏng vấn.");
        }

        Map<String, Object> before = interviewAuditValues(application);
        application.setInterviewRsvpStatus(nextRsvp);
        application.setInterviewRsvpNote(note);
        application.setInterviewRsvpAt(now());
        ClubApplication saved = applicationRepository.saveAndFlush(application);

        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_UPDATED, saved.getId(), saved.getClub().getId(),
                before, Map.of("interviewRsvpStatus", nextRsvp.name(), "interviewRsvpNote", note == null ? "" : note));

        if (notificationService != null && userRoleRepository != null) {
            UUID clubId = saved.getClub().getId();
            Set<UUID> leaderIds = new java.util.LinkedHashSet<>();
            for (var ur : userRoleRepository.findActiveLeadershipInClub(clubId)) {
                if (ur.getDepartment() == null
                        || (saved.getPreferredDepartment() != null && ur.getDepartment().getId().equals(saved.getPreferredDepartment().getId()))
                        || (saved.getSecondaryDepartment() != null && ur.getDepartment().getId().equals(saved.getSecondaryDepartment().getId()))) {
                    leaderIds.add(ur.getUser().getId());
                }
            }
            leaderIds.remove(actor.id());
            String applicantName = saved.getApplicant().getFullName();
            String formattedTime = formatInterviewTime(saved.getInterviewAt());
            String title = nextRsvp == com.vju.club.enums.InterviewRsvpStatus.CONFIRMED
                    ? "Ứng viên xác nhận lịch phỏng vấn - " + saved.getClub().getName()
                    : "Ứng viên xin đổi lịch phỏng vấn - " + saved.getClub().getName();
            String msg = nextRsvp == com.vju.club.enums.InterviewRsvpStatus.CONFIRMED
                    ? applicantName + " đã xác nhận tham gia phỏng vấn lúc " + formattedTime + "."
                    : applicantName + " xin đổi lịch phỏng vấn (" + formattedTime + "). Ghi chú: " + note;
            String eventKey = "app-interview-rsvp:" + saved.getId() + ":" + nextRsvp.name() + ":" + now().toEpochSecond();
            for (UUID leaderId : leaderIds) {
                notificationService.create(leaderId, title, msg, "CLUB_APPLICATION_REVIEW", clubId, eventKey);
            }
        }
        return clubApplicationMapper.toApplicantResponse(saved, null, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse remindInterview(Actor actor, UUID clubId, UUID applicationId) {
        requireAnyPermission(actor, clubId, "application.review");
        ClubApplication application = applicationRepository.findForReview(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        ensureInterviewAllowedStatus(application);
        if (application.getInterviewAt() == null) {
            throw conflict("INTERVIEW_NOT_SCHEDULED", "Interview schedule has not been set for this application");
        }

        Map<String, Object> before = interviewAuditValues(application);
        OffsetDateTime now = now();
        application.setInterviewReminderSentAt(now);
        ClubApplication saved = applicationRepository.saveAndFlush(application);

        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_UPDATED, saved.getId(), clubId,
                before, interviewAuditValues(saved));

        if (notificationService != null) {
            String formattedTime = formatInterviewTime(saved.getInterviewAt());
            String location = saved.getInterviewLocation() != null ? saved.getInterviewLocation() : "địa điểm đã hẹn";
            String title = "Nhắc lịch phỏng vấn / gặp mặt - " + saved.getClub().getName();
            StringBuilder msg = new StringBuilder();
            msg.append("Nhắc lịch hẹn với ")
                    .append(saved.getClub().getName())
                    .append(" vào ")
                    .append(formattedTime)
                    .append(" tại ")
                    .append(location)
                    .append(".");
            if (saved.getInterviewNote() != null) {
                msg.append(" Ghi chú: ").append(saved.getInterviewNote());
            }
            msg.append(" Xem chi tiết: /applications?applicationId=").append(saved.getId());
            String eventKey = "app-interview-remind:" + saved.getId() + ":"
                    + now.truncatedTo(ChronoUnit.HOURS).toEpochSecond();
            notificationService.create(
                    saved.getApplicant().getId(),
                    title,
                    msg.toString(),
                    "CLUB_APPLICATION",
                    saved.getId(),
                    eventKey
            );
        }
        return clubApplicationMapper.toResponse(saved, null, filesForApplication(saved.getId()));
    }

    @Override
    @Transactional
    public ClubApplicationResponse evaluateInterview(
            Actor actor,
            UUID clubId,
            UUID applicationId,
            EvaluateInterviewRequest request) {
        requireAnyPermission(actor, clubId, "application.review");
        ClubApplication application = applicationRepository.findForReview(applicationId, clubId)
                .orElseThrow(() -> notFound("CLUB_APPLICATION_NOT_FOUND", "Club application not found"));
        ensureInterviewAllowedStatus(application);

        Map<String, Object> before = interviewEvaluationAuditValues(application);
        application.setInterviewScoreMotivation(request.scoreMotivation().shortValue());
        application.setInterviewScoreSkills(request.scoreSkills().shortValue());
        application.setInterviewScoreFit(request.scoreFit().shortValue());
        application.setInterviewEvaluationNote(blankToNull(request.evaluationNote()));
        application.setInterviewEvaluatedAt(now());
        application.setInterviewEvaluatedBy(actor.id());

        ClubApplication saved = applicationRepository.saveAndFlush(application);
        auditService.record(actor.id(), AuditAction.CLUB_APPLICATION_UPDATED, saved.getId(), clubId,
                before, interviewEvaluationAuditValues(saved));
        return clubApplicationMapper.toResponse(saved, null, filesForApplication(saved.getId()));
    }

    // -----------------------------------------------------------------------------------------
    // Private Helpers
    // -----------------------------------------------------------------------------------------

    private void applyFormRequest(ClubApplicationForm form, UpsertClubApplicationFormRequest request) {
        form.setTitle(request.title().trim());
        form.setDescription(blankToNull(request.description()));
        String status = request.status() == null || request.status().isBlank()
                ? "OPEN"
                : request.status().trim().toUpperCase(Locale.ROOT);
        if (!VALID_FORM_STATUSES.contains(status)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FORM_STATUS",
                    "Form status must be DRAFT, OPEN, or CLOSED");
        }
        form.setStatus(status);
        if (request.openAt() != null && request.closeAt() != null && !request.closeAt().isAfter(request.openAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FORM_WINDOW",
                    "The closing time must be after the opening time");
        }
        form.setOpenAt(request.openAt());
        form.setCloseAt(request.closeAt());
        form.setFieldsConfig(serializeFields(request.fields()));
        if (request.allowAttachments() != null) form.setAllowAttachments(request.allowAttachments());
        if (request.requireAttachment() != null) form.setRequireAttachment(request.requireAttachment());
        if (request.maxAttachments() != null) form.setMaxAttachments(request.maxAttachments());
        if (request.isDefault() != null) form.setDefault(request.isDefault());
        if (request.maxApplications() != null) {
            form.setMaxApplications(request.maxApplications() <= 0 ? null : request.maxApplications());
        }
        if (request.maxSubmissionsPerApplicant() != null) {
            form.setMaxSubmissionsPerApplicant(request.maxSubmissionsPerApplicant());
        }
    }

    private void unsetOtherDefaultForms(UUID clubId, UUID excludeFormId) {
        if (formRepository == null) return;
        for (ClubApplicationForm existing : formRepository.findByClub_IdOrderByIsDefaultDescCreatedAtDesc(clubId)) {
            if (existing.isDefault() && (excludeFormId == null || !existing.getId().equals(excludeFormId))) {
                existing.setDefault(false);
                formRepository.save(existing);
            }
        }
    }

    private ClubApplicationForm resolveFormForClub(UUID clubId, UUID requestedFormId) {
        if (formRepository == null) return null;
        if (requestedFormId != null) {
            return formRepository.findByIdAndClub_Id(requestedFormId, clubId)
                    .orElseThrow(() -> notFound("APPLICATION_FORM_NOT_FOUND", "Application form not found for this club"));
        }
        return formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "OPEN")
                .orElse(null);
    }

    /** Enforces system-wide, club-level, and recruitment-round submission limits. */
    private void enforceStudentLimits(UUID applicantId, Club club, ClubApplicationForm form) {
        UUID clubId = club.getId();
        Integer clubMaxAttempts = club.getMaxApplicationsPerApplicant();
        if (clubMaxAttempts != null && clubMaxAttempts > 0) {
            long priorClubApps = applicationRepository.countByClub_IdAndApplicant_IdAndStatusNot(
                    clubId, applicantId, ClubApplicationStatus.CANCELLED);
            if (priorClubApps >= clubMaxAttempts) {
                throw conflict("CLUB_APPLICATION_ATTEMPT_LIMIT",
                        "Bạn đã đạt giới hạn tối đa " + clubMaxAttempts + " lần nộp đơn vào câu lạc bộ này");
            }
        }
        if (form != null && form.getMaxSubmissionsPerApplicant() > 0) {
            long priorFormApps = applicationRepository.countByForm_IdAndApplicant_IdAndStatusNot(
                    form.getId(), applicantId, ClubApplicationStatus.CANCELLED);
            if (priorFormApps >= form.getMaxSubmissionsPerApplicant()) {
                throw conflict("APPLICATION_FORM_ATTEMPT_LIMIT",
                        "Mỗi sinh viên chỉ được nộp tối đa " + form.getMaxSubmissionsPerApplicant() + " đơn trong đợt tuyển này");
            }
        }
        SystemSettingsResponse settings = settingsService != null ? settingsService.current() : null;
        if (settings == null) return;
        int maxPending = settings.maxPendingApplications();
        if (maxPending > 0 && applicationRepository.countByApplicant_IdAndStatus(applicantId, ClubApplicationStatus.PENDING) >= maxPending) {
            throw conflict("APPLICATION_PENDING_LIMIT", "At most " + maxPending + " applications may be pending at once");
        }
        int cooldownDays = settings.reapplyCooldownDays();
        if (cooldownDays > 0) {
            applicationRepository.findFirstByApplicant_IdAndClub_IdAndStatusOrderByReviewedAtDesc(
                            applicantId, clubId, ClubApplicationStatus.REJECTED)
                    .map(ClubApplication::getReviewedAt)
                    .map(reviewedAt -> reviewedAt.plusDays(cooldownDays))
                    .filter(allowedFrom -> now().isBefore(allowedFrom))
                    .ifPresent(allowedFrom -> {
                        throw conflict("APPLICATION_REAPPLY_TOO_SOON", "A new application to this club is allowed from " + allowedFrom);
                    });
        }
        enforceClubLimit(applicantId);
    }

    private void enforceClubLimit(UUID userId) {
        SystemSettingsResponse settings = settingsService != null ? settingsService.current() : null;
        if (settings == null) return;
        int maxClubs = settings.maxActiveClubs();
        if (maxClubs > 0 && membershipRepository.countByUser_IdAndStatusNot(userId, MembershipStatus.LEFT) >= maxClubs) {
            throw conflict("MEMBERSHIP_LIMIT_REACHED", "A student may belong to at most " + maxClubs + " clubs");
        }
    }

    /**
     * The form a student applies through: the requested one, else the club's open form.
     * When requireOpenRecruitmentForm is enabled on the club, an explicitly OPEN form is required.
     */
    private ClubApplicationForm resolveAcceptingForm(Club club, UUID requestedFormId) {
        UUID clubId = club.getId();
        ClubApplicationForm form;
        if (requestedFormId != null) {
            form = formRepository.findByIdAndClub_Id(requestedFormId, clubId)
                    .orElseThrow(() -> notFound("APPLICATION_FORM_NOT_FOUND", "Application form not found for this club"));
        } else {
            form = formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "OPEN").orElse(null);
            if (form == null) {
                if (!club.isRequireOpenRecruitmentForm()
                        && formRepository.findFirstByClub_IdOrderByIsDefaultDescCreatedAtDesc(clubId).isEmpty()) {
                    return null;
                }
                throw conflict("APPLICATION_FORM_CLOSED", "The club is not accepting applications");
            }
        }
        if (!"OPEN".equalsIgnoreCase(form.getStatus())) {
            throw conflict("APPLICATION_FORM_CLOSED", "The club is not accepting applications");
        }
        OffsetDateTime now = now();
        if (form.getOpenAt() != null && now.isBefore(form.getOpenAt())) {
            throw conflict("APPLICATION_NOT_OPEN_YET", "Applications open at " + form.getOpenAt());
        }
        if (form.getCloseAt() != null && !now.isBefore(form.getCloseAt())) {
            throw conflict("APPLICATION_FORM_CLOSED", "Applications closed at " + form.getCloseAt());
        }
        if (form.getMaxApplications() != null && form.getMaxApplications() > 0) {
            long submitted = countSubmittedForForm(form.getId());
            if (submitted >= form.getMaxApplications()) {
                throw conflict("APPLICATION_FORM_QUOTA_REACHED",
                        "Đợt tuyển này đã nhận đủ chỉ tiêu (" + form.getMaxApplications() + " hồ sơ)");
            }
        }
        return form;
    }

    private void validateRequiredCustomFields(ClubApplicationForm form, Map<String, Object> customAnswers,
                                              UUID preferredDepartmentId, UUID secondaryDepartmentId) {
        List<FormFieldDefinition> fields = parseFields(form.getFieldsConfig());
        Map<String, Object> answers = customAnswers != null ? customAnswers : Collections.emptyMap();
        Set<String> selectedDeptIds = new HashSet<>();
        if (preferredDepartmentId != null) selectedDeptIds.add(preferredDepartmentId.toString());
        if (secondaryDepartmentId != null) selectedDeptIds.add(secondaryDepartmentId.toString());
        Object rawSelected = answers.get("selectedDepartmentIds");
        if (rawSelected instanceof Collection<?> col) {
            for (Object item : col) {
                if (item != null && !item.toString().isBlank()) selectedDeptIds.add(item.toString().trim());
            }
        }
        for (FormFieldDefinition field : fields) {
            if (field.departmentId() != null && !field.departmentId().isBlank()
                    && !selectedDeptIds.contains(field.departmentId().trim())) {
                continue;
            }
            if (field.required() && field.key() != null && !field.key().isBlank()) {
                Object val = answers.get(field.key());
                if (val == null || val.toString().isBlank()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_REQUIRED_FORM_FIELD",
                            "Vui lòng điền trường bắt buộc: " + (field.label() != null ? field.label() : field.key()));
                }
            }
        }
    }

    private void applyDetailedFields(ClubApplication application,
                                     UUID clubId,
                                     UUID preferredDepartmentId,
                                     UUID secondaryDepartmentId,
                                     String applicantPhone,
                                     String facultyMajor,
                                     String academicYear,
                                     String gpa,
                                     String socialPortfolioUrl,
                                     String selfIntroduction,
                                     String skillsExperience,
                                     String availability,
                                     Map<String, Object> customAnswers) {
        if (preferredDepartmentId != null) {
            application.setPreferredDepartment(resolveClubDepartment(clubId, preferredDepartmentId));
        }
        if (secondaryDepartmentId != null) {
            application.setSecondaryDepartment(resolveClubDepartment(clubId, secondaryDepartmentId));
        }
        if (applicantPhone != null) application.setApplicantPhone(blankToNull(applicantPhone));
        if (facultyMajor != null) application.setFacultyMajor(blankToNull(facultyMajor));
        if (academicYear != null) application.setAcademicYear(blankToNull(academicYear));
        if (gpa != null) application.setGpa(blankToNull(gpa));
        if (socialPortfolioUrl != null) application.setSocialPortfolioUrl(blankToNull(socialPortfolioUrl));
        if (selfIntroduction != null) application.setSelfIntroduction(blankToNull(selfIntroduction));
        if (skillsExperience != null) application.setSkillsExperience(blankToNull(skillsExperience));
        if (availability != null) application.setAvailability(blankToNull(availability));
        if (customAnswers != null) {
            application.setCustomAnswers(serializeMap(customAnswers));
        }
    }

    private Department resolveClubDepartment(UUID clubId, UUID departmentId) {
        if (departmentRepository == null) return null;
        Department dept = departmentRepository.findById(departmentId)
                .orElseThrow(() -> notFound("DEPARTMENT_NOT_FOUND", "Department not found"));
        if (!dept.getClub().getId().equals(clubId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CROSS_CLUB_DEPARTMENT",
                    "Selected department does not belong to this club");
        }
        if (dept.getStatus() != DepartmentStatus.ACTIVE) {
            throw conflict("DEPARTMENT_INACTIVE", "Selected department is inactive");
        }
        return dept;
    }

    private Department resolveApprovalDepartment(UUID clubId, ClubApplication application,
                                                 ReviewClubApplicationRequest request) {
        if (departmentRepository == null) return null;
        if (request != null && Boolean.TRUE.equals(request.skipDepartmentAssignment())) {
            return null;
        }
        if (request != null && request.departmentId() != null) {
            return resolveClubDepartment(clubId, request.departmentId());
        }
        if (application.getPreferredDepartment() != null
                && application.getPreferredDepartment().getStatus() == DepartmentStatus.ACTIVE
                && application.getPreferredDepartment().getClub().getId().equals(clubId)) {
            return application.getPreferredDepartment();
        }
        return null;
    }

    private ClubApplicationFile inspectAndStoreFile(UUID actorId, Club club, ClubApplicationForm form,
                                                    ClubApplication application, String fileCategory,
                                                    UploadedFile file) {
        if (file == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "file: must not be null");
        }
        DocumentFileInspector.InspectedFile inspected = fileInspector.inspect(file.originalName(), file.content()::open);
        if (!ALLOWED_APPLICATION_FILE_TYPES.contains(inspected.type())) {
            throw new UnsupportedDocumentTypeException(
                    "Only PDF, Word (.doc, .docx), and image (.png, .jpg, .gif, .webp) files are supported for applications");
        }
        UUID storageToken = UUID.randomUUID();
        String ownerFolder = form != null ? "forms/" + form.getId() : "applications/" + application.getId();
        String storageKey = "clubs/" + club.getId() + "/" + ownerFolder + "/" + storageToken + "-" + inspected.name();
        try (InputStream stream = file.content().open()) {
            documentStorage.put(storageKey, stream, inspected.size(), inspected.type().contentType());
        } catch (IOException exception) {
            throw new DocumentStorageException("Could not read uploaded file", exception);
        }
        ClubApplicationFile entity = new ClubApplicationFile();
        entity.setClub(club);
        entity.setForm(form);
        entity.setApplication(application);
        entity.setFileCategory(fileCategory);
        entity.setOriginalName(inspected.name());
        entity.setFileType(inspected.type().name());
        entity.setContentType(inspected.type().contentType());
        entity.setSizeBytes(inspected.size());
        entity.setStoragePath(storageKey);
        entity.setChecksumSha256(inspected.sha256());
        entity.setUploadedBy(actorId);
        return fileRepository.saveAndFlush(entity);
    }

    private void deleteApplicationFilesFromStorage(UUID applicationId) {
        if (fileRepository == null || documentStorage == null) return;
        for (ClubApplicationFile file : fileRepository.findByApplication_IdOrderByCreatedAtAsc(applicationId)) {
            safeDeleteStorageKey(file.getStoragePath());
        }
    }

    private void safeDeleteStorageKey(String key) {
        if (documentStorage == null || key == null) return;
        try {
            documentStorage.delete(key);
        } catch (Exception ignored) {
            // Keep DB deletion resilient even if storage file was already missing.
        }
    }

    private List<ClubApplicationFileResponse> filesForForm(UUID formId) {
        if (fileRepository == null || formId == null) return Collections.emptyList();
        return fileRepository.findByForm_IdOrderByCreatedAtAsc(formId).stream()
                .map(clubApplicationMapper::toFileResponse)
                .toList();
    }

    private Map<UUID, List<ClubApplicationFileResponse>> filesByFormIds(List<UUID> formIds) {
        if (fileRepository == null || formIds.isEmpty()) return Collections.emptyMap();
        return fileRepository.findByForm_IdInOrderByCreatedAtAsc(formIds).stream()
                .map(clubApplicationMapper::toFileResponse)
                .collect(Collectors.groupingBy(ClubApplicationFileResponse::formId));
    }

    private List<ClubApplicationFileResponse> filesForApplication(UUID applicationId) {
        if (fileRepository == null || applicationId == null) return Collections.emptyList();
        return fileRepository.findByApplication_IdOrderByCreatedAtAsc(applicationId).stream()
                .map(clubApplicationMapper::toFileResponse)
                .toList();
    }

    private Map<UUID, List<ClubApplicationFileResponse>> filesByApplicationIds(List<UUID> applicationIds) {
        if (fileRepository == null || applicationIds.isEmpty()) return Collections.emptyMap();
        return fileRepository.findByApplication_IdInOrderByCreatedAtAsc(applicationIds).stream()
                .map(clubApplicationMapper::toFileResponse)
                .collect(Collectors.groupingBy(ClubApplicationFileResponse::applicationId));
    }

    private List<ClubApplicationFormResponse.DepartmentOption> activeDepartmentOptions(UUID clubId) {
        if (departmentRepository == null) return Collections.emptyList();
        return departmentRepository.findByClub_IdAndStatusOrderByNameAsc(clubId, DepartmentStatus.ACTIVE).stream()
                .map(d -> new ClubApplicationFormResponse.DepartmentOption(d.getId(), d.getName(), d.getDescription()))
                .toList();
    }

    private long countSubmittedForForm(UUID formId) {
        if (formId == null || applicationRepository == null) return 0L;
        return applicationRepository.countByForm_IdAndStatusNot(formId, ClubApplicationStatus.CANCELLED);
    }

    private Map<UUID, Long> countSubmittedByFormIds(List<UUID> formIds) {
        if (formIds == null || formIds.isEmpty() || applicationRepository == null) return Collections.emptyMap();
        Map<UUID, Long> counts = new LinkedHashMap<>();
        for (Object[] row : applicationRepository.countByFormIdsExcludingStatus(formIds, ClubApplicationStatus.CANCELLED)) {
            if (row[0] instanceof UUID id && row[1] instanceof Number num) {
                counts.put(id, num.longValue());
            }
        }
        return counts;
    }

    private ClubApplicationFormResponse toFormResponse(
            ClubApplicationForm form,
            Club club,
            List<ClubApplicationFileResponse> templateFiles,
            List<ClubApplicationFormResponse.DepartmentOption> departments,
            long submittedCount) {
        return new ClubApplicationFormResponse(
                form.getId(),
                club.getId(),
                club.getCode(),
                club.getName(),
                form.getTitle(),
                form.getDescription(),
                form.getStatus(),
                form.getOpenAt(),
                form.getCloseAt(),
                parseFields(form.getFieldsConfig()),
                form.isAllowAttachments(),
                form.isRequireAttachment(),
                form.getMaxAttachments(),
                form.isDefault(),
                templateFiles,
                departments,
                form.getCreatedAt(),
                form.getUpdatedAt(),
                form.getMaxApplications(),
                form.getMaxSubmissionsPerApplicant(),
                submittedCount
        );
    }

    private static ClubApplicationFormResponse synthesizedDefaultForm(
            Club club,
            List<ClubApplicationFormResponse.DepartmentOption> departments) {
        boolean closedByPolicy = club.isRequireOpenRecruitmentForm();
        return new ClubApplicationFormResponse(
                null,
                club.getId(),
                club.getCode(),
                club.getName(),
                "Đơn đăng ký thành viên " + club.getName(),
                closedByPolicy
                        ? "Câu lạc bộ hiện chưa mở đợt tuyển thành viên. Vui lòng theo dõi CLB để nhận thông báo khi đợt tuyển mới bắt đầu."
                        : "Điền đầy đủ thông tin cá nhân, nguyện vọng phân ban và đính kèm CV / Đơn đăng ký (.docx, .pdf, hình ảnh minh chứng) nếu có.",
                closedByPolicy ? "CLOSED" : "OPEN",
                null,
                null,
                Collections.emptyList(),
                true,
                false,
                5,
                true,
                Collections.emptyList(),
                departments,
                null,
                null,
                null,
                1,
                0L
        );
    }

    private static String normalizeFileCategory(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if (!VALID_FILE_CATEGORIES.contains(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE_CATEGORY",
                    "Unsupported fileCategory: " + raw);
        }
        return upper;
    }

    private static List<FormFieldDefinition> parseFields(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return JSON.readValue(json, new TypeReference<>() { });
        } catch (IOException exception) {
            return Collections.emptyList();
        }
    }

    private static String serializeFields(List<FormFieldDefinition> fields) {
        if (fields == null || fields.isEmpty()) return "[]";
        try {
            return JSON.writeValueAsString(fields);
        } catch (JsonProcessingException exception) {
            return "[]";
        }
    }

    private static String serializeMap(Map<String, Object> map) {
        if (map == null || map.isEmpty()) return "{}";
        if (map.size() > 50) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "customAnswers: at most 50 fields allowed");
        }
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            String key = entry.getKey();
            if (key == null || key.isBlank() || key.length() > 100) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "customAnswers: invalid field key");
            }
            validateCustomAnswerValue(key, entry.getValue());
        }
        try {
            String json = JSON.writeValueAsString(map);
            if (json.length() > 32_768) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "customAnswers: payload exceeds maximum size");
            }
            return json;
        } catch (JsonProcessingException exception) {
            return "{}";
        }
    }

    private static void validateCustomAnswerValue(String key, Object value) {
        if (value == null || value instanceof Boolean || value instanceof Number) {
            return;
        }
        if (value instanceof String s) {
            if (s.length() > 2_000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                        "customAnswers." + key + ": must be at most 2000 characters");
            }
            return;
        }
        if (value instanceof java.util.Collection<?> list) {
            if (list.size() > 30) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                        "customAnswers." + key + ": at most 30 selections allowed");
            }
            for (Object item : list) {
                if (item != null && !(item instanceof String || item instanceof Number || item instanceof Boolean)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                            "customAnswers." + key + ": nested objects are not allowed");
                }
                if (item instanceof String str && str.length() > 500) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                            "customAnswers." + key + ": option value exceeds 500 characters");
                }
            }
            return;
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                "customAnswers." + key + ": unsupported value type");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private User findUser(UUID id) {
        return userRepository.findById(id).orElseThrow(() -> notFound("USER_NOT_FOUND", "User not found"));
    }

    private OffsetDateTime now() {
        return OffsetDateTime.now(clock).withOffsetSameInstant(ZoneOffset.UTC);
    }

    private void requireAnyPermission(Actor actor, UUID clubId, String... keys) {
        for (String key : keys) {
            if (authorizationService.hasPermission(actor, key, clubId, null)) {
                return;
            }
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
    }

    private static void ensurePending(ClubApplication application) {
        if (application.getStatus() != ClubApplicationStatus.PENDING) {
            throw conflict("APPLICATION_ALREADY_REVIEWED", "Application has already been reviewed");
        }
    }

    private static void ensureInterviewAllowedStatus(ClubApplication application) {
        if (application.getStatus() == ClubApplicationStatus.REJECTED
                || application.getStatus() == ClubApplicationStatus.CANCELLED) {
            throw conflict("INVALID_APPLICATION_STATUS",
                    "Interview scheduling is not allowed for rejected or cancelled applications");
        }
    }

    private static String formatInterviewTime(OffsetDateTime interviewAt) {
        return interviewAt.atZoneSameInstant(VN_ZONE).format(INTERVIEW_TIME_FORMAT);
    }

    private static Map<String, Object> interviewAuditValues(ClubApplication application) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", application.getStatus());
        values.put("applicantId", application.getApplicant().getId());
        values.put("clubId", application.getClub().getId());
        if (application.getInterviewAt() != null) values.put("interviewAt", application.getInterviewAt());
        if (application.getInterviewLocation() != null) values.put("interviewLocation", application.getInterviewLocation());
        if (application.getInterviewNote() != null) values.put("interviewNote", application.getInterviewNote());
        if (application.getInterviewReminderSentAt() != null) {
            values.put("interviewReminderSentAt", application.getInterviewReminderSentAt());
        }
        return values;
    }

    private static Map<String, Object> interviewEvaluationAuditValues(ClubApplication application) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", application.getStatus());
        values.put("applicantId", application.getApplicant().getId());
        values.put("clubId", application.getClub().getId());
        if (application.getInterviewScoreMotivation() != null) {
            values.put("interviewScoreMotivation", application.getInterviewScoreMotivation());
        }
        if (application.getInterviewScoreSkills() != null) {
            values.put("interviewScoreSkills", application.getInterviewScoreSkills());
        }
        if (application.getInterviewScoreFit() != null) {
            values.put("interviewScoreFit", application.getInterviewScoreFit());
        }
        if (application.getInterviewEvaluationNote() != null) {
            values.put("interviewEvaluationNote", application.getInterviewEvaluationNote());
        }
        if (application.getInterviewEvaluatedAt() != null) {
            values.put("interviewEvaluatedAt", application.getInterviewEvaluatedAt());
        }
        return values;
    }

    private static String normalizeNote(ReviewClubApplicationRequest request) {
        return request == null || request.reviewNote() == null || request.reviewNote().isBlank()
                ? null : request.reviewNote().trim();
    }

    private static String normalizeInternalNote(ReviewClubApplicationRequest request) {
        return request == null || request.internalNote() == null || request.internalNote().isBlank()
                ? null : request.internalNote().trim();
    }

    private static Sort applicationSort(String raw) {
        if (raw == null || raw.isBlank()) {
            return Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        }
        String[] parts = raw.trim().split(",", -1);
        if (parts.length != 2 || !parts[0].equals("createdAt")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SORT",
                    "Sort must be createdAt,asc or createdAt,desc");
        }
        Sort.Direction direction;
        try {
            direction = Sort.Direction.fromString(parts[1]);
        } catch (IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SORT",
                    "Sort must be createdAt,asc or createdAt,desc");
        }
        return Sort.by(new Sort.Order(direction, "createdAt"), new Sort.Order(direction, "id"));
    }

    private static Map<String, Object> applicationAuditValues(ClubApplication application,
                                                                ClubApplicationStatus status,
                                                                UUID membershipId) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", status);
        values.put("applicantId", application.getApplicant().getId());
        values.put("clubId", application.getClub().getId());
        if (application.getReviewedBy() != null) values.put("reviewerId", application.getReviewedBy().getId());
        if (application.getReviewNote() != null) values.put("reviewNote", application.getReviewNote());
        if (membershipId != null) values.put("membershipId", membershipId);
        return values;
    }

    private static Map<String, Object> pendingAuditValues(ClubApplication application) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", ClubApplicationStatus.PENDING);
        values.put("applicantId", application.getApplicant().getId());
        values.put("clubId", application.getClub().getId());
        return values;
    }

    private static ApiException notFound(String code, String message) {
        return new ApiException(HttpStatus.NOT_FOUND, code, message);
    }

    private static ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }

    private static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
    }
}
