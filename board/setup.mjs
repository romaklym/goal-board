// Sets a repository up as a board: its labels, its first tasks and the GitHub
// settings the board uses.
// Shows what it would do. Add --apply to do it.
// Usage: node board/setup.mjs --repo owner/name [--apply]

import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';

const args = process.argv.slice(2);
const repo = args[args.indexOf('--repo') + 1];
const apply = args.includes('--apply');
if (!args.includes('--repo') || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo ?? '')) {
  console.error('Usage: node board/setup.mjs --repo owner/name [--apply]');
  process.exit(2);
}

const root = new URL('../', import.meta.url);
const labels = JSON.parse(await readFile(new URL('board/labels.json', root), 'utf8'));
const files = (await readdir(new URL('tasks/', root))).filter((name) => name.endsWith('.md')).sort();
const [owner, name] = repo.split('/');
const host = `${owner.toLowerCase()}.github.io`;
const page = name.toLowerCase() === host ? `https://${host}/` : `https://${host}/${name}/`;

// The labels and tasks are the board. If one can't be created, stop.
let pinned = null;
try {
  // Running this twice must not open the same task twice.
  const existing = apply
    ? JSON.parse(gh('issue', 'list', '-R', repo, '--state', 'all', '--limit', '500', '--json', 'number,title'))
    : [];
  for (const { name: label, color, description } of labels) {
    create(`Label "${label}"`, 'label', 'create', label, '-R', repo, '--color', color, '--description', description, '--force');
  }
  for (const file of files) {
    const [first, ...rest] = (await readFile(new URL(`tasks/${file}`, root), 'utf8')).split('\n');
    const title = first.replace(/^# /, '').trim();
    const already = existing.find((issue) => issue.title === title);
    if (already) console.log(`Task "${title}" already exists`);
    // GitHub's tool answers with the new task's address, which ends in its number.
    const made = already ? '' : create(`Task "${title}"`, 'issue', 'create', '-R', repo, '--title', title, '--label', 'task', '--body', rest.join('\n').trim());
    if (file === files[0]) pinned = already?.number ?? (Number(/\/issues\/(\d+)\s*$/.exec(made)?.[1]) || null);
  }
} catch (error) {
  console.error(error.code === 'ENOENT'
    ? 'This needs the GitHub CLI. Get it from https://cli.github.com and sign in with "gh auth login".'
    : String(error.stderr || error.message).trim());
  process.exit(1);
}

// The rest are settings. One that fails says where to do it by hand, and the others still run.
const byHand = [];
setting('The page\'s address, the "goal-board" topic, Discussions and "Use this template"', 'the gear beside About, and Settings, General',
  ['repo', 'edit', repo, '--homepage', page, '--add-topic', 'goal-board', '--enable-discussions', '--template']);
// The first request turns Pages on. The second is for a repository that already has it.
const pagesOn = setting('The page published by GitHub Actions', 'Settings, Pages, Source',
  ['api', '--silent', '-X', 'POST', `repos/${repo}/pages`, '-f', 'build_type=workflow'],
  ['api', '--silent', '-X', 'PUT', `repos/${repo}/pages`, '-f', 'build_type=workflow']);
// Turning Pages on publishes nothing. The Page workflow does, so it runs once now.
const publishing = pagesOn && step('start', 'The Page workflow, which publishes the page', 'Actions, Page, Run workflow',
  ['workflow', 'run', 'pages.yml', '-R', repo]);
setting('Approval before checks run for anyone outside the project', 'Settings, Actions, General',
  ['api', '--silent', '-X', 'PUT', `repos/${repo}/actions/permissions/fork-pr-contributor-approval`, '-f', 'approval_policy=all_external_contributors']);
setting('Read-only access for workflows unless one asks for more', 'Settings, Actions, General, Workflow permissions',
  ['api', '--silent', '-X', 'PUT', `repos/${repo}/actions/permissions/workflow`, '-f', 'default_workflow_permissions=read', '-F', 'can_approve_pull_request_reviews=false']);
setting('Private reports of security problems', 'Settings, Advanced Security',
  ['api', '--silent', '-X', 'PUT', `repos/${repo}/private-vulnerability-reporting`]);
if (!apply || pinned) {
  setting('The first task pinned to the top of Issues', 'the task\'s own page, under Pin issue',
    ['issue', 'pin', String(pinned), '-R', repo]);
}

if (byHand.length) console.log(`\nDo by hand:\n${byHand.map((line) => `- ${line}`).join('\n')}`);
console.log('\nBefore you invite anyone, look at Settings, Actions, General. Approval must be required for all external contributors. The board relies on it.');
if (!apply) console.log(`\nNothing was changed. Add --apply to do this on ${repo}.`);
else if (publishing) console.log(`\nThe page will be at ${page} in a few minutes.`);
else console.log(`\nThe page will be at ${page} once Pages is on and the Page workflow has run.`);

function gh(...command) {
  return execFileSync('gh', command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function create(what, ...command) {
  const output = apply ? gh(...command) : '';
  console.log(`${apply ? 'Created' : 'Would create'}: ${what}`);
  return output;
}

function setting(what, where, ...attempts) {
  return step('set', what, where, ...attempts);
}

/** Tries each way in turn, and says whether one worked. */
function step(verb, what, where, ...attempts) {
  if (!apply) {
    console.log(`Would ${verb}: ${what}`);
    return true;
  }
  for (const command of attempts) {
    try {
      gh(...command);
      console.log(`${verb === 'set' ? 'Set' : 'Started'}: ${what}`);
      return true;
    } catch {
      // Try the next way, if there is one.
    }
  }
  byHand.push(`${what}: ${where}`);
  console.log(`Could not ${verb}: ${what}`);
  return false;
}
