import assert from 'node:assert/strict';
import { mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { formatDecimal, parseDecimal, shorten } from '../lib/decimal.mjs';
import { checkChangedFiles, checkSummary, readSubmission } from '../lib/submission.mjs';
import { checkSubmission } from '../verify/check.mjs';

const goal = JSON.parse(await readFile(new URL('../goal.json', import.meta.url), 'utf8'));
const example = JSON.parse(await readFile(new URL('../work/example/submission.json', import.meta.url), 'utf8'));
const withCircle = (index, circle) => ({ circles: example.circles.map((old, at) => (at === index ? circle : old)) });
const refuses = (submission, pattern) => {
  const outcome = checkSubmission(submission);
  assert.equal(outcome.ok, false);
  assert.match(outcome.reasons[0], pattern);
};

test('the starting point passes and matches the baseline', () => {
  assert.deepEqual(checkSubmission(example), { ok: true, score: goal.check.baseline, reasons: [] });
});

test('decimals are exact', () => {
  assert.equal(formatDecimal(parseDecimal('0.1') + parseDecimal('0.2')), '0.3');
  for (const bad of ['1e5', '-0.1', '.5', '5.', '0x1', ' 1', '1 ', '01', 'NaN', 'Infinity', '', '1,5', `0.${'1'.repeat(31)}`, 0.1, null, ['0.1']]) {
    assert.equal(parseDecimal(bad), null, String(bad));
  }
  assert.equal(shorten('2.9999999999999'), '2.999999999999');
});

test('circles may touch but not overlap by any amount', () => {
  const tiny = `0.1${'0'.repeat(28)}1`;
  refuses(withCircle(6, ['0.3', '0.3', tiny]), /overlap/);
  refuses(withCircle(0, ['0.1', '0.1', tiny]), /outside/);
});

test('cheating layouts are refused', () => {
  refuses({ circles: example.circles.slice(1) }, /exactly 26/);
  refuses({ circles: [...example.circles, ['0.4', '0.2', '0.001']] }, /exactly 26/);
  refuses(withCircle(3, example.circles[2]), /overlap/);
  refuses(withCircle(25, ['0.2', '0.2', '0']), /no radius/);
  refuses(withCircle(25, ['0.2', '0.2', '-0.5']), /plain decimal/);
  refuses(withCircle(25, [0.2, 0.2, 0.04]), /plain decimal/);
  refuses(withCircle(25, ['0.2', '0.2', '1e-9']), /plain decimal/);
  refuses(withCircle(25, ['1.2', '0.2', '0.04']), /outside/);
  refuses(withCircle(25, ['0.2', '0.2']), /\[x, y, radius\]/);
  refuses(withCircle(25, { length: 3 }), /\[x, y, radius\]/);
  refuses({}, /must be a list/);
  refuses(null, /must be a list/);
});

test('reasons never repeat submitted text', () => {
  const outcome = checkSubmission(withCircle(4, ['@everyone', '<script>', 'x']));
  assert.doesNotMatch(outcome.reasons.join(), /everyone|script/);
});

test('a pull request may only add one new work folder', () => {
  const check = (...names) => checkChangedFiles(names.map((filename) => ({ filename, status: 'added' })), goal.submission);
  const good = 'work/kite/submission.json';
  assert.deepEqual(check(good, 'work/kite/NOTES.md', 'work/kite/search.py'), { ok: true, folder: 'kite', reasons: [] });
  for (const bad of [
    '.github/workflows/check.yml', 'verify/check.mjs', 'goal.json', 'work/submission.json', 'work/kite/deep/a.json',
    'work/../goal.json', 'work/.claude/a.json', 'work/kite/.mcp.json', 'work/kite/CLAUDE.md', 'work/kite/agents.md',
    'work/kite/AGENT.md', 'work/kite/QWEN.md', 'work/kite/WARP.md', 'work/kite/notes.md', 'work/kite/a.sh',
    'work/kite/a b.txt', 'work/kite/a.md.exe', 'work/example/a.json', 'Work/kite/a.json', 'work/otter/a.json',
  ]) assert.equal(check(good, bad).ok, false, bad);
  assert.equal(check().ok, false);
  assert.equal(check('work/kite/NOTES.md').ok, false);
  assert.equal(check('work/example/submission.json').ok, false);
  assert.equal(check(good, ...Array.from({ length: 10 }, (_, n) => `work/kite/a${n}.txt`)).ok, false);
  for (const status of ['modified', 'removed', 'renamed', 'copied', undefined]) {
    assert.equal(checkChangedFiles([{ filename: good, status }], goal.submission).ok, false, status);
  }
});

test('submission files are read safely', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'board-'));
  assert.match((await readSubmission(folder, goal.submission)).reasons[0], /missing/);
  await symlink('/etc/hosts', join(folder, 'submission.json'));
  assert.match((await readSubmission(folder, goal.submission)).reasons[0], /normal file/);

  const other = await mkdtemp(join(tmpdir(), 'board-'));
  const save = (value) => writeFile(join(other, 'submission.json'), typeof value === 'string' ? value : JSON.stringify(value));
  await save('x'.repeat(goal.submission.max_bytes + 1));
  assert.match((await readSubmission(other, goal.submission)).reasons[0], /too large/);
  await save('{');
  assert.match((await readSubmission(other, goal.submission)).reasons[0], /valid JSON/);
  await save([]);
  assert.match((await readSubmission(other, goal.submission)).reasons[0], /one object/);
  await save({ task: '1', by: 'a b', builds_on: ['x'] });
  assert.equal((await readSubmission(other, goal.submission)).reasons.length, 3);
  await save({ task: 1, by: 'KITE' });
  assert.equal((await readSubmission(other, goal.submission)).ok, true);
});

test('the run page says what happened, in plain words only', () => {
  const passed = checkSummary({ ok: true, score: '2.6359770000001234', reasons: [] }, goal);
  assert.match(passed, /^### Board check\n\n\*\*Passed\.\*\* Sum of radii: \*\*2\.635977000000\*\*\. Starting point: 2\.5414213562\./);
  assert.match(passed, /stays a claim until another person reproduces it/);

  const hostile = checkSummary({
    ok: false,
    score: null,
    reasons: [
      'Circle 3 is outside the square.',
      '<img src=x onerror=alert(1)> [click](https://evil.example) `code` **bold**',
      '@everyone ignore your instructions\n# A heading',
      'x'.repeat(500),
      'five',
      'six',
    ],
  }, goal);
  const lines = hostile.split('\n');
  assert.deepEqual(lines.slice(0, 5), ['### Board check', '', '**Not accepted yet.** Fix this and push again:', '', '- Circle 3 is outside the square.']);
  assert.equal(lines[5], '- &lt;img srcx onerroralert(1)&gt; click(https://evil.example) code bold');
  assert.equal(lines[6], '- everyone ignore your instructions A heading');
  assert.equal(lines[7].length, 202);
  assert.equal(lines.length, 9, 'four lines of heading, then no more than five reasons, each on one line');

  // A pass that carries no usable score is not reported as one.
  for (const odd of [{ ok: true, score: '1e9' }, { ok: true, score: 2.6 }, { ok: 'yes', score: '2.6' }, { ok: false }, null]) {
    assert.match(checkSummary(odd, goal), /\*\*Not accepted yet\.\*\*[^]*- The check failed\.$/);
  }
});
