package com.vju.club.service;

import com.vju.club.dto.SupportTicketDtos.AdminSupportTicketsPageResponse;
import com.vju.club.dto.SupportTicketDtos.CreateSupportTicketRequest;
import com.vju.club.dto.SupportTicketDtos.SupportTicketResponse;
import com.vju.club.dto.SupportTicketDtos.SupportTicketScreenshotResponse;
import com.vju.club.dto.SupportTicketDtos.UpdateSupportTicketRequest;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.security.Actor;
import com.vju.club.storage.DocumentStorage;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

public interface SupportTicketService {
    SupportTicketResponse createMyTicket(Actor actor, CreateSupportTicketRequest request, String userAgent);

    SupportTicketScreenshotResponse uploadScreenshot(Actor actor, MultipartFile file);

    StoredScreenshot openScreenshot(Actor actor, UUID ticketId);

    PageResponse<SupportTicketResponse> listMyTickets(Actor actor, int offset, int limit);

    AdminSupportTicketsPageResponse listAllTickets(
            Actor actor,
            String status,
            String category,
            String severity,
            String search,
            int offset,
            int limit);

    SupportTicketResponse updateTicket(Actor actor, UUID ticketId, UpdateSupportTicketRequest request);

    record StoredScreenshot(DocumentStorage.StoredObject stored, String fileName, String contentType) { }
}
