---
paths:
  - "server/people.ts"
  - "server/identity.ts"
  - "server/authz.ts"
  - "server/runas.ts"
  - "server/tasktmp.ts"
  - "deploy/taskdesk-as"
  - "server/kit.ts"
  - "server/tokenstore.ts"
  - "server/migrate.ts"
---

Multiplayer (a shared server with `people.json`): `server/people.ts` (the people, their Tailscale logins and `td-*` Linux users), `identity.ts` (who sent a request), `authz.ts` (who may do what to a task), `runas.ts` (runs a person's agents as their Linux user through the root wrapper `taskdesk-as`), `kit.ts` (a person's own taskdesk, run as them), `tokenstore.ts` (account tokens and provider keys as service-only files), `migrate.ts` (single-user data to multiplayer at startup).

A task's /tmp (issue #1141): every unit of a task (its turns, its `-ctl` rewind unit, Codex operations, the task's terminals) runs with `--tmp task-<id>` (`tmpKeyForTask`, `tmpKeyOfUnit` in `runas.ts`), and the wrapper binds `/var/lib/taskdesk-tmp/<person>/<key>/{tmp,var-tmp}` as `/tmp` and `/var/tmp` instead of `PrivateTmp=yes`: files an agent leaves in /tmp are there in the next turn. Root owns everything down to the key (0700), only the two leaves are the person's, so nobody can list another person's or reach another task's, and a person cannot put a link where systemd binds from. Units without a task (`td-run-*`, `td-up-*`, …), an older wrapper (`wrapperHasTaskTmp`), or a folder that cannot be made keep a fresh private /tmp; people with general sudo (no sandbox) use the system's /tmp. The folders go with the task: `tmp-purge` when it is deleted (`routes/tasks.ts`), `tmp-sweep` every 6 h (`tasktmp.ts`) for archived and vanished tasks (not used for a day, no running unit). `install-server.sh` adds the path to the service's `ReadWritePaths` (the wrapper runs in its mount namespace). Tests: `runas.test.ts` (task /tmp), `tasktmp.test.ts`.

See also (notes that name the same files; read them before you change shared rules): `incognito`, `taskdesk-network-mesh`, `bots`.
