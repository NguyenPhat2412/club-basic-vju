package com.vju.club.service;

import com.vju.club.error.ApiException;
import com.vju.club.service.impl.DocumentArchiveService;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DocumentArchiveServiceTest {
    @Test
    void normalizesValidFolderPathsAndRejectsTraversal() {
        assertThat(DocumentArchiveService.normalizeFolderPath(" 2026-2027/HK1/Ke-hoach/ "))
                .isEqualTo("/2026-2027/HK1/Ke-hoach");
        assertThat(DocumentArchiveService.normalizeFolderPath("/Ban-Su-Kien//Minh-chung"))
                .isEqualTo("/Ban-Su-Kien/Minh-chung");
        assertThat(DocumentArchiveService.normalizeFolderPath("   ")).isNull();

        assertThatThrownBy(() -> DocumentArchiveService.normalizeFolderPath("/../secret"))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> DocumentArchiveService.normalizeFolderPath("/bad|folder"))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void normalizesAcademicTermAndDocumentNumber() {
        assertThat(DocumentArchiveService.normalizeAcademicTerm(" 2026-2027-HK1 ")).isEqualTo("2026-2027-HK1");
        assertThat(DocumentArchiveService.normalizeAcademicTerm("")).isNull();
        assertThat(DocumentArchiveService.normalizeDocumentNumber(" 12/KH-ĐTN ")).isEqualTo("12/KH-ĐTN");
        assertThatThrownBy(() -> DocumentArchiveService.normalizeAcademicTerm("x".repeat(17)))
                .isInstanceOf(ApiException.class);
    }
}
