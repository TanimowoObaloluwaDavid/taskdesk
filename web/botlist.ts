// All Bots' Archived section (#1351): GET /api/bots leaves out an archived Bot without wake-ups (it is fired, and the
// sidebar and the phone apps list only Bots at work), so All Bots lists those from the task list instead, to open
// one again or bring it back (Unarchive in its chat).
import type { Task } from './api.ts';

/** The archived Bots that GET /api/bots left out (`live`), newest archived first. `mine` keeps the person's own in a team. */
export function archivedBots(tasks: readonly Task[], live: readonly { id: string }[], mine: (t: Task) => boolean = () => true): Task[] {
  const shown = new Set(live.map((b) => b.id));
  return tasks
    .filter((t) => !!t.bot && t.status === 'archived' && !t.channel && !shown.has(t.id) && mine(t))
    .sort((a, b) => (b.archivedAt ?? b.updatedAt) - (a.archivedAt ?? a.updatedAt));
}
