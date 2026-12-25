import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { directivesApi } from "@/api/directive/directives.api";
import { qk } from "@/lib/api/query-keys";
import { NAV_LABEL_FALLBACKS } from "@/config/navigation-labels";
import { PERMISSION_META, MODULE_LABELS } from "@/utils/access/permission-meta";
import {
  ASSIGNMENT_STATUS_LABELS,
  COHOST_STATUS_LABELS,
  DIRECTIVE_SOURCE_LABELS,
  DIRECTIVE_STATUS_LABELS,
  EVALUATION_RATING_LABELS,
} from "@/types/directive/directive.types";

test("directivesApi exposes all 16 directive, co-host, and campaign rollup methods", () => {
  const methods = [
    "directives",
    "directiveDetail",
    "createDirective",
    "updateDirective",
    "issueDirective",
    "cancelDirective",
    "remindDirective",
    "respondDirectiveAssignment",
    "submitDirectiveReport",
    "evaluateDirectiveAssignment",
    "directivesSummaryReport",
    "eventCoHosts",
    "clubCoHostInvitations",
    "inviteEventCoHosts",
    "respondEventCoHost",
    "eventCampaignSummary",
  ] as const;
  for (const m of methods) {
    assert.equal(typeof directivesApi[m], "function", `Missing method ${m}`);
  }
});

test("query keys and all 7 new RBAC permission metadata entries are registered", () => {
  assert.deepEqual(qk.directives("all"), ["directives", "all"]);
  assert.deepEqual(qk.campaignSummary("ev-1"), ["campaign-summary", "ev-1"]);
  assert.deepEqual(qk.clubCoHostInvitations("c-1"), ["club-co-host-invitations", "c-1"]);

  assert.ok(MODULE_LABELS.directive);
  for (const key of [
    "directive.view",
    "directive.create",
    "directive.manage",
    "directive.evaluate",
    "directive.respond",
    "event.approve",
    "event.cohost",
  ]) {
    assert.ok(PERMISSION_META[key]?.label, `Missing label for ${key}`);
    assert.ok(PERMISSION_META[key]?.description, `Missing description for ${key}`);
  }
});

test("clean Vietnamese labels and EN/JA navigation fallbacks match standards", () => {
  assert.equal(DIRECTIVE_SOURCE_LABELS.VJU_ANNUAL, "Thường niên Đoàn VJU");
  assert.equal(DIRECTIVE_SOURCE_LABELS.VNU_DIRECTIVE, "Đoàn – Hội VNU triển khai");
  assert.equal(DIRECTIVE_STATUS_LABELS.ISSUED, "Đã ban hành");
  assert.equal(ASSIGNMENT_STATUS_LABELS.ASSIGNED, "Chờ tiếp nhận");
  assert.equal(EVALUATION_RATING_LABELS.EXCELLENT, "Hoàn thành xuất sắc");
  assert.equal(COHOST_STATUS_LABELS.ACCEPTED, "Đang đồng tổ chức");

  assert.deepEqual(NAV_LABEL_FALLBACKS["Kế hoạch chỉ đạo"], { en: "Directives", ja: "青年団計画" });
  assert.deepEqual(NAV_LABEL_FALLBACKS["Kế hoạch & Phối hợp"], { en: "Directives & Collab", ja: "計画・共催" });
});

test("every directive UI component stays under 400 lines", () => {
  const dir = path.resolve(process.cwd(), "src/components/directive");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx"));
  assert.ok(files.length >= 4);
  for (const file of files) {
    const lines = fs.readFileSync(path.join(dir, file), "utf8").split("\n").length;
    assert.ok(lines < 400, `${file} exceeds 400 lines (${lines})`);
  }
});
