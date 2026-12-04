import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteWorkItem } from '../src/deletion.ts';

const item = (id, patch = {}) => ({ id, title: id, body: `Body of ${id}`, links: [], revisionIds: [], ...patch });

test('deleting selected item removes its history and inbound links without changing other content', () => {
  const workspace = {
    selectedId: 'a',
    items: [item('a', { revisionIds: ['ra'] }), item('b', { links: [{ id: 'a' }, { id: 'c' }], revisionIds: ['rb'] }), item('c')],
    revisions: [{ id: 'ra', itemId: 'a' }, { id: 'rb', itemId: 'b' }],
  };
  const original = structuredClone(workspace);
  const next = deleteWorkItem(workspace, 'a');
  assert.equal(next.selectedId, 'b');
  assert.deepEqual(next.items.map(({ id }) => id), ['b', 'c']);
  assert.deepEqual(next.items[0], { ...workspace.items[1], links: [{ id: 'c' }] });
  assert.deepEqual(next.revisions, [{ id: 'rb', itemId: 'b' }]);
  assert.deepEqual(workspace, original);
});

test('last-item deletion serializes as an empty workspace without an invalid selection', () => {
  const next = deleteWorkItem({ selectedId: 'a', items: [item('a')], revisions: [] }, 'a');
  assert.deepEqual(JSON.parse(JSON.stringify(next)), { items: [], revisions: [] });
});

test('unrelated selection survives, and unknown target is a no-op', () => {
  const workspace = { selectedId: 'b', items: [item('a'), item('b')], revisions: [] };
  assert.equal(deleteWorkItem(workspace, 'a').selectedId, 'b');
  assert.equal(deleteWorkItem(workspace, 'unknown'), workspace);
});
