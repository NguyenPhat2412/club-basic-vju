import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  computePollPercentage,
  financeCategoryLabel,
  formatVnd,
} from "@/types/club/finance-poll.types";

const PACKAGE3_FILES = [
  "src/types/club/finance-poll.types.ts",
  "src/api/club/finance-poll.api.ts",
  "src/components/finance/ClubFinanceTab.tsx",
  "src/components/finance/ClubFinanceCreateModal.tsx",
  "src/components/poll/ClubPollsTab.tsx",
  "src/components/poll/ClubPollCreateModal.tsx",
  "src/components/application/ApplicationKanbanBoard.tsx",
];

test("formatVnd formats positive, negative, income, and expense amounts cleanly", () => {
  assert.equal(formatVnd(0), "0 ₫");
  assert.equal(formatVnd(1_500_000), "1.500.000 ₫");
  assert.equal(formatVnd(-250_000), "-250.000 ₫");
  assert.equal(formatVnd(500_000, { type: "INCOME" }), "+500.000 ₫");
  assert.equal(formatVnd(350_000, { type: "EXPENSE" }), "-350.000 ₫");
  assert.equal(financeCategoryLabel("MEMBERSHIP_FEE"), "Quỹ thành viên");
  assert.equal(financeCategoryLabel("CUSTOM_CAT"), "CUSTOM_CAT");
});

test("computePollPercentage computes bounded integer percentages safely", () => {
  assert.equal(computePollPercentage(0, 0), 0);
  assert.equal(computePollPercentage(3, 0), 0);
  assert.equal(computePollPercentage(1, 3), 33);
  assert.equal(computePollPercentage(2, 3), 67);
  assert.equal(computePollPercentage(5, 5), 100);
  assert.equal(computePollPercentage(8, 5), 100);
});

test("Package 3 modules stay under 400 lines and strictly follow 60/30/10 palette", () => {
  const offPaletteRe =
    /\b(?:bg|text|border|from|via|to|ring)-(?:emerald|green|lime|purple|blue|sky|teal|indigo|violet|fuchsia|pink|cyan|orange)(?:-[0-9]{2,3})?(?:\/[0-9]+)?\b/g;
  const hexRe = /#[0-9a-fA-F]{3,8}\b/g;

  for (const rel of PACKAGE3_FILES) {
    const abs = path.join(process.cwd(), rel);
    const content = fs.readFileSync(abs, "utf8");
    const lineCount = content.split("\n").length;
    assert.ok(lineCount < 400, `Expected ${rel} to be < 400 lines, got ${lineCount}`);
    assert.deepEqual(content.match(offPaletteRe) ?? [], [], `Off-palette colors found in ${rel}`);
    assert.deepEqual(content.match(hexRe) ?? [], [], `Hardcoded hex colors found in ${rel}`);
  }
});
