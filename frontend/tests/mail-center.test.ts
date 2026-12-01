import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { mailApi } from "@/api/mail/mail.api";
import { qk } from "@/lib/api/query-keys";

test("mailApi exposes all 17 two-tier System Admin and Per-Club Email Center methods", () => {
  const methods: (keyof typeof mailApi)[] = [
    "systemMailTemplates",
    "updateSystemMailTemplate",
    "resetSystemMailTemplate",
    "previewSystemMailTemplate",
    "testSystemMailTemplate",
    "systemMailLogs",
    "retrySystemMailLog",
    "clubMailConfig",
    "updateClubMailConfig",
    "testClubMailSmtp",
    "clubMailTemplates",
    "updateClubMailTemplate",
    "resetClubMailTemplate",
    "previewClubMailTemplate",
    "testClubMailTemplate",
    "clubMailLogs",
    "retryClubMailLog",
  ];
  for (const name of methods) {
    assert.equal(typeof mailApi[name], "function", `Expected mailApi.${name} to be a function`);
  }
  assert.deepEqual(qk.systemMailTemplates(), ["system-mail-templates"]);
  assert.deepEqual(qk.clubMailConfig("c1"), ["club-mail-config", "c1"]);
  assert.deepEqual(qk.clubMailTemplates("c1"), ["club-mail-templates", "c1"]);
});

test("SystemSettingsView and ClubMailPageView mount MailCenterWorkspace cleanly and stay under 400 lines", () => {
  const sysView = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/settings/SystemSettingsView.tsx"),
    "utf8",
  );
  const clubTab = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/management/ClubSettingsTab.tsx"),
    "utf8",
  );
  const clubMailPage = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/mail/ClubMailPageView.tsx"),
    "utf8",
  );
  const clubMailRoute = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/(app)/clubs/[clubId]/mail/page.tsx"),
    "utf8",
  );
  assert.match(sysView, /<MailCenterWorkspace[\s\S]*scope="system"/);
  assert.match(clubTab, /ClubMailLauncherCard/);
  assert.match(clubMailPage, /<MailCenterWorkspace[\s\S]*scope="club"/);
  assert.match(clubMailPage, /club\.email\.view/);
  assert.match(clubMailPage, /club\.email\.manage/);
  assert.ok(clubMailRoute.trim().split("\n").length <= 20, "Route entry page.tsx must stay <= 20 lines");

  const mailFiles = [
    "src/components/mail/MailCenterWorkspace.tsx",
    "src/components/mail/ClubMailPageView.tsx",
    "src/components/mail/ClubMailLauncherCard.tsx",
    "src/components/mail/ClubMailConfigCard.tsx",
    "src/components/mail/MailTemplateList.tsx",
    "src/components/mail/MailTemplateEditor.tsx",
    "src/components/mail/MailTemplatePreview.tsx",
    "src/components/mail/MailDeliveryLogsTable.tsx",
  ];
  for (const rel of mailFiles) {
    const lines = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8").trim().split("\n").length;
    assert.ok(lines <= 400, `${rel} must stay <= 400 lines (got ${lines})`);
  }
});
