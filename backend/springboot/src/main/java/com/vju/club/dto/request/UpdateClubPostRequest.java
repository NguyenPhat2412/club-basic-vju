package com.vju.club.dto.request;

import static com.vju.club.common.ClubConstants.*;
import jakarta.validation.constraints.Size;

public record UpdateClubPostRequest(
        @Size(max = MAX_POST_TITLE_LENGTH) String title,
        @Size(max = MAX_POST_CONTENT_LENGTH) String content,
        @Size(max = MAX_URL_LENGTH) String imageUrl,
        Boolean pinned) {
}
