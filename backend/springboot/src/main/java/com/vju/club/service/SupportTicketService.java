package com.vju.club.service;

import com.vju.club.dto.SupportTicketDtos.AdminSupportTicketsPageResponse;
import com.vju.club.dto.SupportTicketDtos.CreateSupportTicketRequest;
import com.vju.club.dto.SupportTicketDtos.SupportTicketResponse;
import com.vju.club.dto.SupportTicketDtos.UpdateSupportTicketRequest;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface SupportTicketService {
    SupportTicketResponse createMyTicket(Actor actor, CreateSupportTicketRequest request, String userAgent);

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
}
