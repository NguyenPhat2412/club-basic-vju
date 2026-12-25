package com.vju.club.controller;

import com.vju.club.annotation.PublicEndpoint;
import com.vju.club.common.ApiPaths;
import com.vju.club.service.TelegramAdminBotService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
public class TelegramWebhookController {
    private final TelegramAdminBotService telegramAdminBotService;

    @PublicEndpoint
    @PostMapping(ApiPaths.PUBLIC_TELEGRAM_WEBHOOK)
    @Operation(summary = "Webhook nhận lệnh & thao tác nút bấm từ Telegram Admin Bot (xác thực X-Telegram-Bot-Api-Secret-Token)")
    public ResponseEntity<Map<String, Boolean>> handleWebhook(
            @RequestHeader(name = "X-Telegram-Bot-Api-Secret-Token", required = false) @Size(max = 256) String secretToken,
            @Valid @RequestBody Map<String, Object> update) {
        telegramAdminBotService.handleWebhookUpdate(secretToken, update);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
