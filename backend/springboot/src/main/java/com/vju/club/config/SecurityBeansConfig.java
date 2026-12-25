package com.vju.club.config;

import com.vju.club.repository.UserRepository;
import com.vju.club.security.AccountStatusFilter;
import com.vju.club.security.ClubUserDetailsService;
import com.vju.club.security.RateLimitFilter;
import com.vju.club.security.RateLimitService;
import com.vju.club.service.IpBlocklistService;
import com.vju.club.service.SecurityTelemetryService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.DelegatingSecurityContextRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.web.csrf.CsrfTokenRepository;

import com.vju.club.security.GoogleIdTokenVerifier;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

@Configuration
@EnableConfigurationProperties({BootstrapAdminProperties.class, RateLimitProperties.class, AiProperties.class,
        GoogleSignInProperties.class, TelegramProperties.class})
public class SecurityBeansConfig {
    @Bean
    Clock applicationClock() {
        // Align to PostgreSQL TIMESTAMPTZ microsecond precision so Linux nanosecond instants
        // never drift after a database roundtrip (e.g. idempotent timestamp checks).
        return new MicrosecondClock(Clock.systemUTC());
    }

    private static final class MicrosecondClock extends Clock {
        private final Clock delegate;

        private MicrosecondClock(Clock delegate) {
            this.delegate = delegate;
        }

        @Override
        public ZoneId getZone() {
            return delegate.getZone();
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return new MicrosecondClock(delegate.withZone(zone));
        }

        @Override
        public Instant instant() {
            return delegate.instant().truncatedTo(ChronoUnit.MICROS);
        }
    }

    @Bean
    RateLimitFilter rateLimitFilter(
            RateLimitService rateLimitService,
            ObjectProvider<SecurityTelemetryService> telemetryProvider,
            ObjectProvider<IpBlocklistService> ipBlocklistProvider) {
        return new RateLimitFilter(rateLimitService, telemetryProvider, ipBlocklistProvider);
    }

    @Bean
    FilterRegistrationBean<RateLimitFilter> rateLimitFilterRegistration(RateLimitFilter filter) {
        FilterRegistrationBean<RateLimitFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    AccountStatusFilter accountStatusFilter(UserRepository userRepository) {
        return new AccountStatusFilter(userRepository);
    }

    @Bean
    FilterRegistrationBean<AccountStatusFilter> accountStatusFilterRegistration(AccountStatusFilter filter) {
        FilterRegistrationBean<AccountStatusFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    GoogleIdTokenVerifier googleIdTokenVerifier(
            GoogleSignInProperties properties,
            RuntimeIntegrationConfig runtimeIntegrationConfig) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(properties.getJwkSetUri()).build();
        decoder.setJwtValidator(GoogleIdTokenVerifier.validator(() -> runtimeIntegrationConfig.google().clientId()));
        return new GoogleIdTokenVerifier(decoder);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    DaoAuthenticationProvider authenticationProvider(
            ClubUserDetailsService userDetailsService,
            PasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        return provider;
    }

    @Bean
    AuthenticationManager authenticationManager(DaoAuthenticationProvider authenticationProvider) {
        return authenticationProvider::authenticate;
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new DelegatingSecurityContextRepository(
                new RequestAttributeSecurityContextRepository(), new HttpSessionSecurityContextRepository());
    }

    @Bean
    @SuppressWarnings("java:S3330") // Double-submit SPA CSRF cookie (XSRF-TOKEN) must be readable by frontend JS to send X-XSRF-TOKEN header.
    CsrfTokenRepository csrfTokenRepository(@Value("${app.security.cookie-domain:}") String cookieDomain,
                                            @Value("${app.session.cookie-secure:true}") boolean secure) {
        CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        repository.setCookieCustomizer(cookie -> {
            cookie.path("/").secure(secure).sameSite("Lax");
            if (!cookieDomain.isBlank()) cookie.domain(cookieDomain.strip());
        });
        return repository;
    }
}
