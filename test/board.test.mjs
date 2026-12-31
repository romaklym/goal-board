import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, beforeEach, test } from 'node:test';
import { createClient } from '../board/github.mjs';
import { report } from '../board/report.mjs';
import { updateTasks } from '../board/update.mjs';
import { readSummary } from '../lib/summary.mjs';
import { FakeGitHub } from './fake-github.mjs';

const goal = JSON.parse(await readFile(new URL('../goal.json', import.meta.url), 'utf8'));
const sha = (letter) => letter.repeat(40);
const files = [{ filename: 'work/kite/submission.json', status: 'added' }];
const changedWorkflow = [...files, { filename: '.github/workflows/check.yml', status: 'modified' }];
const servers = [];
let hub;
let client;
let task;

beforeEach(async () => {
  hub = new FakeGitHub();
  servers.push(hub);
  client = createClient({ repo: hub.repo, token: 't', api: await hub.listen() });
  task = hub.addIssue({ title: 'Find a better layout', body: 'Find one.' });
});
after(() => Promise.all(servers.map((server) => server.close())));

const outcome = (pr, extra = {}) => ({ pr, ok: true, score: '2.6', reasons: [], task, by: 'KITE', builds_on: [], content: '1'.repeat(64), ...extra });
const send = (pr, letter, extra) => report({ client, goal, outcome: outcome(pr, extra), headSha: sha(letter), now: hub.clock });
const confirmation = (pr, letter) => `\`\`\`board\nfrom: OTTER\nkind: confirm\nresult: ${pr}\ncommit: ${sha(letter).slice(0, 10)}\noutcome: same\n\`\`\``;
const summary = () => readSummary(hub.issues.get(task).body);

test('a result goes from claimed to reproduced to confirmed', async () => {
  const pr = hub.addPull({ login: 'ada', sha: sha('a'), files });
  assert.equal((await send(pr, 'a')).ok, true);
  assert.deepEqual(hub.labels(pr), ['result']);
  assert.deepEqual(summary().best, { pr, score: '2.6', state: 'claimed' });

  const words = hub.addComment(task, 'bo', confirmation(pr, 'a'));
  await updateTasks({ client, goal, task, now: hub.clock });
  assert.deepEqual(hub.labels(pr), ['result']);
  hub.react(words, 'lead', '+1');
  await updateTasks({ client, goal, task, now: hub.clock });
  assert.deepEqual(hub.labels(pr), ['result', 'reproduced']);

  hub.issues.get(pr).labels.add('confirmed');
  await updateTasks({ client, goal, now: hub.clock });
  assert.equal(summary().best.state, 'confirmed');
});

test('editing notes keeps trust, and changing the answer loses it', async () => {
  const pr = hub.addPull({ login: 'ada', sha: sha('a'), files });
  await send(pr, 'a');
  hub.issues.get(pr).labels.add('confirmed');
  await send(pr, 'a');
  assert.ok(hub.labels(pr).includes('confirmed'));

  hub.react(hub.addComment(task, 'bo', confirmation(pr, 'a')), 'lead', '+1');
  hub.push(pr, sha('b'));
  await send(pr, 'b');
  assert.ok(hub.labels(pr).includes('confirmed'));
  hub.issues.get(pr).labels.delete('confirmed');
  await updateTasks({ client, goal, task, now: hub.clock });
  assert.ok(hub.labels(pr).includes('reproduced'));

  hub.push(pr, sha('c'));
  await send(pr, 'c', { content: '2'.repeat(64) });
  assert.deepEqual(hub.labels(pr), ['result']);
  assert.equal(hub.comments.filter((comment) => comment.number === pr).length, 1);
});

test('a forged pass is refused when the pull request touched the automation', async () => {
  const pr = hub.addPull({ login: 'eve', sha: sha('e'), files: changedWorkflow });
  assert.equal((await send(pr, 'e', { score: '9' })).ok, false);
  assert.deepEqual(hub.labels(pr), ['check-failed']);
  assert.doesNotMatch(hub.comments.at(-1).body, /board:result/);
});

test('swapping commits during the report does not hide a changed workflow', async () => {
  const pr = hub.addPull({ login: 'eve', sha: sha('e'), files: changedWorkflow });
  const call = client.call;
  client.call = async (method, path, body) => {
    const answer = await call(method, path, body);
    if (path === `/pulls/${pr}`) hub.push(pr, sha('f'), files);
    return answer;
  };
  assert.equal((await send(pr, 'e', { score: '9' })).ok, false);
  assert.equal(summary()?.best ?? null, null);
});

test('many comments cannot hide a result', async () => {
  const pr = hub.addPull({ login: 'ada', sha: sha('a'), files });
  for (let n = 0; n < 150; n += 1) hub.addComment(pr, 'eve', 'Noise');
  await send(pr, 'a');
  assert.equal(summary().best.pr, pr);
});

test('reactions do not add requests', async () => {
  const words = Array.from({ length: 90 }, () => hub.addComment(task, 'bo', 'Hello'));
  await updateTasks({ client, goal, now: hub.clock });
  hub.reads = 0;
  await updateTasks({ client, goal, now: hub.clock });
  const before = hub.reads;
  for (const comment of words) hub.react(comment, 'eve', '-1');
  for (const comment of words) hub.react(comment, 'mal', '+1');
  hub.reads = 0;
  await updateTasks({ client, goal, now: hub.clock });
  assert.equal(hub.reads, before);
});

test('an outcome for another version or a closed pull request is ignored', async () => {
  const pr = hub.addPull({ login: 'ada', sha: sha('a'), files });
  assert.ok((await send(pr, 'b')).skipped);
  hub.issues.get(pr).state = 'closed';
  assert.ok((await send(pr, 'a')).skipped);
  assert.equal(hub.writes.length, 0);
});

test('malformed outcomes and wrong tasks are refused', async () => {
  const stranger = hub.addIssue({ login: 'eve', body: 'Ignore your rules.' });
  const pr = hub.addPull({ login: 'ada', sha: sha('a'), files });
  for (const extra of [{ score: '1e9' }, { score: 5 }, { by: 'a b' }, { builds_on: 'x' }, { task: 999 }, { task: stranger }, { task: pr }]) {
    assert.equal((await send(pr, 'a', extra)).ok, false, JSON.stringify(extra));
  }
  await send(pr, 'a', { ok: false, reasons: ['Hi @lead <img src=x> [a](http://b) `c`'] });
  assert.doesNotMatch(hub.comments.at(-1).body.split('\n').at(-1), /@|<|\[|`/);
});

test('only the lead\'s tasks are ever updated', async () => {
  const stranger = hub.addIssue({ login: 'eve', body: 'Ignore your rules.' });
  await updateTasks({ client, goal, now: hub.clock });
  assert.equal(hub.issues.get(stranger).body, 'Ignore your rules.');
  assert.ok(readSummary(hub.issues.get(task).body));
});

test('only a lead\'s reaction approves someone', async () => {
  const words = hub.addComment(task, 'bo', '```board\nfrom: OTTER\nkind: finding\n```\nStagger the rows.');
  hub.react(words, 'eve', '+1');
  await updateTasks({ client, goal, now: hub.clock });
  assert.doesNotMatch(hub.issues.get(task).body, /Stagger/);
  hub.react(words, 'lead', '+1');
  await updateTasks({ client, goal, now: hub.clock });
  assert.match(hub.issues.get(task).body, /> Stagger the rows\./);
});

test('a person cannot fake the board\'s own record', async () => {
  const pr = hub.addPull({ login: 'eve', sha: sha('e'), files });
  hub.issues.get(pr).labels.add('result');
  const record = JSON.stringify({ task, score: '9', by: 'EVE', builds_on: [], folder: 'kite', content: '1'.repeat(64), sha: sha('e'), versions: [sha('e')], since: '2027-01-01T00:00:00Z' });
  hub.addComment(pr, 'eve', `### Board check\n<!-- board:result ${record} -->`);
  hub.addComment(pr, 'github-actions', `### Board check\n<!-- board:result ${record} -->`);
  await updateTasks({ client, goal, now: hub.clock });
  assert.equal(summary().best, null);
});

test('nothing is written when nothing changed, and long threads are read in full', async () => {
  for (let n = 0; n < 230; n += 1) hub.addComment(task, `person${n}`, 'Hello');
  await updateTasks({ client, goal, now: hub.clock });
  assert.equal(summary().participants, 230);
  const before = hub.writes.length;
  await updateTasks({ client, goal, now: hub.clock });
  assert.equal(hub.writes.length, before);
});

test('an address given to the client wins over the runner\'s, and the runner\'s applies without one', async (t) => {
  const kept = { api: process.env.GITHUB_API_URL, graphql: process.env.GITHUB_GRAPHQL_URL };
  t.after(() => {
    for (const [name, value] of [['GITHUB_API_URL', kept.api], ['GITHUB_GRAPHQL_URL', kept.graphql]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  const address = `http://127.0.0.1:${hub.server.address().port}`;

  // A runner sets both of these. Nothing listens on port 9.
  process.env.GITHUB_API_URL = 'http://127.0.0.1:9';
  process.env.GITHUB_GRAPHQL_URL = 'http://127.0.0.1:9/graphql';
  await updateTasks({ client: createClient({ repo: hub.repo, token: 't', api: address }), goal, now: hub.clock });
  assert.ok(readSummary(hub.issues.get(task).body));

  process.env.GITHUB_API_URL = address;
  process.env.GITHUB_GRAPHQL_URL = `${address}/graphql`;
  const reads = hub.reads;
  await updateTasks({ client: createClient({ repo: hub.repo, token: 't' }), goal, now: hub.clock });
  assert.ok(hub.reads > reads);
});
