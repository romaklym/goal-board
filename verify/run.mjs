// Usage: node verify/run.mjs work/<your-folder>
// Prints the outcome as JSON. Exits with 0 when the submission is valid.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { readSubmission } from '../lib/submission.mjs';
import { checkSubmission } from './check.mjs';

const goalFile = new URL('../goal.json', import.meta.url);

export async function runCheck(folder) {
  const goal = JSON.parse(await readFile(goalFile, 'utf8'));
  const submission = await readSubmission(folder, goal.submission);
  if (!submission.ok) return { ok: false, score: null, reasons: submission.reasons };
  const { task, by, builds_on = [] } = submission.data;
  const content = createHash('sha256').update(submission.text).digest('hex');
  return { ...checkSubmission(submission.data), task, by, builds_on, content };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = process.argv[2];
  if (!folder) {
    console.error('Usage: node verify/run.mjs work/<your-folder>');
    process.exit(2);
  }
  const outcome = await runCheck(folder);
  console.log(JSON.stringify(outcome, null, 2));
  process.exit(outcome.ok ? 0 : 1);
}
