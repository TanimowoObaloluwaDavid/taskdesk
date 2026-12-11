// A picker popover (.pick) sits over a .pick-scrim that closes it on a mouse press outside. A rule that gives a .pick
// a z-index at or below the scrim's puts the scrim on top: every click on a row or Done then lands on the scrim and
// closes the picker without taking the choice, only the keyboard still works (#1172, the Repeat picker on New task).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const dir = path.dirname(new URL(import.meta.url).pathname);
const files = [path.join(dir, 'styles.css'), ...fs.readdirSync(path.join(dir, 'css')).filter((f) => f.endsWith('.css')).map((f) => path.join(dir, 'css', f))];

/** Innermost `selector { body }` rules of every web stylesheet, comments out. */
function rules(): { file: string; selector: string; body: string }[] {
  const out: { file: string; selector: string; body: string }[] = [];
  for (const file of files) {
    const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push({ file: path.basename(file), selector: m[1].trim(), body: m[2] });
  }
  return out;
}

const zOf = (body: string) => body.match(/(?:^|;)\s*z-index\s*:\s*(-?\d+)\s*(?:;|$)/)?.[1];

test('no rule puts a picker popover (.pick) at or below its scrim', () => {
  const all = rules();
  const scrim = all.filter((r) => r.selector.split(',').some((s) => s.trim() === '.pick-scrim')).map((r) => zOf(r.body)).find(Boolean);
  assert.ok(scrim, '.pick-scrim has a z-index');
  // The popover itself: a selector whose last part has the class .pick (not .pick-row and the like inside it).
  const targetsPick = (sel: string) => sel.split(',').some((s) => /\.pick(?![\w-])/.test(s.trim().split(/[\s>+~]+/).pop() ?? ''));
  const low = all.filter((r) => targetsPick(r.selector) && zOf(r.body) !== undefined && Number(zOf(r.body)) <= Number(scrim));
  assert.deepEqual(low.map((r) => `${r.file}: ${r.selector} (z-index ${zOf(r.body)})`), []);
});
