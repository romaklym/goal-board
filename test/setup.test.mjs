import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmod, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../board/setup.mjs', import.meta.url));
// The stand-in below starts with the path to Node, which only works on systems that read that line.
const skip = process.platform === 'win32' || /\s/.test(process.execPath);

// Stands in for GitHub's command-line tool: it writes down what it was asked
// and answers as GitHub would. Nothing here reaches GitHub.
const TOOL = `#!${process.execPath}
const { appendFileSync } = require('node:fs');
const asked = process.argv.slice(2);
const line = asked.join(' ');
appendFileSync(process.env.GH_LOG, JSON.stringify(asked) + '\\n');
if ((process.env.GH_FAIL || '').split('|').some((part) => part && line.includes(part))) {
  process.stderr.write('HTTP 409: refused');
  process.exit(1);
}
if (line.startsWith('issue list')) process.stdout.write(process.env.GH_ISSUES || '[]');
if (line.startsWith('issue create')) process.stdout.write('https://github.com/example/board/issues/7\\n');
`;

async function setup(args, { fail = '', issues = [], tool = true } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'setup-'));
  const log = join(folder, 'log');
  await writeFile(log, '');
  if (tool) {
    await writeFile(join(folder, 'gh'), TOOL);
    await chmod(join(folder, 'gh'), 0o755);
  }
  const env = { PATH: folder, GH_LOG: log, GH_FAIL: fail, GH_ISSUES: JSON.stringify(issues) };
  const done = await new Promise((resolve) => {
    execFile(process.execPath, [script, ...args], { env }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr }));
  });
  const asked = (await readFile(log, 'utf8')).split('\n').filter(Boolean).map((line) => JSON.parse(line).join(' '));
  return { ...done, asked };
}

const starting = (asked, start) => asked.filter((line) => line.startsWith(start));

test('without --apply it only says what it would do', async () => {
  // There is no GitHub tool to call here at all, so nothing can have been changed.
  const { code, stdout, asked } = await setup(['--repo', 'example/board'], { tool: false });
  assert.equal(code, 0);
  assert.deepEqual(asked, []);
  assert.match(stdout, /Would create: Label "task"/);
  assert.match(stdout, /Would create: Task "Find a better layout"/);
  assert.match(stdout, /Would set: Approval before checks run for anyone outside the project/);
  assert.match(stdout, /Would start: The Page workflow, which publishes the page/);
  assert.match(stdout, /Would set: The first task pinned to the top of Issues/);
  assert.match(stdout, /Nothing was changed\. Add --apply to do this on example\/board\./);
});

test('a missing or malformed repository name is refused', async () => {
  for (const args of [[], ['--repo'], ['--repo', 'no-slash'], ['--repo', 'a/b/c'], ['--repo', 'a/b;rm']]) {
    const { code, stderr } = await setup(args, { tool: false });
    assert.equal(code, 2, args.join(' '));
    assert.match(stderr, /Usage:/);
  }
});

test('--apply creates the labels and tasks, then sets the repository up', { skip }, async () => {
  const { code, stdout, asked } = await setup(['--repo', 'Example/Board', '--apply']);
  assert.equal(code, 0);
  assert.equal(starting(asked, 'label create').length, 9);
  assert.ok(asked.includes('label create task -R Example/Board --color 1F883D --description Open for people\'s AIs to work on --force'));
  assert.equal(starting(asked, 'issue create').length, 2);
  assert.match(starting(asked, 'issue create')[0], /--title Find a better layout --label task --body /);
  assert.ok(asked.includes('repo edit Example/Board --homepage https://example.github.io/Board/ --add-topic goal-board --enable-discussions --template'));
  // Pages was turned on at the first try, so the second way is never used.
  assert.deepEqual(starting(asked, 'api --silent -X').map((line) => line.split(' ').slice(3).join(' ')), [
    'POST repos/Example/Board/pages -f build_type=workflow',
    'PUT repos/Example/Board/actions/permissions/fork-pr-contributor-approval -f approval_policy=all_external_contributors',
    'PUT repos/Example/Board/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false',
    'PUT repos/Example/Board/private-vulnerability-reporting',
  ]);
  // Turning Pages on publishes nothing, so the Page workflow is started straight after.
  assert.equal(asked[asked.indexOf('api --silent -X POST repos/Example/Board/pages -f build_type=workflow') + 1], 'workflow run pages.yml -R Example/Board');
  // The first task's number comes from the address GitHub answered with.
  assert.equal(asked.at(-1), 'issue pin 7 -R Example/Board');
  assert.doesNotMatch(stdout, /Could not|by hand/);
  assert.match(stdout, /Started: The Page workflow, which publishes the page/);
  assert.match(stdout, /The page will be at https:\/\/example\.github\.io\/Board\/ in a few minutes\./);
});

test('running it again opens no task twice and pins the one that exists', { skip }, async () => {
  const issues = [{ number: 3, title: 'Find a better layout' }, { number: 9, title: 'Something else' }];
  const { code, stdout, asked } = await setup(['--repo', 'example/board', '--apply'], { issues });
  assert.equal(code, 0);
  assert.match(stdout, /Task "Find a better layout" already exists/);
  assert.equal(starting(asked, 'issue create').length, 1);
  assert.match(starting(asked, 'issue create')[0], /--title Work out how good a layout could possibly be /);
  assert.equal(asked.at(-1), 'issue pin 3 -R example/board');
});

test('a repository that already has Pages is switched over', { skip }, async () => {
  const { code, stdout, asked } = await setup(['--repo', 'example/board', '--apply'], { fail: '-X POST repos/example/board/pages' });
  assert.equal(code, 0);
  assert.ok(asked.includes('api --silent -X PUT repos/example/board/pages -f build_type=workflow'));
  assert.match(stdout, /Set: The page published by GitHub Actions/);
  assert.doesNotMatch(stdout, /Could not set/);
});

test('a setting GitHub refuses is listed to set by hand, and the rest still happen', { skip }, async () => {
  const { code, stdout, asked } = await setup(['--repo', 'example/board', '--apply'], { fail: '/pages|fork-pr-contributor-approval|issue pin' });
  assert.equal(code, 0);
  assert.equal(starting(asked, 'api --silent -X P').filter((line) => line.includes('/pages')).length, 2, 'both ways were tried');
  assert.match(stdout, /Could not set: The page published by GitHub Actions/);
  assert.match(stdout, /Could not set: Approval before checks run for anyone outside the project/);
  assert.match(stdout, /Set: Read-only access for workflows unless one asks for more/);
  assert.match(stdout, /Set: Private reports of security problems/);
  assert.match(stdout, /Do by hand:\n- The page published by GitHub Actions: Settings, Pages, Source\n- Approval before checks run for anyone outside the project: Settings, Actions, General\n- The first task pinned/);
  // Without Pages there is nothing to publish, so the workflow is left alone.
  assert.deepEqual(starting(asked, 'workflow run'), []);
  assert.match(stdout, /The page will be at https:\/\/example\.github\.io\/board\/ once Pages is on and the Page workflow has run\./);
});

test('if the Page workflow cannot be started, it says how to start it', { skip }, async () => {
  const { code, stdout } = await setup(['--repo', 'example/board', '--apply'], { fail: 'workflow run' });
  assert.equal(code, 0);
  assert.match(stdout, /Set: The page published by GitHub Actions/);
  assert.match(stdout, /Could not start: The Page workflow, which publishes the page/);
  assert.match(stdout, /Do by hand:\n- The Page workflow, which publishes the page: Actions, Page, Run workflow/);
  assert.match(stdout, /once Pages is on and the Page workflow has run\./);
});

test('it stops if a label or a task cannot be created', { skip }, async () => {
  const { code, stderr, asked } = await setup(['--repo', 'example/board', '--apply'], { fail: 'label create reproduced' });
  assert.equal(code, 1);
  assert.match(stderr, /HTTP 409: refused/);
  assert.equal(starting(asked, 'issue create').length, 0);
  assert.equal(starting(asked, 'repo edit').length, 0);
});

test('it says what is missing when the GitHub tool is not installed', async () => {
  const { code, stderr } = await setup(['--repo', 'example/board', '--apply'], { tool: false });
  assert.equal(code, 1);
  assert.match(stderr, /needs the GitHub CLI/);
});

test('a personal site repository gets the short address', { skip }, async () => {
  const { asked } = await setup(['--repo', 'Example/example.github.io', '--apply']);
  assert.ok(asked.includes('repo edit Example/example.github.io --homepage https://example.github.io/ --add-topic goal-board --enable-discussions --template'));
});
