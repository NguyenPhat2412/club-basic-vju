package com.vju.club.service.impl;

import com.vju.club.common.UserConstants;
import com.vju.club.config.GoogleSignInProperties;
import com.vju.club.dto.record.SignedIn;
import com.vju.club.dto.request.ChangePasswordRequest;
import com.vju.club.dto.request.ForgotPasswordRequest;
import com.vju.club.dto.request.GoogleLoginRequest;
import com.vju.club.dto.request.LoginRequest;
import com.vju.club.dto.request.RegisterRequest;
import com.vju.club.dto.request.ResetPasswordWithOtpRequest;
import com.vju.club.dto.response.AuthResponse;
import com.vju.club.dto.response.ForgotPasswordOtpResponse;
import com.vju.club.dto.response.GoogleSignInConfigResponse;
import com.vju.club.dto.response.UserResponse;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.UserStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.UserMapper;
import com.vju.club.repository.PasswordResetOtpRepository;
import com.vju.club.repository.RoleRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.ClubPrincipal;
import com.vju.club.security.GoogleIdTokenVerifier;
import com.vju.club.security.GoogleIdentity;
import com.vju.club.security.GrantGuard;
import com.vju.club.service.AuditService;
import com.vju.club.service.AuthService;
import com.vju.club.service.NotificationService;
import com.vju.club.service.OtpMailService;
import com.vju.club.service.SystemSettingsService;
import com.vju.club.service.TwoFactorOtpService;
import com.vju.club.service.UserSessionService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Pattern STUDENT_CODE = Pattern.compile("\\d{6,12}");
    private static final String SELF_REGISTERED_MARKER = "SELF_REGISTERED";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final UserSessionService userSessionService;
    private final AuditService auditService;
    private final UserMapper userMapper;
    private final GoogleSignInProperties googleSignIn;
    private final GoogleIdTokenVerifier googleIdTokenVerifier;
    // optional so hand-built unit tests keep working; absent means the built-in defaults
    @Autowired(required = false)
    private SystemSettingsService settingsService;
    @Autowired(required = false)
    private NotificationService notificationService;
    @Autowired(required = false)
    private UserRoleRepository userRoleRepository;
    @Autowired(required = false)
    private RoleRepository roleRepository;
    @Autowired(required = false)
    private PasswordResetOtpRepository otpRepository;
    @Autowired(required = false)
    private PasswordResetOtpAttemptService otpAttemptService;
    @Autowired(required = false)
    private OtpMailService otpMailService;
    @Autowired(required = false)
    private com.vju.club.config.RuntimeIntegrationConfig runtimeIntegrationConfig;
    @Autowired(required = false)
    private TwoFactorOtpService twoFactorOtpService;
    @Autowired(required = false)
    private com.vju.club.service.SecurityTelemetryService securityTelemetryService;

    private com.vju.club.config.RuntimeIntegrationConfig.EffectiveGoogle effectiveGoogle() {
        if (runtimeIntegrationConfig != null) {
            return runtimeIntegrationConfig.google();
        }
        return new com.vju.club.config.RuntimeIntegrationConfig.EffectiveGoogle(
                googleSignIn.getClientId(),
                googleSignIn.getAllowedDomains(),
                googleSignIn.isCreateAccounts());
    }

    @Override
    @Transactional
    public SignedIn login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        if (effectiveGoogle().isGoogleEmail(email)) {
            User existing = userRepository.findByEmailIgnoreCase(email).orElse(null);
            if (existing == null || !isSelfRegistered(existing.getGoogleSubject())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_SIGN_IN_REQUIRED",
                        "Accounts on this email domain sign in with Google");
            }
        }
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(email, request.password()));
        } catch (AuthenticationException exception) {
            User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
            if (user != null && user.getStatus() != UserStatus.ACTIVE
                    && passwordEncoder.matches(request.password(), user.getPasswordHash())) {
                if (user.getStatus() == UserStatus.LOCKED) {
                    recordFailedLogin(user.getId(), email, "ACCOUNT_LOCKED", "password");
                    throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Account is locked");
                }
                recordFailedLogin(user.getId(), email, "ACCOUNT_INACTIVE", "password");
                throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_INACTIVE", "Account is inactive");
            }
            recordFailedLogin(user != null ? user.getId() : null, email, "INVALID_CREDENTIALS", "password");
            throw invalidCredentials();
        }

        ClubPrincipal principal = (ClubPrincipal) authentication.getPrincipal();
        assert principal != null;
        User user = userRepository.findById(principal.id()).orElseThrow(this::invalidCredentials);
        boolean admin = isTier1To3Admin(user.getId());
        if (user.isTwoFactorEnabled() && admin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "TWO_FACTOR_REQUIRED",
                    "Two-factor verification code is required");
        }
        auditService.record(user.getId(), AuditAction.USER_LOGGED_IN, user.getId(), null, null,
                Map.of("email", user.getEmail(), "method", "password"));
        notifyLoginSuccess(user, "password", admin);
        return new SignedIn(principal, new AuthResponse(userMapper.toResponse(user)));
    }

    @Override
    @Transactional
    public SignedIn register(RegisterRequest request) {
        if (!selfRegistrationOpen()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SIGN_UP_CLOSED", "Sign-up is closed; an administrator issues accounts");
        }
        String email = normalizeEmail(request.email());
        String studentCode = blankToNull(request.studentCode());
        String phone = blankToNull(request.phone());
        if (phone != null && !UserConstants.isValidStrictPhone(phone)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PHONE",
                    "Số điện thoại không hợp lệ (chỉ gồm 10–11 chữ số bắt đầu bằng 0 hoặc định dạng quốc tế +84...)");
        }
        if (studentCode != null) {
            if (!studentCode.matches(UserConstants.STUDENT_CODE_PATTERN)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STUDENT_CODE",
                        "Mã số sinh viên chỉ gồm 6–12 chữ số (VD: 23110209)");
            }
            if (email.endsWith("@st.vju.ac.vn")) {
                String prefix = email.substring(0, email.indexOf('@'));
                if (prefix.matches(UserConstants.STUDENT_CODE_PATTERN) && !prefix.equals(studentCode)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "STUDENT_CODE_EMAIL_MISMATCH",
                            "Mã số sinh viên phải trùng khớp với phần đầu email @st.vju.ac.vn");
                }
            }
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email is already registered");
        }
        if (studentCode != null && userRepository.existsByStudentCodeIgnoreCase(studentCode)) {
            throw new ApiException(HttpStatus.CONFLICT, "STUDENT_CODE_ALREADY_EXISTS", "Student code is already registered");
        }
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setStudentCode(studentCode);
        user.setPhone(blankToNull(request.phone()));
        user.setStatus(UserStatus.ACTIVE);
        user.setRequiresPasswordChange(false);
        user.setGoogleSubject(SELF_REGISTERED_MARKER + ":" + UUID.randomUUID());
        User saved = userRepository.saveAndFlush(user);
        auditService.record(saved.getId(), AuditAction.USER_CREATED, saved.getId(), null, null,
                Map.of("email", saved.getEmail(), "source", "self-register"));
        auditService.record(saved.getId(), AuditAction.USER_LOGGED_IN, saved.getId(), null, null,
                Map.of("email", saved.getEmail(), "method", "register"));
        ClubPrincipal principal = new ClubPrincipal(saved.getId(), saved.getEmail(), null, true);
        return new SignedIn(principal, new AuthResponse(userMapper.toResponse(saved)));
    }

    @Override
    @Transactional
    public SignedIn loginWithGoogle(GoogleLoginRequest request) {
        var google = effectiveGoogle();
        if (!google.isEnabled()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "GOOGLE_SIGN_IN_DISABLED", "Google sign-in is not enabled");
        }
        GoogleIdentity identity = googleIdTokenVerifier.verify(request.credential());
        String email = identity.email() == null ? null : normalizeEmail(identity.email());
        if (!identity.emailVerified() || identity.hostedDomain() == null || identity.hostedDomain().isBlank()
                || !google.isGoogleEmail(email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_DOMAIN_NOT_ALLOWED",
                    "Only school Google accounts can sign in");
        }
        boolean register = Boolean.TRUE.equals(request.register());
        User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> createStudent(identity, email, register));
        if (user.getGoogleSubject() != null
                && !isSelfRegistered(user.getGoogleSubject())
                && !user.getGoogleSubject().equals(identity.subject())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_ACCOUNT_MISMATCH",
                    "This account is linked to a different Google account");
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            if (user.getStatus() == UserStatus.LOCKED) {
                throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Account is locked");
            }
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_INACTIVE", "Account is inactive");
        }
        if (user.isTwoFactorEnabled() && isTier1To3Admin(user.getId())) {
            String otpCode = CriticalActionOtpSupport.resolveOtp(request.otpCode());
            if (otpCode == null || otpCode.isBlank()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "TWO_FACTOR_REQUIRED",
                        "Two-factor verification code is required");
            }
            if (twoFactorOtpService == null) {
                throw new ApiException(HttpStatus.FORBIDDEN, "TWO_FACTOR_REQUIRED",
                        "Two-factor verification service is unavailable");
            }
            twoFactorOtpService.verifyOtp(user.getId(), TwoFactorOtpService.PURPOSE_LOGIN_2FA, null, otpCode);
        }
        user.setGoogleSubject(identity.subject());
        user.setRequiresPasswordChange(false);
        String picture = identity.picture();
        if (picture != null && picture.startsWith("https://") && picture.length() <= 500) {
            String currentAvatar = user.getAvatarUrl();
            boolean isBlankOrGoogle = currentAvatar == null
                    || currentAvatar.isBlank()
                    || currentAvatar.contains("googleusercontent.com");
            if (isBlankOrGoogle) {
                user.setAvatarUrl(picture);
            }
        }
        User saved = userRepository.saveAndFlush(user);
        auditService.record(saved.getId(), AuditAction.USER_LOGGED_IN, saved.getId(), null, null,
                Map.of("email", saved.getEmail(), "method", "google"));
        notifyLoginSuccess(saved, "google", isTier1To3Admin(saved.getId()));
        ClubPrincipal principal = new ClubPrincipal(saved.getId(), saved.getEmail(), null, true);
        return new SignedIn(principal, new AuthResponse(userMapper.toResponse(saved)));
    }

    @Override
    @Transactional(readOnly = true)
    public UUID resolveGoogleUserIdForTwoFactor(String credential) {
        var google = effectiveGoogle();
        if (!google.isEnabled()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "GOOGLE_SIGN_IN_DISABLED", "Google sign-in is not enabled");
        }
        GoogleIdentity identity = googleIdTokenVerifier.verify(credential);
        String email = identity.email() == null ? null : normalizeEmail(identity.email());
        if (!identity.emailVerified() || identity.hostedDomain() == null || identity.hostedDomain().isBlank()
                || !google.isGoogleEmail(email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_DOMAIN_NOT_ALLOWED",
                    "Only school Google accounts can sign in");
        }
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_ACCOUNT_NOT_REGISTERED",
                        "This school account has not signed up yet"));
        if (user.getGoogleSubject() != null
                && !isSelfRegistered(user.getGoogleSubject())
                && !user.getGoogleSubject().equals(identity.subject())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_ACCOUNT_MISMATCH",
                    "This account is linked to a different Google account");
        }
        if (user.getStatus() == UserStatus.LOCKED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Account is locked");
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_INACTIVE", "Account is inactive");
        }
        return user.getId();
    }

    private boolean selfRegistrationOpen() {
        return settingsService == null || settingsService.current().allowSelfRegistration();
    }

    private User createStudent(GoogleIdentity identity, String email, boolean register) {
        if (!register) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_ACCOUNT_NOT_REGISTERED",
                    "This school account has not signed up yet");
        }
        if (!effectiveGoogle().createAccounts() || !selfRegistrationOpen()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_SIGN_UP_CLOSED",
                    "Sign-up is closed; an administrator issues accounts");
        }
        String localPart = email.substring(0, email.indexOf('@'));
        String name = identity.name() == null || identity.name().isBlank() ? localPart : identity.name().trim();
        byte[] secret = new byte[32];
        RANDOM.nextBytes(secret);
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(Base64.getEncoder().encodeToString(secret)));
        user.setFullName(name.length() > 200 ? name.substring(0, 200) : name);
        if (STUDENT_CODE.matcher(localPart).matches() && !userRepository.existsByStudentCodeIgnoreCase(localPart)) {
            user.setStudentCode(localPart);
        }
        String picture = identity.picture();
        if (picture != null && picture.startsWith("https://") && picture.length() <= 500) {
            user.setAvatarUrl(picture);
        }
        user.setStatus(UserStatus.ACTIVE);
        user.setRequiresPasswordChange(false);
        User saved = userRepository.saveAndFlush(user);
        auditService.record(saved.getId(), AuditAction.USER_CREATED, saved.getId(), null, null,
                Map.of("email", saved.getEmail(), "source", "google"));
        return saved;
    }

    @Override
    public GoogleSignInConfigResponse googleSignInConfig() {
        var google = effectiveGoogle();
        return google.isEnabled()
                ? new GoogleSignInConfigResponse(true, google.clientId(), google.allowedDomains())
                : new GoogleSignInConfigResponse(false, null, List.of());
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(UUID userId) {
        return userMapper.toResponse(userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found")));
    }

    @Override
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request, String currentSessionId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CURRENT_PASSWORD_INVALID", "Current password is invalid");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setRequiresPasswordChange(false);
        userRepository.saveAndFlush(user);
        userSessionService.endSessionsExcept(userId, currentSessionId);
        auditService.record(userId, AuditAction.USER_PASSWORD_CHANGED, userId, null, null, null);
    }

    @Override
    @Transactional
    public ForgotPasswordOtpResponse requestPasswordReset(ForgotPasswordRequest request) {
        return AuthServiceSupport.requestPasswordReset(
                request,
                userRepository,
                passwordEncoder,
                auditService,
                settingsService,
                notificationService,
                userRoleRepository,
                roleRepository,
                otpRepository,
                otpMailService);
    }

    @Override
    @Transactional
    public void resetPasswordWithOtp(ResetPasswordWithOtpRequest request) {
        AuthServiceSupport.resetPasswordWithOtp(
                request,
                userRepository,
                passwordEncoder,
                userSessionService,
                auditService,
                otpRepository,
                otpAttemptService);
    }

    private boolean isTier1To3Admin(UUID userId) {
        if (twoFactorOtpService != null) {
            return twoFactorOtpService.isTier1To3Admin(userId);
        }
        return userRoleRepository != null && userRoleRepository.holdsTier1To3AdminRole(userId);
    }

    private ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials");
    }

    private String normalizeEmail(String email) {
        return AuthServiceSupport.normalizeEmail(email);
    }

    private String blankToNull(String value) {
        return AuthServiceSupport.blankToNull(value);
    }

    private boolean isSelfRegistered(String googleSubject) {
        return googleSubject != null
                && (SELF_REGISTERED_MARKER.equals(googleSubject)
                || googleSubject.startsWith(SELF_REGISTERED_MARKER + ":"));
    }

    private void recordFailedLogin(UUID targetUserId, String email, String reason, String method) {
        if (securityTelemetryService == null) return;
        try {
            securityTelemetryService.recordLoginFailed(targetUserId, email, reason, method);
        } catch (RuntimeException ignored) {
        }
    }

    private void notifyLoginSuccess(User user, String method, boolean isAdmin) {
        if (securityTelemetryService == null) return;
        try {
            securityTelemetryService.onLoginSuccess(user, method, isAdmin);
        } catch (RuntimeException ignored) {
        }
    }
}
