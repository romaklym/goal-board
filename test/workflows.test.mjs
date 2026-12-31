import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

// The workflows decide what a stranger's pull request can reach, so the rules
// they depend on are tested here. Comments are left out, so that a comment
// can neither satisfy a test nor break one.
const folder = new URL('../.github/workflows/', import.meta.url);
const workflows = new Map();
for (const name of (await readdir(folder)).filter((file) => file.endsWith('.yml')).sort()) {
  const text = await readFile(new URL(name, folder), 'utf8');
  workflows.set(name, text.split('\n').filter((line) => !line.trim().startsWith('#')).join('\n'));
}

const named = (pick) => [...workflows].filter(([, text]) => pick(text)).map(([name]) => name);
const checkouts = (text) => text.split('\n').filter((line) => /^\s*ref:/.test(line));
const fetchesPullRequest = (text) => checkouts(text).some((line) => /head|merge/.test(line))
  || /refs\/pull|gh pr checkout/.test(text);
// GitHub runs a pull request's own copy of these, so a stranger can rewrite them.
const startedByPullRequest = (text) => /^  pull_request:/m.test(text);

test('no workflow needs a trigger that GitHub blocks in a public repository', () => {
  // A public repository refuses to start pull_request_target unless its owner
  // loosens a security setting. A board must work without that.
  assert.deepEqual(named((text) => /pull_request_target/.test(text)), []);
});

test('the board updates when a pull request is labelled, merged or closed', () => {
  const changed = workflows.get('changed.yml');
  assert.match(changed, /^name: Changed$/m);
  assert.match(changed, /\n  pull_request:\n    types: \[labeled, unlabeled, closed\]\n/);

  const board = workflows.get('board.yml');
  assert.match(board, /\n  workflow_run:\n    workflows: \[Changed\]\n    types: \[completed\]\n/);
  assert.match(board, /\n  push:\n    branches: \[main\]\n    paths: \['work\/\*\*'\]\n/);
  // A pull request's own comments still don't count as comments on a task.
  assert.match(board, /if: \$\{\{ !github\.event\.issue\.pull_request \}\}/);
});

test('a workflow that a pull request starts can write nothing', () => {
  const untrusted = named(startedByPullRequest);
  assert.deepEqual(untrusted, ['changed.yml', 'check.yml']);
  for (const name of untrusted) {
    const text = workflows.get(name);
    assert.doesNotMatch(text, /:\s*write\b/, name);
    assert.doesNotMatch(text, /secrets\./, name);
  }
  // Only the check looks at a submission. The other one looks at nothing at all.
  assert.deepEqual(named(fetchesPullRequest), ['check.yml']);
  const changed = workflows.get('changed.yml');
  assert.match(changed, /^permissions: \{\}$/m);
  assert.doesNotMatch(changed, /uses:|\$\{\{/);
});

test('a workflow that can write never fetches a pull request', () => {
  const writers = named((text) => /:\s*write\b/.test(text));
  assert.deepEqual(writers, ['board.yml', 'pages.yml', 'report.yml']);
  for (const name of writers) {
    const text = workflows.get(name);
    assert.equal(startedByPullRequest(text), false, name);
    assert.equal(fetchesPullRequest(text), false, name);
  }
  // Whatever starts it, the board runs the main branch's copy of itself.
  assert.deepEqual(checkouts(workflows.get('board.yml')).map((line) => line.trim()),
    ['ref: ${{ github.event.repository.default_branch }}']);
});
