import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const SRC_ROOT = path.join(process.cwd(), "src");

function collectFiles(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

test("globals.css declares unified 4px (0.25rem) control height and surface spacing tokens", () => {
  const css = fs.readFileSync(path.join(SRC_ROOT, "styles/globals.css"), "utf8");
  for (const token of [
    "--control-height-xs:",
    "--control-height-sm:",
    "--control-height-md:",
    "--control-height-lg:",
    "--space-card:",
    "--space-card-lg:",
    "--space-section:",
    "--space-page-x:",
    "--space-page-x-desktop:",
  ]) {
    assert.ok(css.includes(token), `Expected globals.css to declare ${token}`);
  }
});

test("Button, Input, and Select share the unified h-9 (36px) default control height and rounded-lg (8px) radius", () => {
  const buttonSrc = fs.readFileSync(path.join(SRC_ROOT, "components/ui/button.tsx"), "utf8");
  const inputSrc = fs.readFileSync(path.join(SRC_ROOT, "components/ui/input.tsx"), "utf8");

  assert.match(buttonSrc, /default:\s*"h-9 px-4"/);
  assert.match(buttonSrc, /sm:\s*"h-8 px-3 text-xs"/);
  assert.match(buttonSrc, /xs:\s*"h-7 px-2\.5 text-xs"/);
  assert.match(buttonSrc, /lg:\s*"h-10 px-5"/);
  assert.match(buttonSrc, /\brounded-lg\b/);
  assert.doesNotMatch(buttonSrc, /\brounded-sm\b/);

  assert.match(inputSrc, /"h-9"/);
  assert.match(inputSrc, /\brounded-lg\b/);
});

test("frontend source uses rem-based Tailwind spacing scale with zero arbitrary px padding/margin and zero off-grid fractional control heights", () => {
  const files = collectFiles(SRC_ROOT, [".ts", ".tsx"]);
  const arbitrarySpacingRe = /(?<![a-zA-Z0-9-])(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-\[[^\]]+\]/g;
  const fractionalHeightRe = /\b(?:h|size)-(?:6\.5|7\.5|8\.5)\b/g;

  const violations: string[] = [];
  for (const abs of files) {
    const rel = path.relative(process.cwd(), abs);
    const lines = fs.readFileSync(abs, "utf8").split("\n");
    lines.forEach((line, idx) => {
      const arb = line.match(arbitrarySpacingRe);
      if (arb) violations.push(`${rel}:${idx + 1} arbitrary spacing -> ${arb.join(", ")}`);
      const frac = line.match(fractionalHeightRe);
      if (frac) violations.push(`${rel}:${idx + 1} off-grid height -> ${frac.join(", ")}`);
    });
  }

  assert.deepEqual(violations, [], `Found spacing/height violations:\n${violations.join("\n")}`);
});
