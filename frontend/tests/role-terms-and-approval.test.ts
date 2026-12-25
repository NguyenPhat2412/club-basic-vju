import assert from "node:assert/strict";
import test from "node:test";
import type { EffectivePermission } from "@/types/access/access.types";
import type { Role } from "@/lib/api";
import { eventApprovalRights } from "@/utils/access/event-approval";
import { endOfDayIso, toDayInput } from "@/utils/access/role-term";
import { toAssignment } from "@/utils/access/user-access-draft";

const p = (permissionKey: string, scope: string, clubId?: string): EffectivePermission => ({ permissionKey, scope, clubId, source: "ROLE" });

test("approvers cannot approve or open events of a club they help run", () => {
  const both = eventApprovalRights([p("event.approve", "CLUB", "union"), p("event.create", "DEPARTMENT", "a")], "union");
  assert.equal(both.canApprove, true);
  assert.equal(both.canApproveFor("a"), false);
  assert.equal(both.canOpenDirectly("a"), false);
  assert.equal(both.canApproveFor("b"), true);
  assert.equal(both.canOpenDirectly("union"), true);
});

test("event.update on the Youth Union opens its own events but approves nobody else's", () => {
  const updater = eventApprovalRights([p("event.update", "CLUB", "union")], "union");
  assert.equal(updater.canApprove, false);
  assert.equal(updater.canOpenDirectly("union"), true);
  assert.equal(updater.canOpenDirectly("a"), false);
});

test("global approvers are exempt, and event.approve in a normal club gives nothing", () => {
  assert.equal(eventApprovalRights([p("event.approve", "GLOBAL"), p("event.update", "CLUB", "a")], "union").canApproveFor("a"), true);
  assert.equal(eventApprovalRights([p("event.approve", "CLUB", "a")], "union").canApprove, false);
  assert.equal(eventApprovalRights([p("event.approve", "DEPARTMENT", "union")], "union").canApprove, false, "department heads are not approvers");
});

test("a role term lasts until the end of the chosen day", () => {
  const roles = [{ id: "r", scope: "CLUB" } as Role];
  const input = toAssignment({ roleId: "r", clubId: "c", departmentId: "", lastDay: "2027-06-30" }, roles);
  assert.equal(input?.expiresAt, new Date(2027, 5, 30, 23, 59, 59).toISOString());
  assert.equal(toDayInput(input?.expiresAt), "2027-06-30");
  assert.equal(endOfDayIso(""), undefined);
  assert.equal("expiresAt" in (toAssignment({ roleId: "r", clubId: "c", departmentId: "" }, roles) ?? {}), false);
});
