import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../board/check-pr.mjs', import.meta.url));
const example = fileURLToPath(new URL('../work/example/submission.json', import.meta.url));
const SHA = 'a'.repeat(40);

// Runs the check the way the workflow does, with a stand-in for GitHub on this computer.
async function check(files) {
  const server = createServer((request, response) => {
    const answer = request.url === '/repos/example/board/pulls/5' ? { number: 5, base: { ref: 'main' }, head: { sha: SHA } }
      : request.url === `/repos/example/board/compare/main...${SHA}` ? { files }
        : null;
    response.writeHead(answer ? 200 : 404, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer ?? {}));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const folder = await mkdtemp(join(tmpdir(), 'check-pr-'));
  await mkdir(join(folder, 'work', 'kite'), { recursive: true });
  await cp(example, join(folder, 'work', 'kite', 'submission.json'));
  const env = {
    GITHUB_REPOSITORY: 'example/board',
    GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
    PR_NUMBER: '5',
    HEAD_SHA: SHA,
    PR_FOLDER: folder,
    RESULT_FILE: join(folder, 'outcome.json'),
    GITHUB_STEP_SUMMARY: join(folder, 'summary.md'),
  };
  try {
    const code = await new Promise((resolve) => {
      execFile(process.execPath, [script], { env }, (error) => resolve(error ? error.code : 0));
    });
    return {
      code,
      outcome: JSON.parse(await readFile(env.RESULT_FILE, 'utf8')),
      summary: await readFile(env.GITHUB_STEP_SUMMARY, 'utf8'),
    };
  } finally {
    server.close();
  }
}

test('a passing submission is saved for the report and shown on the run page', async () => {
  const { code, outcome, summary } = await check([{ filename: 'work/kite/submission.json', status: 'added' }]);
  assert.equal(code, 0);
  assert.equal(outcome.pr, 5);
  assert.equal(outcome.ok, true);
  assert.equal(outcome.score, '2.5414213562');
  assert.match(summary, /^### Board check\n\n\*\*Passed\.\*\* Sum of radii: \*\*2\.5414213562\*\*\. Starting point: 2\.5414213562\./);
});

test('a pull request that touches anything else is not run, and the run page says why', async () => {
  const { code, outcome, summary } = await check([
    { filename: 'work/kite/submission.json', status: 'added' },
    { filename: '.github/workflows/check.yml', status: 'modified' },
  ]);
  assert.equal(code, 0);
  assert.equal(outcome.ok, false);
  assert.equal(outcome.score, null);
  assert.match(summary, /\*\*Not accepted yet\.\*\* Fix this and push again:\n\n- Only add new files\./);
  assert.match(summary, /- Only files directly inside one folder, work\/&lt;your-folder&gt;\/, may change\./);
});
