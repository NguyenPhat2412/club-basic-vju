import assert from "node:assert/strict";
import test from "node:test";
import { translateUiText } from "@/i18n/translator";
import {
  getSystemRoleMeta,
  roleDescription,
  roleDisplayLabel,
  SYSTEM_ROLE_META,
} from "@/utils/access/role-meta";

const OPERATIONAL_ROLES = [
  {
    code: "DEPARTMENT_DEPUTY",
    vi: "Phó ban",
    en: "Department Deputy",
    ja: "副班長（部署副リーダー）",
    scope: "DEPARTMENT",
  },
  {
    code: "CLUB_SECRETARY",
    vi: "Thư ký / Hành chính CLB",
    en: "Club Secretary / Admin",
    ja: "クラブ書記・事務",
    scope: "CLUB",
  },
  {
    code: "CLUB_TREASURER",
    vi: "Thủ quỹ CLB",
    en: "Club Treasurer",
    ja: "クラブ会計担当",
    scope: "CLUB",
  },
  {
    code: "CLUB_COLLABORATOR",
    vi: "Cộng tác viên / Tập sự",
    en: "Collaborator / Probationary Member",
    ja: "協力スタッフ・見習い部員",
    scope: "CLUB",
  },
] as const;

test("SYSTEM_ROLE_META defines metadata for all 4 V67 operational club roles", () => {
  for (const role of OPERATIONAL_ROLES) {
    const meta = getSystemRoleMeta(role.code);
    assert.ok(meta, `Missing SYSTEM_ROLE_META for ${role.code}`);
    assert.equal(meta.label, role.vi);
    assert.equal(meta.scope, role.scope);
    assert.ok(meta.description.length > 20);
    assert.equal(SYSTEM_ROLE_META[role.code]?.code, role.code);
  }
});

test("operational role labels and descriptions translate cleanly to EN and JA", () => {
  for (const role of OPERATIONAL_ROLES) {
    assert.equal(translateUiText(role.vi, "en"), role.en);
    assert.equal(translateUiText(role.vi, "ja"), role.ja);

    const desc = SYSTEM_ROLE_META[role.code]!.description;
    const enDesc = translateUiText(desc, "en");
    const jaDesc = translateUiText(desc, "ja");
    assert.notEqual(enDesc, desc, `Missing EN translation for ${role.code} description`);
    assert.notEqual(jaDesc, desc, `Missing JA translation for ${role.code} description`);
  }
});

test("roleDisplayLabel and roleDescription resolve cleanly by code fallback", () => {
  assert.equal(roleDisplayLabel({ code: "DEPARTMENT_DEPUTY" }), "Phó ban");
  assert.equal(roleDisplayLabel({ roleCode: "CLUB_TREASURER" }), "Thủ quỹ CLB");
  assert.match(roleDescription({ code: "CLUB_SECRETARY", description: undefined }), /điểm rèn luyện/i);
  assert.equal(roleDescription({ code: "CLUB_COLLABORATOR", description: "Mô tả tuỳ chỉnh" }), "Mô tả tuỳ chỉnh");
});

test("SYSTEM_ROLE_META defines dedicated Youth Union roles with EN and JA translations", () => {
  const youthUnionRoles = [
    {
      code: "YOUTH_UNION_LEADER",
      vi: "Thường trực BCH Đoàn",
      en: "Youth Union Standing Board",
      ja: "青年団常任執行委員会",
    },
    {
      code: "YOUTH_UNION_OFFICER",
      vi: "Ủy viên BCH Đoàn",
      en: "Youth Union Executive Officer",
      ja: "青年団執行委員",
    },
  ] as const;

  for (const role of youthUnionRoles) {
    const meta = getSystemRoleMeta(role.code);
    assert.ok(meta, `Missing SYSTEM_ROLE_META for ${role.code}`);
    assert.equal(meta.label, role.vi);
    assert.equal(meta.scope, "CLUB");
    assert.equal(translateUiText(role.vi, "en"), role.en);
    assert.equal(translateUiText(role.vi, "ja"), role.ja);
    assert.notEqual(translateUiText(meta.description, "en"), meta.description);
    assert.notEqual(translateUiText(meta.description, "ja"), meta.description);
  }
});
