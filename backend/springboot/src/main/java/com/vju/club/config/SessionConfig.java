package com.vju.club.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.config.SessionRepositoryCustomizer;
import org.springframework.session.data.redis.RedisIndexedSessionRepository;
import org.springframework.session.data.redis.config.annotation.web.http.EnableRedisIndexedHttpSession;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.DefaultCookieSerializer;

import java.time.Duration;

@Configuration
public class SessionConfig {
    public static final String COOKIE_NAME = "CLUB_SESSION";

    @Bean
    CookieSerializer sessionCookieSerializer(@Value("${app.session.cookie-secure:true}") boolean secure) {
        DefaultCookieSerializer serializer = new DefaultCookieSerializer();
        serializer.setCookieName(COOKIE_NAME);
        serializer.setCookiePath("/");
        serializer.setUseHttpOnlyCookie(true);
        serializer.setSameSite("Lax");
        serializer.setUseSecureCookie(secure);
        return serializer;
    }

    /**
     * Offloads HTTP sessions from PostgreSQL ({@code spring_session}) to Redis in production
     * when {@code app.session.store=redis}. Local and test profiles stay on JDBC by default
     * so no local Redis server is required for development or Maven integration tests.
     */
    @Configuration
    @ConditionalOnProperty(name = "app.session.store", havingValue = "redis")
    @EnableRedisIndexedHttpSession(redisNamespace = "vju:session")
    static class RedisSessionConfiguration {
        @Bean
        SessionRepositoryCustomizer<RedisIndexedSessionRepository> redisSessionTimeoutCustomizer(
                @Value("${spring.session.timeout:12h}") Duration timeout) {
            return repository -> repository.setDefaultMaxInactiveInterval(timeout);
        }
    }
}
