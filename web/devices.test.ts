import { test } from "node:test";
import assert from "node:assert/strict";
import { channelLabel, deviceId, deviceRows, versionLabel, type SeenDevice } from "./devices.ts";

const at = 1;
const server: SeenDevice = { id: "self", kind: "server", name: "box", version: "0.4.0", commit: "1ea5f97", channel: "edge", at };

test("versionLabel: service with commit, app with build, old phone with only a build", () => {
  assert.equal(versionLabel(server), "0.4.0 · 1ea5f97");
  assert.equal(versionLabel({ kind: "desktop", version: "0.4.0", build: 210 }), "0.4.0 (build 210)");
  assert.equal(versionLabel({ kind: "iphone", build: 2120 }), "build 2120");
  assert.equal(versionLabel({ kind: "android" }), "Unknown");
});

test("channelLabel: one channel, or the channels a phone build can be on", () => {
  assert.equal(channelLabel({ channel: "beta" }), "Beta");
  assert.equal(channelLabel({ channels: ["stable", "beta"] }), "Stable or Beta");
  assert.equal(channelLabel({}), null);
});

test("deviceRows: server first, mismatch against the server's channel", () => {
  const rows = deviceRows([
    server,
    { id: "d1", kind: "desktop", name: "Desktop app on Mac", version: "0.4.0", build: 210, channel: "edge", at },
    { id: "ios", kind: "iphone", name: "iPhone", build: 2000, channels: ["stable"], at },
    { id: "a", kind: "android", name: "Pixel", build: 9, at },
  ]);
  assert.deepEqual(rows.map((r) => [r.title, r.channel, r.mismatch]), [
    ["box", "Edge", false],
    ["Desktop app on Mac", "Edge", false],
    ["iPhone", "Stable", true],
    ["Pixel", null, false],
  ]);
  assert.equal(rows[2].what, "Phone app (iPhone)");
});

test("deviceId: made once, then kept", () => {
  const m = new Map<string, string>();
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  const a = deviceId(store);
  assert.match(a, /^d-[a-z0-9]+$/);
  assert.equal(deviceId(store), a);
});
