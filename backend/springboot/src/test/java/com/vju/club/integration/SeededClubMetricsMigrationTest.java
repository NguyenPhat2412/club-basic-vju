package com.vju.club.integration;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import javax.sql.DataSource;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class SeededClubMetricsMigrationTest extends ApiIntegrationTest {
    @Autowired DataSource dataSource;

    @Test
    void removesUntouchedSeededFiguresAndKeepsWhatClubsWrote() {
        String schema = "seeded_metrics_" + UUID.randomUUID().toString().replace("-", "");
        try {
            migrateTo(schema, "26");
            db.execute("INSERT INTO " + schema + ".clubs(code, name) VALUES ('VJUS', 'Bóng đá'), ('BIGHEART', 'BigHeart'), ('NEWCLUB', 'Mới') "
                    + "ON CONFLICT DO NOTHING");
            migrateTo(schema, "86");
            assertThat(metrics(schema, "VJUS")).isEqualTo(4);
            db.execute("UPDATE " + schema + ".clubs SET overview_config = jsonb_set(overview_config::jsonb, '{customMetrics,1,value}', '\"900 giờ\"')::text "
                    + "WHERE code = 'BIGHEART'");

            migrateTo(schema, "87");

            assertThat(metrics(schema, "VJUS")).isZero();
            assertThat(db.queryForObject("SELECT overview_config::jsonb ->> 'slogan' FROM " + schema + ".clubs WHERE code = 'VJUS'", String.class))
                    .isNotBlank();
            assertThat(metrics(schema, "BIGHEART")).isEqualTo(1);
            assertThat(db.queryForObject("SELECT overview_config::jsonb #>> '{customMetrics,0,value}' FROM " + schema
                    + ".clubs WHERE code = 'BIGHEART'", String.class)).isEqualTo("900 giờ");
            assertThat(db.queryForObject("SELECT overview_config FROM " + schema + ".clubs WHERE code = 'NEWCLUB'", String.class))
                    .isEqualTo("{}");
        } finally {
            db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    private void migrateTo(String schema, String version) {
        Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target(version).load().migrate();
    }

    private int metrics(String schema, String code) {
        return db.queryForObject("SELECT jsonb_array_length(overview_config::jsonb -> 'customMetrics') FROM " + schema
                + ".clubs WHERE code = ?", Integer.class, code);
    }
}
