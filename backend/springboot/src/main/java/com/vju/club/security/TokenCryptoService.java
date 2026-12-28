package com.vju.club.security;

import com.vju.club.config.FacebookProperties;
import com.vju.club.error.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Encrypts third-party OAuth/Page access tokens at rest using AES-256-GCM before persisting to PostgreSQL.
 */
@Component
public class TokenCryptoService {
    private static final Logger log = LoggerFactory.getLogger(TokenCryptoService.class);
    /** Public in this repository: only good for local development, and for reading secrets saved before a real key was set. */
    private static final String LOCAL_KEY = "vju-clubhub-local-fb-aes256-key-2026";
    private static final String PREFIX = "enc:v1:";
    private static final int IV_LENGTH = 12;
    private static final int TAG_BITS = 128;

    private final SecretKeySpec keySpec;
    private final boolean privateKeyMissing;
    private final SecureRandom random = new SecureRandom();

    public TokenCryptoService(FacebookProperties properties, Environment environment) {
        String configured = properties.getTokenEncryptionKey();
        boolean usesLocalKey = configured == null || configured.isBlank() || LOCAL_KEY.equals(configured);
        this.keySpec = deriveKey(usesLocalKey ? LOCAL_KEY : configured);
        this.privateKeyMissing = usesLocalKey && environment.acceptsProfiles(Profiles.of("prod"));
        if (privateKeyMissing) {
            log.error("FACEBOOK_TOKEN_ENCRYPTION_KEY is not set: new integration secrets will be refused until it is");
        }
    }

    public String encrypt(String plaintext) {
        if (plaintext == null || plaintext.isBlank()) {
            throw new IllegalArgumentException("Token plaintext must not be blank");
        }
        if (privateKeyMissing) {
            throw new ApiException(HttpStatus.CONFLICT, "ENCRYPTION_KEY_NOT_CONFIGURED",
                    "Máy chủ chưa đặt FACEBOOK_TOKEN_ENCRYPTION_KEY nên chưa thể lưu khoá bí mật");
        }
        try {
            byte[] iv = new byte[IV_LENGTH];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, new GCMParameterSpec(TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            ByteBuffer combined = ByteBuffer.allocate(iv.length + encrypted.length);
            combined.put(iv);
            combined.put(encrypted);
            return PREFIX + Base64.getEncoder().encodeToString(combined.array());
        } catch (Exception e) {
            throw new IllegalStateException("Failed to encrypt integration access token", e);
        }
    }

    public String decrypt(String ciphertext) {
        if (ciphertext == null || !ciphertext.startsWith(PREFIX)) {
            throw new IllegalArgumentException("Unsupported encrypted token format");
        }
        try {
            byte[] decoded = Base64.getDecoder().decode(ciphertext.substring(PREFIX.length()));
            if (decoded.length <= IV_LENGTH) {
                throw new IllegalArgumentException("Encrypted token payload is truncated");
            }
            byte[] iv = new byte[IV_LENGTH];
            byte[] encrypted = new byte[decoded.length - IV_LENGTH];
            System.arraycopy(decoded, 0, iv, 0, IV_LENGTH);
            System.arraycopy(decoded, IV_LENGTH, encrypted, 0, encrypted.length);
            try {
                return decrypt(keySpec, iv, encrypted);
            } catch (AEADBadTagException savedBeforeTheServerHadItsOwnKey) {
                return decrypt(deriveKey(LOCAL_KEY), iv, encrypted);
            }
        } catch (Exception e) {
            throw new IllegalStateException("Failed to decrypt integration access token", e);
        }
    }

    private static String decrypt(SecretKeySpec key, byte[] iv, byte[] encrypted) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
        return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
    }

    private static SecretKeySpec deriveKey(String rawSecret) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(rawSecret.getBytes(StandardCharsets.UTF_8));
            return new SecretKeySpec(digest, "AES");
        } catch (Exception e) {
            throw new IllegalStateException("Failed to initialize AES-256 key", e);
        }
    }
}
