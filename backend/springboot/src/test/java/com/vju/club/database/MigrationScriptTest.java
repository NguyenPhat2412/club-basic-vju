package com.vju.club.database;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MigrationScriptTest {
    private static final Path MIGRATION_DIR = Path.of("src/main/resources/db/migration");
    private static final Path MIGRATION = MIGRATION_DIR.resolve("V1__create_phase1_schema.sql");
    private static final Path PHASE_TWO_MIGRATION = MIGRATION_DIR.resolve("V7__club_applications.sql");
    private static final Path V67_OPERATIONAL_ROLES = MIGRATION_DIR.resolve("V67__club_operational_roles.sql");
    private static final Set<String> TABLES = Set.of(
            "users", "clubs", "departments", "memberships",
            "department_members", "permissions", "user_permissions",
            "permission_audit_logs"
    );

    @Test
    void migrationDefinesAllPhaseOneTablesAndPermissionSeed() throws IOException {
        String sql = Files.readString(MIGRATION);

        assertEquals(8, Pattern.compile("CREATE TABLE", Pattern.CASE_INSENSITIVE)
                .matcher(sql).results().count());
        TABLES.forEach(table -> assertTrue(
                sql.matches("(?s).*CREATE TABLE\\s+" + table + "\\s*\\(.*"),
                "missing table " + table));
        assertTrue(sql.contains("ON CONFLICT (permission_key) DO NOTHING"));
        assertTrue(sql.contains("CREATE UNIQUE INDEX uq_user_permissions_active_global"));
        assertTrue(sql.contains("CREATE UNIQUE INDEX uq_user_permissions_active_club"));
        assertTrue(sql.contains("CREATE UNIQUE INDEX uq_user_permissions_active_department"));
        assertTrue(sql.contains("password_hash"));
        assertTrue(!sql.contains("password TEXT"));
    }

    @Test
    void phaseTwoMigrationDefinesApplicationsPermissionsAndPendingUniqueness() throws IOException {
        String sql = Files.readString(PHASE_TWO_MIGRATION);

        assertTrue(sql.matches("(?s).*CREATE TABLE\\s+club_applications\\s*\\(.*"));
        assertTrue(sql.contains("CREATE UNIQUE INDEX uq_club_applications_pending"));
        assertTrue(sql.contains("WHERE status = 'PENDING'"));
        for (String permission : new String[]{
                "application.view", "application.view_detail", "application.create", "application.cancel",
                "application.review", "application.approve", "application.reject"}) {
            assertTrue(sql.contains("'" + permission + "'"), "missing permission " + permission);
        }
        assertTrue(sql.contains("APPLICATION"));
        assertTrue(sql.contains("message VARCHAR(2000)"));
        assertTrue(sql.contains("review_note VARCHAR(1000)"));
    }

    @Test
    void v67OperationalRolesSeedsFourSystemRolesWithValidInScopePermissions() throws IOException {
        assertTrue(Files.exists(V67_OPERATIONAL_ROLES), "Missing V67__club_operational_roles.sql");
        String sql = Files.readString(V67_OPERATIONAL_ROLES);

        assertTrue(sql.contains("ON CONFLICT (lower(code)) DO NOTHING"),
                "roles insert must target uq_roles_code_ci (lower(code))");
        assertTrue(sql.contains("ON CONFLICT DO NOTHING"),
                "role_permissions inserts must be idempotent");
        assertFalse(sql.contains("is_system"), "roles table column is 'system', not 'is_system'");
        assertFalse(sql.contains("p.key"), "permissions table column is 'permission_key', not 'key'");

        Map<String, String> expectedRoleScopes = Map.of(
                "DEPARTMENT_DEPUTY", "DEPARTMENT",
                "CLUB_SECRETARY", "CLUB",
                "CLUB_TREASURER", "CLUB",
                "CLUB_COLLABORATOR", "CLUB"
        );
        Map<String, Integer> expectedCounts = Map.of(
                "DEPARTMENT_DEPUTY", 14,
                "CLUB_SECRETARY", 20,
                "CLUB_TREASURER", 11,
                "CLUB_COLLABORATOR", 7
        );

        for (String label : List.of(
                "Phó ban",
                "Thư ký / Hành chính CLB",
                "Thủ quỹ CLB",
                "Cộng tác viên / Tập sự")) {
            assertTrue(sql.contains("'" + label + "'"), "Missing Vietnamese role label: " + label);
        }

        Map<String, String> permissionScopes = loadPermissionScopesThroughVersion(66);
        Map<String, Set<String>> grantedByRole = extractRolePermissions(sql);
        assertEquals(expectedRoleScopes.keySet(), grantedByRole.keySet());

        for (Map.Entry<String, String> entry : expectedRoleScopes.entrySet()) {
            String roleCode = entry.getKey();
            String roleScope = entry.getValue();
            Set<String> keys = grantedByRole.get(roleCode);
            assertNotNull(keys, "Missing role_permissions insert for " + roleCode);
            assertEquals(expectedCounts.get(roleCode), keys.size(),
                    "Unexpected permission count for " + roleCode);

            for (String key : keys) {
                String permScope = permissionScopes.get(key);
                assertNotNull(permScope,
                        "Permission '" + key + "' referenced by " + roleCode + " does not exist in V1..V66");
                assertTrue(scopeRank(permScope) <= scopeRank(roleScope),
                        "Permission '" + key + "' (" + permScope + ") exceeds " + roleCode + " scope (" + roleScope + ")");
            }
        }

        // Deliberate least-privilege guardrails
        Set<String> deputy = grantedByRole.get("DEPARTMENT_DEPUTY");
        assertFalse(deputy.contains("department.member.remove"));
        assertFalse(deputy.contains("permission.assign"));
        assertFalse(deputy.contains("club.update"));

        Set<String> secretary = grantedByRole.get("CLUB_SECRETARY");
        assertFalse(secretary.contains("club.inactive"));
        assertFalse(secretary.contains("permission.assign"));
        assertFalse(secretary.contains("member.remove"));
        assertTrue(secretary.contains("report.training_points.view"));
        assertTrue(secretary.contains("certificate.issue"));

        Set<String> collaborator = grantedByRole.get("CLUB_COLLABORATOR");
        assertFalse(collaborator.contains("club.update"));
        assertFalse(collaborator.contains("event.create"));
        assertFalse(collaborator.contains("task.create"));
        assertFalse(collaborator.contains("document.upload"));
    }

    private static Map<String, String> loadPermissionScopesThroughVersion(int maxVersion) throws IOException {
        Pattern versionPattern = Pattern.compile("^V(\\d+)__.*\\.sql$");
        Pattern insertBlock = Pattern.compile(
                "INSERT\\s+INTO\\s+permissions\\s*\\([^)]+\\)\\s*VALUES\\s*(.*?);",
                Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
        Pattern insertRow = Pattern.compile(
                "\\(\\s*'([^']+)'\\s*,\\s*'[^']+'\\s*,\\s*'[^']+'\\s*,\\s*'([^']+)'");
        Pattern updateScope = Pattern.compile(
                "UPDATE\\s+permissions\\s+SET\\s+scope\\s*=\\s*'([^']+)'\\s+WHERE\\s+permission_key\\s+IN\\s*\\(([^)]+)\\)",
                Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
        Pattern singleQuoted = Pattern.compile("'([^']+)'");

        List<Path> files;
        try (var stream = Files.list(MIGRATION_DIR)) {
            files = stream
                    .filter(p -> {
                        Matcher m = versionPattern.matcher(p.getFileName().toString());
                        return m.matches() && Integer.parseInt(m.group(1)) <= maxVersion;
                    })
                    .sorted(Comparator.comparingInt(p -> {
                        Matcher m = versionPattern.matcher(p.getFileName().toString());
                        m.matches();
                        return Integer.parseInt(m.group(1));
                    }))
                    .toList();
        }

        Map<String, String> scopes = new LinkedHashMap<>();
        for (Path file : files) {
            String content = Files.readString(file);
            Matcher ins = insertBlock.matcher(content);
            while (ins.find()) {
                Matcher row = insertRow.matcher(ins.group(1));
                while (row.find()) {
                    scopes.put(row.group(1), row.group(2));
                }
            }
            Matcher upd = updateScope.matcher(content);
            while (upd.find()) {
                String nextScope = upd.group(1);
                Matcher key = singleQuoted.matcher(upd.group(2));
                while (key.find()) {
                    if (scopes.containsKey(key.group(1))) {
                        scopes.put(key.group(1), nextScope);
                    }
                }
            }
        }
        return scopes;
    }

    private static Map<String, Set<String>> extractRolePermissions(String sql) {
        Pattern block = Pattern.compile(
                "INSERT\\s+INTO\\s+role_permissions\\b.*?p\\.permission_key\\s+IN\\s*\\(([^)]+)\\)\\s*WHERE\\s+r\\.code\\s*=\\s*'([^']+)'",
                Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
        Pattern singleQuoted = Pattern.compile("'([^']+)'");

        Map<String, Set<String>> result = new LinkedHashMap<>();
        Matcher m = block.matcher(sql);
        while (m.find()) {
            String roleCode = m.group(2);
            Set<String> keys = new LinkedHashSet<>();
            Matcher key = singleQuoted.matcher(m.group(1));
            while (key.find()) {
                keys.add(key.group(1));
            }
            result.put(roleCode, keys);
        }
        return result;
    }

    private static int scopeRank(String scope) {
        return switch (scope) {
            case "DEPARTMENT" -> 0;
            case "CLUB" -> 1;
            case "GLOBAL" -> 2;
            default -> throw new IllegalArgumentException("Unknown scope: " + scope);
        };
    }
}
