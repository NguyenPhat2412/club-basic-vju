package com.vju.club.integration;

import com.vju.club.entity.Club;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.CacheManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.web.context.WebApplicationContext;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

@SpringBootTest
@ActiveProfiles("test")
abstract class ApiIntegrationTest {
    private static final String SCHEMA = "test_it_" + UUID.randomUUID().toString().replace("-", "");
    static final String PASSWORD = "Password123!";

    @DynamicPropertySource
    static void databaseSchema(DynamicPropertyRegistry properties) {
        TestDatabase.register(properties);
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.jpa.properties.hibernate.default_schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.connection-init-sql", () -> "SET search_path TO " + SCHEMA);
    }

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    @Autowired PasswordEncoder passwords;
    @Autowired JdbcIndexedSessionRepository sessions;
    @Autowired CacheManager cacheManager;
    @Autowired @Qualifier("mailTaskExecutor") ThreadPoolTaskExecutor mailExecutor;

    MockMvc mvc;
    final ObjectMapper json = new ObjectMapper();
    UUID admin, member, clubA, clubB, depA1, depA2, depB1;
    String adminToken, memberToken;

    @BeforeEach
    void resetDatabase() {
        mvc = TestSessions.mockMvc(context);
        cacheManager.getCacheNames().forEach(name -> {
            var cache = cacheManager.getCache(name);
            if (cache != null) cache.clear();
        });
        db.execute("TRUNCATE users, clubs, spring_session, audit_logs, permission_audit_logs CASCADE");
        db.update("UPDATE permissions SET active = true");
        db.update("DELETE FROM roles WHERE NOT system");
        db.update("UPDATE roles SET active = true");
        db.update("UPDATE system_settings SET max_pending_applications = 3, reapply_cooldown_days = 7, max_active_clubs = 5, attendance_edit_window_hours = 48, "
                + "allow_self_registration = TRUE, attendance_opens_before_minutes = 120, event_task_grace_days = 7, "
                + "chat_summaries_per_hour = 10, chat_max_message_length = 4000, chat_messages_per_minute = 20, "
                + "document_max_file_mb = 20, club_image_max_mb = 10, avatar_max_mb = 5, "
                + "club_storage_quota_mb = 500, document_max_versions = 20, max_channels_per_club = 30, "
                + "max_departments_per_club = 20, max_active_events_per_club = 50, max_open_tasks_per_club = 200, "
                + "broadcast_cooldown_minutes = 5, facebook_sync_cooldown_minutes = 2, "
                + "otp_expiry_minutes = 5, otp_max_send_count = 5, otp_resend_cooldown_seconds = 60, otp_max_verify_attempts = 5, "
                + "smtp_host = NULL, smtp_port = 587, smtp_username = NULL, smtp_password = NULL, smtp_from_email = NULL, smtp_from_name = 'VJU ClubHub', smtp_start_tls = TRUE");
        admin = user("admin@test.local");
        member = user("member@test.local");
        for (UUID permission : db.queryForList("SELECT id FROM permissions", UUID.class)) {
            db.update("INSERT INTO user_permissions(user_id, permission_id, scope, granted_by) VALUES (?, ?, 'GLOBAL', ?)",
                    admin, permission, admin);
        }
        clubA = club("A");
        clubB = club("B");
        depA1 = department(clubA, "A1");
        depA2 = department(clubA, "A2");
        depB1 = department(clubB, "B1");
        adminToken = token(admin);
        memberToken = token(member);
    }

    /**
     * Mail still being logged would deadlock with the next TRUNCATE. This runs after each test, not before the next one,
     * because the next class may use another Spring context (another executor) on the same schema.
     */
    @AfterEach
    void awaitBackgroundMail() throws Exception {
        // shortcut: one no-op only proves the queue is drained while the pool has a single core thread
        mailExecutor.submit(() -> { }).get(30, TimeUnit.SECONDS);
    }

    UUID user(String email) {
        return user(email, "ACTIVE");
    }

    UUID user(String email, String status) {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO users(id, email, password_hash, full_name, status) VALUES (?, ?, ?, ?, ?)",
                id, email, passwords.encode(PASSWORD), email, status);
        return id;
    }

    UUID club(String code) {
        return club(code, "ACTIVE");
    }

    UUID club(String code, String status) {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO clubs(id, code, name, status) VALUES (?, ?, ?, ?)", id, code, "Club " + code, status);
        return id;
    }

    UUID department(UUID clubId, String name) {
        return department(clubId, name, "ACTIVE");
    }

    UUID department(UUID clubId, String name, String status) {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO departments(id, club_id, name, status) VALUES (?, ?, ?, ?)", id, clubId, name, status);
        return id;
    }

    UUID membership(UUID userId, UUID clubId) {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO memberships(id, user_id, club_id) VALUES (?, ?, ?)", id, userId, clubId);
        return id;
    }

    void assign(UUID departmentId, UUID membershipId) {
        db.update("INSERT INTO department_members(department_id, membership_id, club_id) "
                + "SELECT ?, ?, club_id FROM departments WHERE id = ?", departmentId, membershipId, departmentId);
    }

    String token(UUID id) {
        return TestSessions.signedIn(sessions, id);
    }

    String login(String email, String password) throws Exception {
        MockHttpServletResponse response = send(post("/api/v1/auth/login"), null,
                Map.of("email", email, "password", password));
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
        return TestSessions.fromResponse(response);
    }

    UUID permission(String key) {
        return db.queryForObject("SELECT id FROM permissions WHERE permission_key = ?", UUID.class, key);
    }

    void grant(UUID userId, String key, String scope, UUID clubId, UUID departmentId) {
        db.update("INSERT INTO user_permissions(user_id, permission_id, scope, club_id, department_id, granted_by) "
                + "VALUES (?, ?, ?, ?, ?, ?)", userId, permission(key), scope, clubId, departmentId, admin);
    }

    Map<String, Object> assignment(String key, String scope, UUID clubId, UUID departmentId) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("permissionId", permission(key));
        body.put("scope", scope);
        if (clubId != null) body.put("clubId", clubId);
        if (departmentId != null) body.put("departmentId", departmentId);
        return body;
    }

    /** Shifts an event one hour back so it has started: attendance can only be locked once the event is under way. */
    void markEventStarted(UUID eventId) {
        db.update("UPDATE events SET start_time = start_time - interval '1 hour', end_time = end_time - interval '1 hour', "
                + "registration_deadline = registration_deadline - interval '1 hour' WHERE id = ?", eventId);
    }

    int count(String sql, Object... args) {
        return db.queryForObject(sql, Integer.class, args);
    }

    MockHttpServletResponse send(AbstractMockHttpServletRequestBuilder<?> request, String session, Object body) throws Exception {
        TestSessions.attach(request, session);
        if (body != null) request.contentType("application/json").content(json.writeValueAsString(body));
        return mvc.perform(request).andReturn().getResponse();
    }

    JsonNode call(AbstractMockHttpServletRequestBuilder<?> request, String session, Object body, int status) throws Exception {
        var built = request.buildRequest(context.getServletContext());
        MockHttpServletResponse response = send(request, session, body);
        String content = response.getContentAsString();
        assertThat(response.getStatus()).as("%s %s -> %s", built.getMethod(), built.getRequestURI(), content)
                .isEqualTo(status);
        return content.isEmpty() ? json.nullNode() : json.readTree(content);
    }

    JsonNode problem(AbstractMockHttpServletRequestBuilder<?> request, String session, Object body, int status, String code)
            throws Exception {
        JsonNode node = call(request, session, body, status);
        assertThat(node.path("code").asText()).as("error code").isEqualTo(code);
        assertThat(node.path("title").asText()).isEqualTo(code);
        assertThat(node.path("status").asInt()).isEqualTo(status);
        return node;
    }

    static UUID id(JsonNode node) {
        return UUID.fromString(node.path("id").asText());
    }

    List<Integer> concurrently(int threads, Supplier<Callable<Integer>> request) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Integer>> futures = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                Callable<Integer> task = request.get();
                futures.add(pool.submit(() -> {
                    start.await();
                    return task.call();
                }));
            }
            start.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> future : futures) statuses.add(future.get());
            return statuses;
        } finally {
            pool.shutdownNow();
        }
    }
}
