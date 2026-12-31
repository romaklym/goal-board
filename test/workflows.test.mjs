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

const checkouts = (text) => text.split('\n').filter((line) => /^\s*ref:/.test(line));
const fetchesPullRequest = (text) => checkouts(text).some((line) => /head|merge/.test(line))
  || /refs\/pull|gh pr checkout/.test(text);

test('the board updates when a pull request is labelled, merged or closed', () => {
  const board = workflows.get('board.yml');
  assert.match(board, /\n  pull_request_target:\n    types: \[labeled, unlabeled, closed\]\n/);
  // A pull request's own comments still don't count as comments on a task.
  assert.match(board, /if: \$\{\{ !github\.event\.issue\.pull_request \}\}/);
});

test('a workflow that a pull request starts with a write token never fetches the pull request', () => {
  // GitHub runs these two kinds with the repository's own token, even for a stranger's pull request.
  const trusted = [...workflows].filter(([, text]) => /^  (pull_request_target|workflow_run):/m.test(text));
  assert.deepEqual(trusted.map(([name]) => name), ['board.yml', 'report.yml']);
  for (const [name, text] of trusted) assert.equal(fetchesPullRequest(text), false, name);
  // Whatever starts it, the board runs the main branch's copy of itself.
  assert.deepEqual(checkouts(workflows.get('board.yml')).map((line) => line.trim()),
    ['ref: ${{ github.event.repository.default_branch }}']);
});

test('a workflow that fetches a pull request can write nothing', () => {
  const untrusted = [...workflows].filter(([, text]) => fetchesPullRequest(text));
  assert.deepEqual(untrusted.map(([name]) => name), ['check.yml']);
  for (const [name, text] of untrusted) {
    assert.doesNotMatch(text, /:\s*write\b/, name);
    assert.doesNotMatch(text, /secrets\./, name);
  }
});
