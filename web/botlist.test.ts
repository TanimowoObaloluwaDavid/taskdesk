import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Task } from './api.ts';
import { archivedBots } from './botlist.ts';

const bot = { name: 'Testbot', face: '🤖', job: 'keep it green', budget: 0, level: 1 as const, dir: '/tmp/b', since: 1 };
const task = (id: string, extra: Partial<Task>) => ({ id, title: id, status: 'archived', updatedAt: 1, ...extra }) as Task;

test('All Bots lists archived Bots that GET /api/bots leaves out, newest first (#1351)', () => {
  const tasks = [
    task('old', { bot, archivedAt: 10 }),
    task('new', { bot, archivedAt: 20 }),
    task('working', { bot, archivedAt: 30 }), // archived with wake-ups: GET /api/bots keeps it, not listed twice
    task('live', { bot, status: 'input' }),
    task('plain', { archivedAt: 40 }), // not a Bot
    task('wa', { bot, channel: 'whatsapp', archivedAt: 50 }),
  ];
  assert.deepEqual(archivedBots(tasks, [{ id: 'working' }, { id: 'live' }]).map((t) => t.id), ['new', 'old']);
});

test('in a team only the person\'s own archived Bots', () => {
  const tasks = [task('a', { bot, archivedAt: 1, owner: 'td-alice' }), task('b', { bot, archivedAt: 2, owner: 'td-bob' })];
  assert.deepEqual(archivedBots(tasks, [], (t) => t.owner === 'td-alice').map((t) => t.id), ['a']);
});
