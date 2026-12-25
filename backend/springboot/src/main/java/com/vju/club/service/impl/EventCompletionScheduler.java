package com.vju.club.service.impl;

import com.vju.club.config.CacheConfig;
import com.vju.club.entity.Event;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.EventStatus;
import com.vju.club.repository.EventRepository;
import com.vju.club.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * Completes events nobody closed. It waits three days because completing an event limits who may still take
 * attendance; completedAt is the time of completion, so the usual correction window starts then.
 */
@Component
@RequiredArgsConstructor
public class EventCompletionScheduler {
    static final int GRACE_DAYS = 3;

    private final EventRepository eventRepository;
    private final AuditService auditService;
    private final Clock clock;

    @Scheduled(fixedDelayString = "${app.events.completion-check-interval:3600000}")
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public int completePastEvents() {
        OffsetDateTime now = OffsetDateTime.now(clock);
        List<Event> past = eventRepository.findByStatusInAndEndTimeBefore(
                List.of(EventStatus.OPEN_REGISTRATION, EventStatus.CLOSED_REGISTRATION), now.minusDays(GRACE_DAYS));
        for (Event event : past) {
            EventStatus previous = event.getStatus();
            event.setStatus(EventStatus.COMPLETED);
            event.setCompletedAt(now);
            auditService.record(null, AuditAction.EVENT_AUTO_COMPLETED, event.getId(), event.getClub().getId(),
                    Map.of("status", previous), Map.of("status", EventStatus.COMPLETED));
        }
        return past.size();
    }
}
