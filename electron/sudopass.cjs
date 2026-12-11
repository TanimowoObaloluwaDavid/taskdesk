'use strict';
// A sudo password for one command a card runs on the person's computer (server/macagent.ts on a Mac,
// computeragent.cjs on Linux). The person types it on the card; it comes here in that one job message and nowhere
// else. It goes to sudo once, on a pipe, before the command starts: the command's shell first runs `sudo -S -v`
// (sudo checks the password it reads from that pipe and remembers the sign-in), reads the pipe empty, then runs the
// command in a group with its input from /dev/null and one more statement after it (so the shell does not hand its own
// process to the command's last program). Without a terminal sudo ties the remembered sign-in to its parent process,
// that shell, so the command's own `sudo` calls run without asking. So the command never gets the password: not on
// its input (sudo read it, the rest of the pipe is drained before the command starts), not in its environment (no
// SUDO_ASKPASS), not on a command line, in a file or in a log. `done()` zeroes the
// bytes and ends the remembered sign-in (`sudo -K`), so no later command runs as root on it. The output that goes back
// is masked (`mask`), should a program print it. A sudo in a deeper process (a script the command starts, `$( )`)
// has another parent: it gets no password and says so (the card asks again), unless sudo remembers per user.
// The shell is the person's login shell (zsh, bash or sh): the script below is plain POSIX.
// Tests: electron/sudopass.test.cjs.

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

/** sudo wanted a password and had no way to read one (no terminal, no askpass helper, or none given). */
const SUDO_NEEDS_PASSWORD = /sudo: (a terminal is required|a password is required|no tty present|no askpass program)/i;

/** The longest password taken. */
const MAX_LEN = 1024;

const shq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/**
 * Prepare one run with the password. `opts.sudo`: the real sudo (found on the PATH when not given). Returns `script`
 * (the command for the shell: sudo takes the password first), `stdin` (what goes on the shell's input, once), `mask`
 * for its output and `done` (always call it, also after an error).
 */
function startSudo(password, opts = {}) {
  if (typeof password !== 'string' || !password || password.length > MAX_LEN || /[\r\n\0]/.test(password)) throw new Error('No usable password.');
  if (process.platform === 'win32') throw new Error('sudo with a password is for Mac and Linux computers.');
  const realSudo = opts.sudo ?? findSudo(opts.path ?? process.env.PATH ?? '');
  if (!realSudo) throw new Error('sudo was not found on this computer.');
  let stdin = Buffer.from(`${password}\n`, 'utf8');
  let plain = password;
  let closed = false;
  return {
    script: (command) => script(realSudo, command),
    get stdin() {
      return stdin;
    },
    /** The output with the password replaced, should a program print it. */
    mask: (text) => (plain && plain.length >= 3 && text.includes(plain) ? text.split(plain).join('••••') : text),
    done: () => {
      if (closed) return;
      closed = true;
      stdin.fill(0);
      stdin = Buffer.alloc(0);
      plain = '';
      // sudo remembers the sign-in for a few minutes (for the whole user with timestamp_type=global): end it, so a
      // later command without a card does not run as root on it. -K needs no password.
      try {
        execFileSync(realSudo, ['-K'], { stdio: 'ignore', timeout: 3_000 });
      } catch {}
    },
  };
}

/** The command for the shell: sudo reads the password from the shell's input, the rest of it is read empty, then the
 *  command runs with no input; its exit code is the shell's. */
function script(realSudo, command) {
  return [
    `${shq(realSudo)} -S -p '' -v; __td_sudo=$?; cat >/dev/null; [ "$__td_sudo" = 0 ] || exit "$__td_sudo"`,
    '{',
    command,
    '} </dev/null',
    '__td_sudo=$?; exit "$__td_sudo"',
  ].join('\n');
}

/** The real sudo on the PATH (also /usr/bin/sudo, where macOS and Linux keep it). */
function findSudo(pathVar) {
  for (const d of [...String(pathVar).split(':').filter(Boolean), '/usr/bin', '/bin']) {
    const f = path.join(d, 'sudo');
    try {
      fs.accessSync(f, fs.constants.X_OK);
      return f;
    } catch {}
  }
  return null;
}

module.exports = { startSudo, SUDO_NEEDS_PASSWORD, MAX_LEN };
