package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.SupportTicketDtos.AdminSupportTicketsPageResponse;
import com.vju.club.dto.SupportTicketDtos.CreateSupportTicketRequest;
import com.vju.club.dto.SupportTicketDtos.SupportTicketResponse;
import com.vju.club.dto.SupportTicketDtos.SupportTicketScreenshotResponse;
import com.vju.club.dto.SupportTicketDtos.UpdateSupportTicketRequest;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.security.Actor;
import com.vju.club.service.SupportTicketService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
public class SupportTicketController {
    private final SupportTicketService supportTicketService;

    @PostMapping(ApiPaths.SUPPORT_TICKETS)
    @ResponseStatus(HttpStatus.CREATED)
    public SupportTicketResponse createMyTicket(
            Actor actor,
            @Valid @RequestBody CreateSupportTicketRequest request,
            @RequestHeader(value = "User-Agent", required = false) String userAgent) {
        return supportTicketService.createMyTicket(actor, request, userAgent);
    }

    @PostMapping(value = ApiPaths.SUPPORT_TICKET_SCREENSHOTS, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public SupportTicketScreenshotResponse uploadScreenshot(
            Actor actor,
            @RequestParam("file") MultipartFile file) {
        return supportTicketService.uploadScreenshot(actor, file);
    }

    @GetMapping(ApiPaths.SUPPORT_TICKET_SCREENSHOT)
    public ResponseEntity<Resource> downloadScreenshot(
            Actor actor,
            @PathVariable UUID ticketId) {
        SupportTicketService.StoredScreenshot screenshot = supportTicketService.openScreenshot(actor, ticketId);
        ContentDisposition disposition = ContentDisposition.inline()
                .filename(screenshot.fileName(), StandardCharsets.UTF_8)
                .build();
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(screenshot.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=3600")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'");
        if (screenshot.stored().size() > 0) {
            builder.contentLength(screenshot.stored().size());
        }
        return builder.body(new InputStreamResource(screenshot.stored().content()));
    }

    @GetMapping(ApiPaths.MY_SUPPORT_TICKETS)
    public PageResponse<SupportTicketResponse> listMyTickets(
            Actor actor,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int limit) {
        return supportTicketService.listMyTickets(actor, offset, limit);
    }

    @GetMapping(ApiPaths.ADMIN_SUPPORT_TICKETS)
    public AdminSupportTicketsPageResponse listAllTickets(
            Actor actor,
            @RequestParam(required = false) @Size(max = 24) String status,
            @RequestParam(required = false) @Size(max = 32) String category,
            @RequestParam(required = false) @Size(max = 16) String severity,
            @RequestParam(required = false) @Size(max = 120) String search,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit) {
        return supportTicketService.listAllTickets(actor, status, category, severity, search, offset, limit);
    }

    @PatchMapping(ApiPaths.ADMIN_SUPPORT_TICKET_BY_ID)
    public SupportTicketResponse updateTicket(
            Actor actor,
            @PathVariable UUID ticketId,
            @Valid @RequestBody UpdateSupportTicketRequest request) {
        return supportTicketService.updateTicket(actor, ticketId, request);
    }
}
