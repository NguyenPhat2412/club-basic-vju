import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { CLUB_FIELD_LIMITS, getCharacterCounterMeta } from "@/forms/club/club-form";

function readBackendClubConstant(name: string): number {
  const javaPath = path.resolve(
    process.cwd(),
    "../backend/springboot/src/main/java/com/vju/club/common/ClubConstants.java",
  );
  const src = fs.readFileSync(javaPath, "utf8");
  const match = src.match(new RegExp(`public static final int ${name}\\s*=\\s*(\\d+);`));
  assert.ok(match, `Expected ClubConstants.java to define ${name}`);
  return Number(match[1]);
}

test("CLUB_FIELD_LIMITS matches backend ClubConstants.java 1:1 (Facebook-style bio & profile caps)", () => {
  assert.equal(CLUB_FIELD_LIMITS.code, readBackendClubConstant("MAX_CODE_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.name, readBackendClubConstant("MAX_NAME_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.activityField, readBackendClubConstant("MAX_ACTIVITY_FIELD_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.description, readBackendClubConstant("MAX_DESCRIPTION_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.contactEmail, readBackendClubConstant("MAX_EMAIL_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.url, readBackendClubConstant("MAX_URL_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.slogan, readBackendClubConstant("MAX_SLOGAN_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.campusLocation, readBackendClubConstant("MAX_CAMPUS_LOCATION_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.operatingSchedule, readBackendClubConstant("MAX_OPERATING_SCHEDULE_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.maxCustomMetrics, readBackendClubConstant("MAX_CUSTOM_METRICS"));
  assert.equal(CLUB_FIELD_LIMITS.metricLabel, readBackendClubConstant("MAX_METRIC_LABEL_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.metricValue, readBackendClubConstant("MAX_METRIC_VALUE_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.metricSub, readBackendClubConstant("MAX_METRIC_SUB_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.maxHighlights, readBackendClubConstant("MAX_HIGHLIGHTS"));
  assert.equal(CLUB_FIELD_LIMITS.highlightTitle, readBackendClubConstant("MAX_HIGHLIGHT_TITLE_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.highlightTag, readBackendClubConstant("MAX_HIGHLIGHT_TAG_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.highlightDescription, readBackendClubConstant("MAX_HIGHLIGHT_DESC_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.postTitle, readBackendClubConstant("MAX_POST_TITLE_LENGTH"));
  assert.equal(CLUB_FIELD_LIMITS.postContent, readBackendClubConstant("MAX_POST_CONTENT_LENGTH"));
});

test("getCharacterCounterMeta transitions cleanly across neutral, warning (>= 85%), and danger (100%)", () => {
  const low = getCharacterCounterMeta("VJU Club", 300);
  assert.deepEqual(low, { count: 8, max: 300, remaining: 292, tone: "neutral" });

  const warn = getCharacterCounterMeta("a".repeat(260), 300);
  assert.deepEqual(warn, { count: 260, max: 300, remaining: 40, tone: "warning" });

  const full = getCharacterCounterMeta("a".repeat(300), 300);
  assert.deepEqual(full, { count: 300, max: 300, remaining: 0, tone: "danger" });
});

test("all 4 club content forms wire CLUB_FIELD_LIMITS, live character counters, and stay < 400 lines", () => {
  const files = [
    "src/components/management/ClubProfileSettingsPanel.tsx",
    "src/components/management/ClubOverviewCustomizer.tsx",
    "src/components/management/ClubMemberModals.tsx",
    "src/components/management/ClubPostsPanel.tsx",
    "src/components/ui/input.tsx",
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    const lines = src.split("\n").length;
    assert.ok(lines < 400, `Expected ${rel} to stay < 400 lines, got ${lines}`);
    if (rel !== "src/components/ui/input.tsx") {
      assert.match(src, /CLUB_FIELD_LIMITS/, `Expected ${rel} to enforce CLUB_FIELD_LIMITS`);
      assert.match(src, /(?:counter=\{\{|CharacterCounter)/, `Expected ${rel} to render live character counters`);
    }
  }
});
