package com.vju.club.dto.request;

import com.vju.club.common.DocumentConstants;
import com.vju.club.enums.DocumentVisibility;
import jakarta.validation.constraints.Size;

public record DocumentPatchRequest(
        @Size(max = DocumentConstants.MAX_NAME_LENGTH) String name,
        @Size(max = DocumentConstants.MAX_APP_DETAIL_KEY_LENGTH) String appDetailKey,
        DocumentVisibility visibility,
        @Size(max = DocumentConstants.MAX_ACADEMIC_TERM_LENGTH) String academicTerm,
        @Size(max = DocumentConstants.MAX_FOLDER_PATH_LENGTH) String folderPath,
        @Size(max = DocumentConstants.MAX_DOCUMENT_NUMBER_LENGTH) String documentNumber) { }
