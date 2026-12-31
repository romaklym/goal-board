import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGithub } from '../site/github.js';

const MINUTE = 60_000;
const START = Date.parse('2027-01-02T12:00:00Z');
const KEY = 'goal-board:1:example/board:';

/** A browser store, a clock that tests move by hand, and a GitHub that answers from a queue. */
function world({ kept = {} } = {}) {
  const store = new Map(Object.entries(kept));
  const calls = [];
  const queue = [];
  const clock = { now: START };
  const github = createGithub({
    repo: 'example/board',
    now: () => clock.now,
    storage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    fetch: async (url, options) => {
      calls.push({ url, options });
      const next = queue.shift();
      if (!next) throw new Error('nothing queued');
      if (next instanceof Error) throw next;
      return next;
    },
  });
  return { github, store, calls, clock, answer: (...responses) => queue.push(...responses) };
}

function response(status, body, headers = {}) {
  const all = { 'x-ratelimit-remaining': '50', 'x-ratelimit-reset': String((START + 60 * MINUTE) / 1000), ...headers };
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name) => all[name] ?? null },
    json: async () => {
      if (body instanceof Error) throw body;
      return body;
    },
  };
}

const fails = async (promise, message, extra = {}) => {
  const error = await promise.then(() => null, (thrown) => thrown);
  assert.equal(error?.message, message);
  for (const [name, value] of Object.entries(extra)) assert.equal(error[name], value);
};

test('an answer is asked for once, trimmed, kept, and reused while fresh', async () => {
  const { github, store, calls, clock, answer } = world();
  answer(response(200, [{ number: 1, secret: 'dropped' }]));
  const trim = (raw) => raw.map(({ number }) => ({ number }));

  const first = await github.get('/issues', { trim });
  assert.deepEqual(first, { data: [{ number: 1 }], at: START, stale: false, limited: false });
  assert.equal(calls[0].url, 'https://api.github.com/repos/example/board/issues');
  assert.deepEqual(Object.keys(calls[0].options.headers), ['accept']);
  assert.ok(!store.get(`${KEY}/issues`).includes('dropped'));

  clock.now += MINUTE;
  assert.deepEqual((await github.get('/issues', { trim })).data, [{ number: 1 }]);
  assert.equal(calls.length, 1);

  // Past the freshness asked for, GitHub is asked again.
  clock.now += 2 * MINUTE;
  answer(response(200, [{ number: 2 }]));
  assert.deepEqual((await github.get('/issues', { trim })).data, [{ number: 2 }]);
  assert.equal(calls.length, 2);
  assert.deepEqual(github.peek('/issues'), { data: [{ number: 2 }], at: clock.now });
});

test('when GitHub cannot be reached, the kept answer is shown as stale', async () => {
  const { github, clock, answer } = world();
  answer(response(200, { stars: 3 }));
  await github.get('');
  clock.now += 10 * MINUTE;

  answer(new TypeError('Failed to fetch'));
  assert.deepEqual(await github.get(''), { data: { stars: 3 }, at: START, stale: true, limited: false });
  answer(response(502, null));
  assert.equal((await github.get('')).stale, true);
  answer(response(200, new SyntaxError('bad json')));
  assert.equal((await github.get('')).stale, true);
});

test('with nothing kept, a failure says what went wrong', async () => {
  const { github, answer } = world();
  answer(new TypeError('Failed to fetch'));
  await fails(github.get('/issues'), 'offline', { limited: false });
  answer(response(500, null));
  await fails(github.get('/issues'), 'GitHub returned 500', { limited: false });
  answer(response(200, { ok: true }));
  await fails(github.get('/issues', { trim: () => { throw new Error('shape'); } }), 'unreadable');
});

test('a repository that does not exist is reported, even over kept data', async () => {
  const { github, clock, answer } = world();
  answer(response(200, []));
  await github.get('/issues');
  clock.now += 10 * MINUTE;
  answer(response(404, { message: 'Not Found' }));
  await fails(github.get('/issues'), 'missing', { limited: false });
});

test('the hourly limit pauses asking and falls back to what is kept', async () => {
  const { github, store, calls, clock, answer } = world();
  answer(response(200, [1]));
  await github.get('/issues');
  clock.now += 10 * MINUTE;

  const reset = START + 40 * MINUTE;
  answer(response(403, { message: 'API rate limit exceeded' }, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset / 1000) }));
  assert.deepEqual(await github.get('/issues'), { data: [1], at: START, stale: true, limited: true });
  assert.equal(github.pausedUntil(), reset);
  assert.equal(JSON.parse(store.get(`${KEY}paused`)).until, reset);

  // While paused nothing is asked, and a path with nothing kept fails with the time to wait until.
  assert.equal((await github.get('/issues')).limited, true);
  await fails(github.get('/issues/comments'), 'limit', { limited: true, until: reset });
  assert.equal(calls.length, 2);

  clock.now = reset + 1;
  assert.equal(github.pausedUntil(), 0);
  answer(response(200, [2]));
  assert.deepEqual((await github.get('/issues')).data, [2]);
});

test('other signs of a limit are honoured too', async () => {
  const slow = world();
  slow.answer(response(403, null, { 'x-ratelimit-remaining': '12', 'retry-after': '90' }));
  await fails(slow.github.get('/issues'), 'limit', { limited: true, until: START + 90_000 });

  const busy = world();
  busy.answer(response(429, null, { 'x-ratelimit-remaining': '', 'x-ratelimit-reset': '' }));
  await fails(busy.github.get('/issues'), 'limit', { limited: true, until: START + 15 * MINUTE });

  // A 403 that isn't about the limit is an ordinary failure, with no pause.
  const refused = world();
  refused.answer(response(403, null, { 'x-ratelimit-remaining': '40' }));
  await fails(refused.github.get('/issues'), 'GitHub returned 403', { limited: false });
  assert.equal(refused.github.pausedUntil(), 0);
});

test('asking stops a few requests before the limit, keeping the answer it got', async () => {
  const { github, calls, answer } = world();
  const reset = START + 30 * MINUTE;
  answer(response(200, [1], { 'x-ratelimit-remaining': '3', 'x-ratelimit-reset': String(reset / 1000) }));
  assert.deepEqual((await github.get('/issues')).data, [1]);
  assert.equal(github.pausedUntil(), reset);
  await fails(github.get('/issues/comments'), 'limit', { limited: true });
  assert.equal(calls.length, 1);
});

test('a pause is remembered by the next visit', async () => {
  const until = START + 20 * MINUTE;
  const { github, calls } = world({ kept: { [`${KEY}paused`]: JSON.stringify({ until }) } });
  assert.equal(github.pausedUntil(), until);
  await fails(github.get('/issues'), 'limit', { limited: true, until });
  assert.equal(calls.length, 0);
});

test('kept answers that are broken or dated in the future are ignored', async () => {
  const { github, calls, answer } = world({
    kept: {
      [`${KEY}/issues`]: JSON.stringify({ at: START + 60 * MINUTE, data: ['from the future'] }),
      [`${KEY}/issues/comments`]: '{not json',
      [`${KEY}`]: JSON.stringify({ at: 'yesterday', data: {} }),
      'goal-board:1:someone/else:/issues': JSON.stringify({ at: START, data: ['another board'] }),
    },
  });
  assert.equal(github.peek('/issues'), null);
  assert.equal(github.peek('/issues/comments'), null);
  assert.equal(github.peek(''), null);
  answer(response(200, ['real']));
  assert.deepEqual((await github.get('/issues')).data, ['real']);
  assert.equal(calls.length, 1);
});

test('an answer too large to keep is still returned', async () => {
  const { github, store, answer } = world();
  answer(response(200, { text: 'x'.repeat(500_000) }));
  assert.equal((await github.get('/issues')).data.text.length, 500_000);
  assert.equal(store.has(`${KEY}/issues`), false);
  assert.equal(github.peek('/issues'), null);
});

test('the page still works when the browser blocks storage', async () => {
  const blocked = createGithub({
    repo: 'example/board',
    now: () => START,
    storage: { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } },
    fetch: async () => response(200, [1]),
  });
  assert.deepEqual((await blocked.get('/issues')).data, [1]);
  assert.equal(blocked.peek('/issues'), null);

  const none = createGithub({ repo: 'example/board', now: () => START, fetch: async () => response(200, [2]) });
  assert.deepEqual((await none.get('/issues')).data, [2]);
});
