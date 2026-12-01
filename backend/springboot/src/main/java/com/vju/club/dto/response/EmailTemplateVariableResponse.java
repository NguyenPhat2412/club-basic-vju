package com.vju.club.dto.response;

public record EmailTemplateVariableResponse(
        String key,
        String label,
        String sampleValue) {
}
