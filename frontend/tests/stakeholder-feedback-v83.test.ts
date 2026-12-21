import assert from "node:assert/strict";
import test from "node:test";
import { buildNavigationSections } from "@/config/navigation";
import { computeVisibleClubTabs } from "@/forms/club/club-form";
import {
  defaultSystemSettingsInput,
  toSystemSettingsPayload,
} from "@/forms/settings/settings-form";
import { validateSupportScreenshotFile } from "@/components/support/support-screenshot";
import { translateUiText } from "@/i18n/translator";

test("FB-05: chat feature flag defaults to false and gates sidebar + club management tabs", () => {
  const defaults = defaultSystemSettingsInput();
  assert.equal(defaults.chatEnabled, false);
  assert.equal(toSystemSettingsPayload({ ...defaults, chatEnabled: true }).chatEnabled, true);

  const canAll = () => true;
  const tabsOff = computeVisibleClubTabs("club-1", canAll, { chatEnabled: false });
  assert.equal(tabsOff.some((t) => t.value === "chat"), false);

  const tabsOn = computeVisibleClubTabs("club-1", canAll, { chatEnabled: true });
  assert.equal(tabsOn.some((t) => t.value === "chat"), true);

  const studentNavOff = buildNavigationSections({
    authenticated: true,
    mustChangePassword: false,
    can: (k) => k === "club.view" || k === "chat.view",
    chatEnabled: false,
  });
  const hrefsOff = studentNavOff.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href)));
  assert.equal(hrefsOff.includes("/management?tab=chat"), false);
  assert.equal(hrefsOff.includes("/management?tab=overview"), true);

  const studentNavOn = buildNavigationSections({
    authenticated: true,
    mustChangePassword: false,
    can: (k) => k === "club.view" || k === "chat.view",
    chatEnabled: true,
  });
  const hrefsOn = studentNavOn.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href)));
  assert.equal(hrefsOn.includes("/management?tab=chat"), true);
});

test("FB-06: support screenshot validator enforces image MIME types and 5MB cap", () => {
  const validPng = new File([new Uint8Array(128)], "bug.png", { type: "image/png" });
  assert.equal(validateSupportScreenshotFile(validPng), null);

  const invalidSvg = new File(["<svg/>"], "xss.svg", { type: "image/svg+xml" });
  assert.notEqual(validateSupportScreenshotFile(invalidSvg), null);

  const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" });
  assert.notEqual(validateSupportScreenshotFile(oversized), null);
});

test("V83 stakeholder feedback labels translate cleanly in EN and JA", () => {
  for (const phrase of [
    "Tên sự kiện",
    "Điền đơn ứng tuyển",
    "Duyệt đơn ngay",
    "Trang giới thiệu",
    "Chụp màn hình",
    "Trưởng các ban chuyên môn Đoàn Trường",
  ]) {
    const en = translateUiText(phrase, "en");
    const ja = translateUiText(phrase, "ja");
    assert.notEqual(en, phrase, `Missing EN translation for ${phrase}`);
    assert.notEqual(ja, phrase, `Missing JA translation for ${phrase}`);
  }
});
