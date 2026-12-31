package com.vju.club.service.impl;

import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.DocumentConstants;
import com.vju.club.dto.request.DocumentReviewRequest;
import com.vju.club.dto.response.DocumentResponse;
import com.vju.club.entity.Document;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.DocumentApprovalStatus;
import com.vju.club.enums.DocumentScope;
import com.vju.club.enums.DocumentVisibility;
import com.vju.club.error.ApiException;
import com.vju.club.exception.DocumentDeletedException;
import com.vju.club.mapper.DocumentMapper;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.DocumentRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.DocumentFileInspector;
import com.vju.club.storage.DocumentStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static com.vju.club.specification.DocumentSpecifications.appDetailKey;
import static com.vju.club.specification.DocumentSpecifications.deleted;
import static com.vju.club.specification.DocumentSpecifications.inClub;
import static com.vju.club.specification.DocumentSpecifications.inDepartment;
import static com.vju.club.specification.DocumentSpecifications.inFolderPrefix;
import static com.vju.club.specification.DocumentSpecifications.inSystem;
import static com.vju.club.specification.DocumentSpecifications.nameContains;
import static com.vju.club.specification.DocumentSpecifications.visibleInClub;
import static com.vju.club.specification.DocumentSpecifications.visibleInSystem;
import static com.vju.club.specification.DocumentSpecifications.withAcademicTerm;
import static com.vju.club.specification.DocumentSpecifications.withApprovalStatus;
import static com.vju.club.specification.DocumentSpecifications.withVisibility;

@Service
@RequiredArgsConstructor
public class DocumentArchiveService {
    private static final String PERMISSION_ROLE_MANAGE = "role.manage";

    public record ZipItem(String entryName, String storagePath, long sizeBytes) { }
    public record ZipPlan(String archiveFileName, List<ZipItem> items) { }

    private final DocumentRepository documentRepository;
    private final ClubRepository clubRepository;
    private final DepartmentRepository departmentRepository;
    private final DocumentStorage storage;
    private final DocumentVaultWriter vaultWriter;
    private final DocumentFileInspector inspector;
    private final AuditService auditService;
    private final PermissionAuthorizationService authorizationService;
    private final DocumentAccessPolicy accessPolicy;
    private final DocumentMapper documentMapper;

    public static String normalizeFolderPath(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = raw.strip().replace('\\', '/');
        if (cleaned.length() > DocumentConstants.MAX_FOLDER_PATH_LENGTH) {
            throw badRequest("Folder path exceeds " + DocumentConstants.MAX_FOLDER_PATH_LENGTH + " characters");
        }
        StringBuilder out = new StringBuilder();
        for (String seg : cleaned.split("/")) {
            String trimmed = seg.strip();
            if (trimmed.isEmpty()) continue;
            if (".".equals(trimmed) || "..".equals(trimmed) || trimmed.contains("..")) {
                throw badRequest("Folder path cannot contain relative traversal segments");
            }
            for (int i = 0; i < trimmed.length(); i++) {
                char c = trimmed.charAt(i);
                if (c < 0x20 || DocumentConstants.FORBIDDEN_NAME_CHARACTERS.indexOf(c) >= 0) {
                    throw badRequest("Folder path contains invalid characters");
                }
            }
            out.append('/').append(trimmed);
        }
        return out.isEmpty() ? null : out.toString();
    }

    public static String normalizeAcademicTerm(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = raw.strip();
        if (cleaned.length() > DocumentConstants.MAX_ACADEMIC_TERM_LENGTH) {
            throw badRequest("Academic term exceeds " + DocumentConstants.MAX_ACADEMIC_TERM_LENGTH + " characters");
        }
        return cleaned;
    }

    public static String normalizeDocumentNumber(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = raw.strip();
        if (cleaned.length() > DocumentConstants.MAX_DOCUMENT_NUMBER_LENGTH) {
            throw badRequest("Document number exceeds " + DocumentConstants.MAX_DOCUMENT_NUMBER_LENGTH + " characters");
        }
        return cleaned;
    }

    @Transactional
    public DocumentResponse submitForApproval(Actor actor, UUID documentId) {
        Document document = requireLive(accessPolicy.requireVisible(actor, documentRepository.findForUpdate(documentId)));
        accessPolicy.requireUpdateOrOwner(actor, document);
        requireActiveClub(document);
        DocumentApprovalStatus current = document.getApprovalStatus() != null
                ? document.getApprovalStatus() : DocumentApprovalStatus.DRAFT;
        if (current != DocumentApprovalStatus.DRAFT && current != DocumentApprovalStatus.REVISION_REQUESTED) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_INVALID_APPROVAL_STATE",
                    "Only DRAFT or REVISION_REQUESTED documents can be submitted for approval");
        }
        Map<String, Object> before = vaultWriter.snapshot(document);
        document.setApprovalStatus(DocumentApprovalStatus.PENDING_APPROVAL);
        document.setReviewNote(null);
        Document saved = documentRepository.saveAndFlush(document);
        auditService.recordChange(actor.id(), AuditAction.DOCUMENT_APPROVAL_SUBMITTED, documentId,
                clubIdOf(saved), before, vaultWriter.snapshot(saved));
        return documentMapper.toResponse(saved);
    }

    @Transactional
    public DocumentResponse review(Actor actor, UUID documentId, DocumentReviewRequest request) {
        Document document = requireLive(accessPolicy.requireVisible(actor, documentRepository.findForUpdate(documentId)));
        requireReviewPermission(actor, document);
        requireActiveClub(document);
        if (Objects.equals(document.getOwner().getId(), actor.id())
                && !authorizationService.hasGlobalPermission(actor, PERMISSION_ROLE_MANAGE)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SELF_APPROVAL_FORBIDDEN",
                    "Document uploader cannot approve or review their own document");
        }
        if (document.getApprovalStatus() != DocumentApprovalStatus.PENDING_APPROVAL) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_NOT_PENDING_APPROVAL",
                    "Document is not pending approval");
        }
        String note = request.reviewNote() != null && !request.reviewNote().isBlank() ? request.reviewNote().strip() : null;
        if (!request.approved() && note == null) {
            throw badRequest("Review note is required when requesting document revision");
        }
        Map<String, Object> before = vaultWriter.snapshot(document);
        if (request.approved()) {
            document.setApprovalStatus(DocumentApprovalStatus.APPROVED);
            document.setApprovedBy(actor.id());
            document.setApprovedAt(OffsetDateTime.now());
            String docNo = normalizeDocumentNumber(request.documentNumber());
            if (docNo != null) document.setDocumentNumber(docNo);
            document.setReviewNote(note);
        } else {
            document.setApprovalStatus(DocumentApprovalStatus.REVISION_REQUESTED);
            document.setApprovedBy(null);
            document.setApprovedAt(null);
            document.setReviewNote(note);
        }
        Document saved = documentRepository.saveAndFlush(document);
        auditService.recordChange(actor.id(),
                request.approved() ? AuditAction.DOCUMENT_APPROVED : AuditAction.DOCUMENT_REVISION_REQUESTED,
                documentId, clubIdOf(saved), before, vaultWriter.snapshot(saved));
        return documentMapper.toResponse(saved);
    }

    @Transactional
    public ZipPlan prepareSystemZip(Actor actor, String name, String appDetailKey, DocumentVisibility visibility,
                                    String academicTerm, String folderPath, DocumentApprovalStatus approvalStatus) {
        Specification<Document> filter = Specification.allOf(
                inSystem(), deleted(false), nameContains(name),
                appDetailKey(inspector.checkAppDetailKey(appDetailKey)),
                withVisibility(visibility),
                withAcademicTerm(normalizeAcademicTerm(academicTerm)),
                inFolderPrefix(normalizeFolderPath(folderPath)),
                withApprovalStatus(approvalStatus),
                visibleInSystem(accessPolicy.canSeeSystemOfficerDocs(actor)));
        ZipPlan plan = buildZipPlan("vju-system-documents.zip", filter);
        auditService.record(actor.id(), AuditAction.DOCUMENT_ARCHIVE_EXPORTED, null, null, null,
                Map.of("scope", "SYSTEM", "count", plan.items().size(), "folderPath", folderPath == null ? "" : folderPath));
        return plan;
    }

    @Transactional
    @RequirePermission(value = DocumentConstants.PERMISSION_VIEW, clubId = "clubId", departmentId = "departmentId")
    public ZipPlan prepareClubZip(Actor actor, UUID clubId, UUID departmentId, DocumentVisibility visibility,
                                  String name, String appDetailKey, String academicTerm, String folderPath,
                                  DocumentApprovalStatus approvalStatus) {
        var club = clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Club not found"));
        boolean officer = accessPolicy.isClubOfficer(actor, clubId);
        Set<UUID> allowedDepts = officer ? Set.of() : accessPolicy.allowedDepartmentIds(actor, clubId);
        if (departmentId != null) {
            departmentRepository.findById(departmentId)
                    .filter(d -> d.getClub().getId().equals(clubId))
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEPARTMENT_NOT_FOUND", "Department not found in club"));
            if (!officer && !allowedDepts.contains(departmentId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
            }
        }
        Specification<Document> filter = Specification.allOf(
                inClub(clubId), inDepartment(departmentId), withVisibility(visibility),
                visibleInClub(officer, allowedDepts), deleted(false),
                nameContains(name), appDetailKey(inspector.checkAppDetailKey(appDetailKey)),
                withAcademicTerm(normalizeAcademicTerm(academicTerm)),
                inFolderPrefix(normalizeFolderPath(folderPath)),
                withApprovalStatus(approvalStatus));
        String slug = club.getCode().toLowerCase().replaceAll("[^a-z0-9_-]", "-");
        ZipPlan plan = buildZipPlan("vju-docs-" + slug + ".zip", filter);
        auditService.record(actor.id(), AuditAction.DOCUMENT_ARCHIVE_EXPORTED, clubId, clubId, null,
                Map.of("scope", "CLUB", "count", plan.items().size(), "folderPath", folderPath == null ? "" : folderPath));
        return plan;
    }

    public void writeZip(ZipPlan plan, OutputStream outputStream) throws IOException {
        try (ZipOutputStream zos = new ZipOutputStream(outputStream)) {
            byte[] buffer = new byte[8192];
            for (ZipItem item : plan.items()) {
                zos.putNextEntry(new ZipEntry(item.entryName()));
                try (InputStream in = storage.open(item.storagePath()).content()) {
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        zos.write(buffer, 0, read);
                    }
                }
                zos.closeEntry();
            }
            zos.finish();
        }
    }

    private ZipPlan buildZipPlan(String archiveFileName, Specification<Document> filter) {
        var page = documentRepository.findAll(filter,
                PageRequest.of(0, DocumentConstants.MAX_ZIP_DOCUMENTS + 1,
                        Sort.by(Sort.Order.asc("folderPath"), Sort.Order.asc("name"), Sort.Order.asc("id"))));
        List<Document> docs = page.getContent();
        if (docs.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_ARCHIVE_EMPTY",
                    "No documents matched the current filter to export");
        }
        if (docs.size() > DocumentConstants.MAX_ZIP_DOCUMENTS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DOCUMENT_ARCHIVE_TOO_LARGE",
                    "Archive export supports at most " + DocumentConstants.MAX_ZIP_DOCUMENTS
                            + " documents at once; narrow your folder or term filter");
        }
        long totalBytes = 0L;
        Set<String> usedEntries = new HashSet<>();
        List<ZipItem> items = new java.util.ArrayList<>(docs.size());
        for (Document doc : docs) {
            totalBytes += doc.getSizeBytes();
            if (totalBytes > DocumentConstants.MAX_ZIP_TOTAL_BYTES) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "DOCUMENT_ARCHIVE_TOO_LARGE",
                        "Selected documents exceed the 100 MB ZIP export limit; narrow your filter");
            }
            String prefix = buildEntryPrefix(doc);
            String candidate = prefix + sanitizeEntrySegment(doc.getName());
            candidate = deduplicateEntry(candidate, usedEntries);
            items.add(new ZipItem(candidate, doc.getPath(), doc.getSizeBytes()));
        }
        return new ZipPlan(archiveFileName, items);
    }

    private static String buildEntryPrefix(Document doc) {
        StringBuilder sb = new StringBuilder();
        if (doc.getAcademicTerm() != null && !doc.getAcademicTerm().isBlank()) {
            sb.append(sanitizeEntrySegment(doc.getAcademicTerm())).append('/');
        }
        if (doc.getFolderPath() != null && !doc.getFolderPath().isBlank()) {
            for (String seg : doc.getFolderPath().split("/")) {
                if (!seg.isBlank()) sb.append(sanitizeEntrySegment(seg)).append('/');
            }
        }
        return sb.toString();
    }

    private static String sanitizeEntrySegment(String value) {
        return value.replace('\\', '_').replace('/', '_').replace("..", "_").strip();
    }

    private static String deduplicateEntry(String entry, Set<String> used) {
        if (used.add(entry)) return entry;
        int dot = entry.lastIndexOf('.');
        String base = dot > entry.lastIndexOf('/') ? entry.substring(0, dot) : entry;
        String ext = dot > entry.lastIndexOf('/') ? entry.substring(dot) : "";
        int i = 2;
        while (!used.add(base + "_" + i + ext)) i++;
        return base + "_" + i + ext;
    }

    private void requireReviewPermission(Actor actor, Document document) {
        if (document.getScope() == DocumentScope.SYSTEM) {
            authorizationService.require(actor, DocumentConstants.PERMISSION_UPDATE, null, null);
            return;
        }
        authorizationService.require(actor, DocumentConstants.PERMISSION_UPDATE, document.getClub().getId(), null);
    }

    private static Document requireLive(Document document) {
        if (document.isDeleted()) throw new DocumentDeletedException();
        return document;
    }

    private static void requireActiveClub(Document document) {
        if (document.getClub() != null && document.getClub().getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Club is inactive");
        }
    }

    private static UUID clubIdOf(Document document) {
        return document.getClub() != null ? document.getClub().getId() : null;
    }

    private static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message);
    }
}
