'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { startSudo, SUDO_NEEDS_PASSWORD } = require('./sudopass.cjs');

const unix = process.platform !== 'win32';

// A stand-in for sudo that behaves like the real one without a terminal: `-S -v` reads the password from its input and
// remembers the sign-in for its parent process only; a later `sudo …` runs only with the same parent; `-K` forgets.
function fakeSudo(dir, want) {
  const bin = path.join(dir, 'sudo');
  fs.writeFileSync(
    bin,
    `#!/bin/sh
st='${dir}'
echo "$*" >> "$st/calls"
case "$1" in
  -K) rm -f "$st"/ok-*; exit 0 ;;
  -S) IFS= read -r pw; [ "$pw" = '${want}' ] && { : > "$st/ok-$PPID"; exit 0; }; echo "Sorry, try again." >&2; echo "sudo: 1 incorrect password attempt" >&2; exit 1 ;;
esac
[ -f "$st/ok-$PPID" ] || { echo "sudo: a terminal is required to read the password" >&2; exit 1; }
echo "ran as root: $*"
`,
    { mode: 0o755 },
  );
  return bin;
}

// The way the computer's agent runs it (server/macagent.ts, computeragent.cjs): the login shell, the password once on
// its input.
const runWith = (su, command, env = process.env) =>
  new Promise((ok) => {
    const p = spawn('/bin/sh', ['-c', su.script(command)], { env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.stdin.on('error', () => {});
    p.stdin.end(su.stdin);
    p.on('close', (code) => ok({ code, out: su.mask(out) }));
  });

test('sudo in the command runs with the password, which the command itself can not read (input, environment, arguments)', { skip: !unix }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudopass-test-'));
  const PW = 's3cret pass\'"$x';
  const su = startSudo(PW, { sudo: fakeSudo(dir, 's3cret pass\'"$x'.replace(/'/g, `'\\''`)) });
  try {
    assert.ok(!su.script('id').includes('s3cret'), 'not on the command line');
    const cmd = [
      'echo "askpass:${SUDO_ASKPASS:-none}"',
      'echo "input:$(cat)"',
      'echo "parent input:$(cat /proc/$$/fd/0 2>/dev/null)"',
      `${path.join(dir, 'sudo')} id -u`,
      'echo "env:$(env | grep -c s3cret)"',
    ].join('\n');
    const r = await runWith(su, cmd);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /askpass:none/);
    assert.match(r.out, /^input:$/m, 'its input is empty: sudo read the password before it started');
    assert.match(r.out, /^parent input:$/m, 'the shell input is read empty too');
    assert.match(r.out, /ran as root: id -u/);
    assert.match(r.out, /env:0/);
    assert.ok(!r.out.includes('s3cret'));
  } finally {
    su.done();
  }
  assert.ok(su.stdin.every((b) => b === 0), 'the bytes are gone after done()');
  assert.deepEqual(fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n'), ["-S -p  -v", 'id -u', '-K'], 'done() ends the remembered sign-in');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the command’s last program is not handed the shell’s process: a single sudo command still has the remembered sign-in', { skip: !unix }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudopass-test-'));
  const su = startSudo('pw-one', { sudo: fakeSudo(dir, 'pw-one') });
  try {
    const r = await runWith(su, `${path.join(dir, 'sudo')} launchctl kickstart x`);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ran as root: launchctl kickstart x/);
  } finally {
    su.done();
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a wrong password runs nothing and ends with sudo’s message and its exit code', { skip: !unix }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudopass-test-'));
  const su = startSudo('wrong', { sudo: fakeSudo(dir, 'right') });
  try {
    const r = await runWith(su, 'echo should-not-run');
    assert.equal(r.code, 1);
    assert.match(r.out, /incorrect password attempt/);
    assert.doesNotMatch(r.out, /should-not-run/);
  } finally {
    su.done();
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the command’s exit code is kept', { skip: !unix }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudopass-test-'));
  const su = startSudo('pw', { sudo: fakeSudo(dir, 'pw') });
  try {
    assert.equal((await runWith(su, 'false')).code, 1);
    assert.equal((await runWith(su, 'exit 7')).code, 7);
  } finally {
    su.done();
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('output that holds the password is masked', { skip: !unix }, () => {
  const su = startSudo('hunter22', { sudo: '/nonexistent/sudo' });
  assert.equal(su.mask('echo hunter22 done hunter22'), 'echo •••• done ••••');
  assert.equal(su.mask('nothing here'), 'nothing here');
  su.done();
  assert.equal(su.mask('hunter22'), 'hunter22', 'after done nothing is kept to compare with');
});

test('a missing, too long or multi-line password is refused before anything starts', () => {
  assert.throws(() => startSudo(''));
  assert.throws(() => startSudo('x'.repeat(2000)));
  assert.throws(() => startSudo('a\nb', { sudo: '/x' }));
});

test('the sudo messages that ask for a password are recognised', () => {
  assert.match('sudo: a terminal is required to read the password; either use the -S option to read from standard input or configure an askpass helper', SUDO_NEEDS_PASSWORD);
  assert.match('sudo: a password is required', SUDO_NEEDS_PASSWORD);
  assert.match('sudo: no tty present and no askpass program specified', SUDO_NEEDS_PASSWORD);
  assert.doesNotMatch('sudo: 3 incorrect password attempts', SUDO_NEEDS_PASSWORD);
});
