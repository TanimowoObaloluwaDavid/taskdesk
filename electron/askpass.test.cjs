'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

// Async on purpose: the helper asks a socket of this very process.
const run = (bin, args, env) => new Promise((ok) => execFile(bin, args, { env, encoding: 'utf8' }, (e, stdout, stderr) => ok({ status: e ? (e.code ?? 1) : 0, stdout, stderr })));
const { startAskpass, SUDO_NEEDS_PASSWORD } = require('./askpass.cjs');

const unix = process.platform !== 'win32';

// A stand-in for sudo: like the real one without a terminal, it runs $SUDO_ASKPASS and checks what it prints.
function fakeSudo(dir) {
  const bin = path.join(dir, 'sudo');
  fs.writeFileSync(bin, '#!/bin/sh\n[ -n "$SUDO_ASKPASS" ] || { echo "sudo: a terminal is required to read the password" >&2; exit 1; }\npw=$("$SUDO_ASKPASS")\n[ "$pw" = "$WANT" ] && echo "ran as root: $*" || { echo "sudo: 1 incorrect password attempt" >&2; exit 1; }\n', { mode: 0o755 });
  return bin;
}

test('sudo gets the password through the askpass helper, never on a command line or in the command environment', { skip: !unix }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'askpass-test-'));
  const real = fakeSudo(tmp);
  const a = await startAskpass('s3cret pass\'"$x', { sudo: real });
  try {
    const dir = path.dirname(a.helper);
    assert.equal(fs.statSync(dir).mode & 0o777, 0o700, 'only this user opens the folder');
    assert.ok(!fs.readFileSync(a.helper, 'utf8').includes('s3cret'), 'the helper script does not hold the password');
    assert.deepEqual(a.env, {}, 'the command itself gets no SUDO_ASKPASS: only the sudo first on its PATH has it');
    const env = { ...process.env, WANT: 's3cret pass\'"$x' };
    delete env.SUDO_ASKPASS;
    const r = await run('/bin/sh', ['-c', 'echo "env:${SUDO_ASKPASS:-none}"; sudo whoami'], { ...env, PATH: `${a.binDir}:${env.PATH}` });
    assert.match(r.stdout, /env:none/);
    assert.match(r.stdout, /ran as root: -A whoami/);
    assert.equal(a.asks(), 1);
  } finally {
    a.done();
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('after a run that used the password, sudo forgets it (sudo -K), so later commands do not run as root on it', { skip: !unix }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'askpass-test-'));
  const log = path.join(tmp, 'log');
  const real = path.join(tmp, 'realsudo');
  fs.writeFileSync(real, `#!/bin/sh\necho "$*" >> '${log}'\n[ "$1" = "-K" ] && exit 0\n"$SUDO_ASKPASS" >/dev/null\n`, { mode: 0o755 });
  const a = await startAskpass('pw-k', { sudo: real });
  await run(path.join(a.binDir, 'sudo'), ['true'], process.env);
  a.done();
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['-A true', '-K']);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('after the run the helper gives nothing: the folder is gone and the socket closed', { skip: !unix }, async () => {
  const a = await startAskpass('pw-123', { sudo: null });
  const helper = a.helper;
  a.done();
  assert.ok(!fs.existsSync(path.dirname(helper)));
  const r = await run('/bin/sh', ['-c', `"${helper}"`], process.env);
  assert.notEqual(r.status, 0);
  assert.ok(!r.stdout.includes('pw-123'));
  a.done(); // twice is fine
});

test('the helper answers at most a few times in one run (sudo asks again after a wrong one, nothing else gets it)', { skip: !unix }, async () => {
  const a = await startAskpass('again', { max: 2, sudo: null });
  try {
    const ask = async () => (await run(a.helper, [], process.env)).stdout;
    assert.equal(await ask(), 'again\n');
    assert.equal(await ask(), 'again\n');
    assert.equal(await ask(), '');
  } finally {
    a.done();
  }
});

test('a sudo first on the PATH runs the real one with -A (sudo asks the helper only then, without a terminal)', { skip: !unix }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'askpass-test-'));
  const real = path.join(tmp, 'realsudo');
  fs.writeFileSync(real, '#!/bin/sh\necho "args: $*"\n', { mode: 0o755 });
  const a = await startAskpass('pw', { sudo: real });
  try {
    assert.ok(a.binDir);
    const r = await run(path.join(a.binDir, 'sudo'), ['apt', 'install', 'x y'], process.env);
    assert.equal(r.stdout, 'args: -A apt install x y\n');
  } finally {
    a.done();
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('output that holds the password is masked', { skip: !unix }, async () => {
  const a = await startAskpass('hunter22', { sudo: null });
  try {
    assert.equal(a.mask('echo hunter22 done hunter22'), 'echo •••• done ••••');
    assert.equal(a.mask('nothing here'), 'nothing here');
  } finally {
    a.done();
  }
  assert.equal(a.mask('hunter22'), 'hunter22', 'after done nothing is kept to compare with');
});

test('a missing or too long password is refused before anything starts', async () => {
  await assert.rejects(startAskpass(''));
  await assert.rejects(startAskpass('x'.repeat(2000)));
});

test('the sudo messages that ask for a password are recognised', () => {
  assert.match('sudo: a terminal is required to read the password; either use the -S option to read from standard input or configure an askpass helper', SUDO_NEEDS_PASSWORD);
  assert.match('sudo: a password is required', SUDO_NEEDS_PASSWORD);
  assert.match('sudo: no tty present and no askpass program specified', SUDO_NEEDS_PASSWORD);
  assert.doesNotMatch('sudo: 3 incorrect password attempts', SUDO_NEEDS_PASSWORD);
});
