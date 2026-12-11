import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WHO } from "./issues.ts";
import { PRIORITY_CHOICES } from "./priority.ts";
import { SIDE_ROWS } from "./sidehide.ts";

// ⌘K keys its rows by command id and runs the first command with an id, so two commands with one id show twice
// (React reuses the row) and one of them never runs (#1098: "Sidebar: hide To-dos" was `side-todos` too).
const src = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
const start = src.indexOf("const commands = useMemo(() => {");
const end = src.indexOf("return c.filter((x) => x.when !== false)", start);
const block = src.slice(start, end);

const literal = [...block.matchAll(/\bid: "([^"]+)"/g)].map((m) => m[1]);
const prefixes = [...new Set([...block.matchAll(/\bid: `([^`$]*)\$\{/g)].map((m) => m[1]))];

test("palette: the commands block is found", () => {
  assert.ok(start > 0 && end > start, "commands block in App.tsx");
  assert.ok(literal.length > 50, "literal ids");
  assert.ok(prefixes.length > 5, "templated ids");
});

test("palette: every fixed command id once", () => {
  const seen = new Set<string>();
  const twice = literal.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
  assert.deepEqual(twice, []);
});

test("palette: a fixed id never shares the prefix of a generated one", () => {
  // Checked by hand against the values the generated ids take; anything new here needs the same check.
  const known: Record<string, string[]> = {
    "work-add": ["doing", "backlog", "jobs", "done"].map((t) => `work-${t}`),
    "todos-display": WHO.map((w) => `todos-${w.id}`),
    "priority-off": PRIORITY_CHOICES.map((c) => `priority-${c.minutes}`),
  };
  for (const id of literal) {
    const clash = prefixes.find((p) => id.startsWith(p));
    if (!clash) continue;
    assert.ok(known[id], `"${id}" starts like the generated \`${clash}…\` ids: give one of them its own prefix`);
    assert.ok(!known[id].includes(id), id);
  }
});

test("palette: the sidebar row commands do not reuse a side pane id", () => {
  for (const row of SIDE_ROWS) assert.ok(!literal.includes(`sidebar-${row}`), row);
  assert.ok(prefixes.includes("sidebar-"));
  assert.ok(literal.includes("side-todos"));
});
