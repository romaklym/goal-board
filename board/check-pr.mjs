// Runs inside the untrusted job, which has no secrets and can't write anything.
// It tests a pull request and saves the outcome for the trusted job to post.

import { appendFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkChangedFiles, checkSummary } from '../lib/submission.mjs';
import { runCheck } from '../verify/run.mjs';
import { createClient } from './github.mjs';
import { loadGoal } from './update.mjs';

const pr = Number(process.env.PR_NUMBER);
const goal = await loadGoal();
const client = createClient();
const pull = await client.call('GET', `/pulls/${pr}`);
const files = await client.changedFiles(pull, process.env.HEAD_SHA);
const allowed = checkChangedFiles(files, goal.submission);
const outcome = allowed.ok
  ? await runCheck(join(process.env.PR_FOLDER, 'work', allowed.folder))
  : { ok: false, score: null, reasons: allowed.reasons };

await writeFile(process.env.RESULT_FILE, JSON.stringify({ pr, ...outcome }));
console.log(JSON.stringify(outcome, null, 2));
// GitHub shows this on the run's own page, so nobody has to read the log.
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${checkSummary(outcome, goal)}\n`);
