package com.vju.club.security;

import com.vju.club.config.FacebookProperties;
import com.vju.club.error.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TokenCryptoServiceTest {

    @Test
    void productionWithoutItsOwnKeyRefusesNewSecretsButStillReadsOldOnes() {
        String savedEarlier = service("", "local").encrypt("page-token");
        TokenCryptoService production = service("", "prod");

        assertThatThrownBy(() -> production.encrypt("new-token"))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getCode()).isEqualTo("ENCRYPTION_KEY_NOT_CONFIGURED"));
        assertThat(production.decrypt(savedEarlier)).isEqualTo("page-token");
    }

    @Test
    void productionWithItsOwnKeyEncryptsAndDecrypts() {
        TokenCryptoService production = service("a-private-key-that-only-the-server-has", "prod");
        assertThat(production.decrypt(production.encrypt("page-token"))).isEqualTo("page-token");
    }

    @Test
    void settingTheKeyLaterKeepsEarlierSecretsReadable() {
        String savedEarlier = service("", "local").encrypt("smtp-password");
        assertThat(service("a-private-key-that-only-the-server-has", "prod").decrypt(savedEarlier)).isEqualTo("smtp-password");
    }

    @Test
    void anotherServersSecretStaysUnreadable() {
        String foreign = service("someone-elses-key", "prod").encrypt("page-token");
        assertThatThrownBy(() -> service("a-private-key-that-only-the-server-has", "prod").decrypt(foreign))
                .isInstanceOf(IllegalStateException.class);
    }

    private static TokenCryptoService service(String key, String profile) {
        FacebookProperties properties = new FacebookProperties();
        properties.setTokenEncryptionKey(key);
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles(profile);
        return new TokenCryptoService(properties, environment);
    }
}
