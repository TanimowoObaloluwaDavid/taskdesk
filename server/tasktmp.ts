// Shared server: each task's own /tmp (issue #1141). The run-as wrapper binds /var/lib/taskdesk-tmp/<person>/<key> as
// /tmp and /var/tmp of every unit of the task (runas.ts `--tmp`), so files there stay from one turn to the next. They
// go when the task does: at once when it is deleted (routes/tasks.ts), and for archived or vanished tasks with the
// sweep here (the wrapper's tmp-sweep keeps folders used within the last day and ones with a running unit; an archived
// task that comes back starts with an empty /tmp, like after a reboot).
import { isMultiplayer, listPeople, type Person } from './people.ts';
import { listTasks, type Task } from './store.ts';
import { sweepTaskTmp, tmpKeyForTask, wrapperHasTaskTmp } from './runas.ts';

const SWEEP_MS = 6 * 3600_000;

/** Per person, the /tmp keys to keep: their tasks that are not archived. People without a task get an empty list. */
export function tmpKeep(people: Pick<Person, 'id' | 'linuxUser'>[], tasks: Pick<Task, 'id' | 'owner' | 'status'>[]): Map<string, string[]> {
  const keep = new Map<string, string[]>();
  const byId = new Map(people.map((p) => [p.id, p.linuxUser]));
  for (const p of people) keep.set(p.linuxUser, []);
  for (const t of tasks) {
    const user = t.owner ? byId.get(t.owner) : undefined;
    if (!user || t.status === 'archived') continue;
    keep.get(user)!.push(tmpKeyForTask(t.id));
  }
  return keep;
}

export async function sweepTaskTmps(): Promise<void> {
  if (!isMultiplayer() || !wrapperHasTaskTmp()) return;
  for (const [linuxUser, keys] of tmpKeep(listPeople(), listTasks())) {
    await sweepTaskTmp({ linuxUser }, keys).catch((e) => console.error(`[tmp] ${(e as Error).message}`));
  }
}

/** A sweep a few minutes after the start, then every 6 hours. */
export function startTaskTmpSweep(): void {
  if (!isMultiplayer()) return;
  setTimeout(() => void sweepTaskTmps(), 5 * 60_000).unref();
  setInterval(() => void sweepTaskTmps(), SWEEP_MS).unref();
}
