// tasktmp.ts: which task /tmp folders the sweep keeps for each person (issue #1141).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpKeep } from './tasktmp.ts';

test('tmpKeep: per person their tasks that are not archived; other people\'s, archived and ownerless tasks are not kept', () => {
  const people = [{ id: 'alice', linuxUser: 'td-alice' }, { id: 'bob', linuxUser: 'td-bob' }, { id: 'carol', linuxUser: 'td-carol' }];
  const tasks = [
    { id: 'aaaa0001', owner: 'alice', status: 'working' },
    { id: 'aaaa0002', owner: 'alice', status: 'archived' },
    { id: 'aaaa0003', owner: 'alice', status: 'input' },
    { id: 'bbbb0001', owner: 'bob', status: 'done' },
    { id: 'cccc0001', owner: undefined, status: 'working' },
    { id: 'dddd0001', owner: 'gone', status: 'working' },
  ] as Parameters<typeof tmpKeep>[1];
  const keep = tmpKeep(people, tasks);
  assert.deepEqual(keep.get('td-alice'), ['task-aaaa0001', 'task-aaaa0003']);
  assert.deepEqual(keep.get('td-bob'), ['task-bbbb0001']);
  assert.deepEqual(keep.get('td-carol'), [], 'a person without tasks is still swept');
  assert.equal(keep.size, 3);
});
