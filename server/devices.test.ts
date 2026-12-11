import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.TASKDESK_DATA ??= fs.mkdtempSync(path.join(os.tmpdir(), 'td-devices-'));
const { cleanDevice, mergeSeen, noteDevice, seenDevices, resetSeenForTests, FRESH } = await import('./devices.ts');

test('cleanDevice: known kinds only, short strings, trunk reads edge, one possible channel is the channel', () => {
  assert.equal(cleanDevice({ kind: 'toaster', id: 'x' }), null);
  assert.equal(cleanDevice({ kind: 'iphone' }), null);
  assert.deepEqual(cleanDevice({ kind: 'desktop', id: 'd1', name: 'Desktop app on PC', version: '0.4.0', build: '210', channel: 'trunk' }, 5), { id: 'd1', kind: 'desktop', name: 'Desktop app on PC', version: '0.4.0', build: 210, channel: 'edge', at: 5 });
  assert.deepEqual(cleanDevice({ kind: 'iphone', id: 'ios', build: 2000, channels: ['stable', 'stable', 'nope'] }, 5), { id: 'ios', kind: 'iphone', name: 'ios', build: 2000, channel: 'stable', at: 5 });
  assert.deepEqual(cleanDevice({ kind: 'android', id: 'a', build: -1, version: 'x y', channels: ['stable', 'beta'] }, 5), { id: 'a', kind: 'android', name: 'a', channels: ['stable', 'beta'], at: 5 });
  assert.equal(cleanDevice({ kind: 'computer', id: 'm', commit: 'not-a-sha' })?.commit, undefined);
});

test('mergeSeen: replaces the same device, newest first, drops the stale', () => {
  const now = FRESH * 2;
  const old = { id: 'gone', kind: 'iphone' as const, name: 'x', at: 0 };
  const a = { id: 'a', kind: 'desktop' as const, name: 'A', version: '0.3.0', at: now - 10 };
  const a2 = { ...a, version: '0.4.0', at: now };
  assert.deepEqual(mergeSeen([a, old], a2, now), [a2]);
});

test('mergeSeen: a phone with its own id replaces its older build row', () => {
  const old = { id: 'android', kind: 'android' as const, name: 'Android phone', build: 150, at: 1 };
  const other = { id: 'ios', kind: 'iphone' as const, name: 'iPhone', at: 1 };
  const now = { id: 'android-pixel', kind: 'android' as const, name: 'Pixel', build: 160, at: 2 };
  assert.deepEqual(mergeSeen([old, other], now, 3), [now, other]);
});

test('noteDevice / seenDevices: per person', () => {
  resetSeenForTests();
  noteDevice('alice', { kind: 'android', id: 'android', name: 'Pixel', build: 9 }, 100);
  noteDevice('bob', { kind: 'iphone', id: 'ios', build: 1 }, 100);
  assert.deepEqual(seenDevices('alice', 200).map((d) => d.name), ['Pixel']);
  assert.deepEqual(seenDevices(null, 200), []);
});
