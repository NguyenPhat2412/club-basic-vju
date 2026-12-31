package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class DocumentArchiveWorkflowApiTest extends ApiIntegrationTest {
    private static final byte[] PDF_ONE = "%PDF-1.7\n% VJU Youth Union Plan HK1\n".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] PDF_TWO = "%PDF-1.7\n% VJU Youth Union Officer Confidential\n".getBytes(StandardCharsets.US_ASCII);

    private static MockMultipartHttpServletRequestBuilder clubUpload(UUID clubId, String fileName, byte[] bytes) {
        MockMultipartHttpServletRequestBuilder req = multipart("/api/v1/clubs/" + clubId + "/documents");
        req.file(new MockMultipartFile("file", fileName, "application/pdf", bytes));
        return req;
    }

    private UUID createOfficer(String email, UUID clubId) {
        UUID userId = user(email);
        membership(userId, clubId);
        grant(userId, "document.view", "CLUB", clubId, null);
        grant(userId, "document.upload", "CLUB", clubId, null);
        grant(userId, "document.update", "CLUB", clubId, null);
        grant(userId, "document.delete", "CLUB", clubId, null);
        return userId;
    }

    private UUID createMember(String email, UUID clubId) {
        UUID userId = user(email);
        membership(userId, clubId);
        grant(userId, "document.view", "CLUB", clubId, null);
        return userId;
    }

    @Test
    void folderTermFilteringAndApprovalWorkflowEnforceNoSelfApprovalAndCrossClubIsolation() throws Exception {
        UUID authorId = createOfficer("author.a@vju.test", clubA);
        UUID reviewerId = createOfficer("reviewer.a@vju.test", clubA);
        UUID otherClubOfficer = createOfficer("officer.b@vju.test", clubB);
        String authorToken = token(authorId);
        String reviewerToken = token(reviewerId);
        String otherToken = token(otherClubOfficer);

        JsonNode uploaded = call(clubUpload(clubA, "Ke-Hoach-Oshougatsu.pdf", PDF_ONE)
                .param("academicTerm", "2026-2027-HK1")
                .param("folderPath", "2026-2027/HK1/Ke-hoach/")
                .param("documentNumber", "01/KH-CLB")
                .param("visibility", "MEMBERS"), authorToken, null, 201);

        UUID docId = UUID.fromString(uploaded.path("id").asText());
        assertThat(uploaded.path("academicTerm").asText()).isEqualTo("2026-2027-HK1");
        assertThat(uploaded.path("folderPath").asText()).isEqualTo("/2026-2027/HK1/Ke-hoach");
        assertThat(uploaded.path("approvalStatus").asText()).isEqualTo("DRAFT");
        assertThat(uploaded.path("documentNumber").asText()).isEqualTo("01/KH-CLB");

        // Folder prefix filtering finds nested folder documents
        JsonNode filtered = call(get("/api/v1/clubs/" + clubA + "/documents")
                .param("academicTerm", "2026-2027-HK1")
                .param("folderPath", "/2026-2027/HK1")
                .param("approvalStatus", "DRAFT"), authorToken, null, 200);
        assertThat(filtered.path("total").asInt()).isEqualTo(1);

        // Path traversal is rejected
        call(clubUpload(clubA, "Bad.pdf", PDF_ONE).param("folderPath", "/../etc"), authorToken, null, 400);

        // Submit for approval -> PENDING_APPROVAL
        JsonNode submitted = call(post("/api/v1/documents/" + docId + "/submit-approval"), authorToken, null, 200);
        assertThat(submitted.path("approvalStatus").asText()).isEqualTo("PENDING_APPROVAL");

        // Author cannot self-approve
        call(post("/api/v1/documents/" + docId + "/review"), authorToken,
                Map.of("approved", true, "documentNumber", "01/KH-DTN"), 403);

        // Officer from another club cannot review
        call(post("/api/v1/documents/" + docId + "/review"), otherToken,
                Map.of("approved", true), 403);

        // Request revision requires a note
        call(post("/api/v1/documents/" + docId + "/review"), reviewerToken,
                Map.of("approved", false), 400);

        JsonNode revised = call(post("/api/v1/documents/" + docId + "/review"), reviewerToken,
                Map.of("approved", false, "reviewNote", "Bổ sung dự toán kinh phí"), 200);
        assertThat(revised.path("approvalStatus").asText()).isEqualTo("REVISION_REQUESTED");
        assertThat(revised.path("reviewNote").asText()).isEqualTo("Bổ sung dự toán kinh phí");

        // Update folder & resubmit -> approve by reviewer
        call(patch("/api/v1/documents/" + docId), authorToken,
                Map.of("folderPath", "/2026-2027/HK1/Ke-hoach-da-sua"), 200);
        call(post("/api/v1/documents/" + docId + "/submit-approval"), authorToken, null, 200);

        JsonNode approved = call(post("/api/v1/documents/" + docId + "/review"), reviewerToken,
                Map.of("approved", true, "documentNumber", "12/KH-DTN", "reviewNote", "Đã duyệt"), 200);
        assertThat(approved.path("approvalStatus").asText()).isEqualTo("APPROVED");
        assertThat(approved.path("documentNumber").asText()).isEqualTo("12/KH-DTN");
        assertThat(approved.path("approvedBy").asText()).isEqualTo(reviewerId.toString());
    }

    @Test
    void zipExportRespectsVisibilityFolderFilterAndProducesReadableArchive() throws Exception {
        UUID officerId = createOfficer("zip.officer@vju.test", clubA);
        UUID memberId = createMember("zip.member@vju.test", clubA);
        String officerToken = token(officerId);
        String memberToken = token(memberId);

        call(clubUpload(clubA, "Ke-Hoach.pdf", PDF_ONE)
                .param("academicTerm", "2026-2027-HK1")
                .param("folderPath", "/Ke-hoach")
                .param("visibility", "MEMBERS"), officerToken, null, 201);
        call(clubUpload(clubA, "Noi-Bo-BCN.pdf", PDF_TWO)
                .param("academicTerm", "2026-2027-HK1")
                .param("folderPath", "/Ke-hoach")
                .param("visibility", "OFFICERS"), officerToken, null, 201);

        // Officer ZIP contains both files organized under term/folder
        MockHttpServletResponse officerZip = mvc.perform(get("/api/v1/clubs/" + clubA + "/documents/export-zip")
                        .param("academicTerm", "2026-2027-HK1")
                        .param("folderPath", "/Ke-hoach")
                        .header("Authorization", "Bearer " + officerToken))
                .andReturn().getResponse();
        assertThat(officerZip.getStatus()).isEqualTo(200);
        List<String> officerEntries = readZipEntries(officerZip.getContentAsByteArray());
        assertThat(officerEntries).containsExactlyInAnyOrder(
                "2026-2027-HK1/Ke-hoach/Ke-Hoach.pdf",
                "2026-2027-HK1/Ke-hoach/Noi-Bo-BCN.pdf");

        // Regular member ZIP excludes OFFICERS-only document
        MockHttpServletResponse memberZip = mvc.perform(get("/api/v1/clubs/" + clubA + "/documents/export-zip")
                        .param("academicTerm", "2026-2027-HK1")
                        .header("Authorization", "Bearer " + memberToken))
                .andReturn().getResponse();
        assertThat(memberZip.getStatus()).isEqualTo(200);
        List<String> memberEntries = readZipEntries(memberZip.getContentAsByteArray());
        assertThat(memberEntries).containsExactly("2026-2027-HK1/Ke-hoach/Ke-Hoach.pdf");
    }

    private static List<String> readZipEntries(byte[] bytes) throws Exception {
        List<String> names = new ArrayList<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                names.add(entry.getName());
            }
        }
        return names;
    }
}
