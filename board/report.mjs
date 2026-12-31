// Runs in the trusted job. It never runs submitted code, and it treats the
// saved outcome as a claim: everything it can check with GitHub, it checks.

import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { shorten } from '../lib/decimal.mjs';
import { checkChangedFiles, isNumber, reasonList } from '../lib/submission.mjs';
import { createClient, isBoardBot, isTask, leadsOf, setLabels } from './github.mjs';
import { isResult, readMarker, writeMarker } from './marker.mjs';
import { loadGoal, updateTasks } from './update.mjs';

const TITLE = '### Board check';
const STATES = ['result', 'check-failed', 'reproduced', 'disputed', 'confirmed', 'needs-recheck'];

export async function readOutcome(file) {
  if ((await stat(file)).size > 65_536) throw new Error('The saved outcome is too large.');
  const outcome = JSON.parse(await readFile(file, 'utf8'));
  if (!isNumber(outcome?.pr) || typeof outcome.ok !== 'boolean') throw new Error('The saved outcome is malformed.');
  return outcome;
}

export async function report({ client, goal, outcome, headSha, now = Date.now() }) {
  const pull = await client.call('GET', `/pulls/${outcome.pr}`);
  // The saved outcome names a pull request. Believe it only if GitHub agrees
  // that this exact version is the one that was tested.
  if (pull.head.sha !== headSha || pull.state !== 'open') return { skipped: 'The pull request has changed or closed.' };

  // A pull request can edit the workflow that tests it, so its own verdict
  // means nothing unless GitHub says it touched only its work folder.
  const files = await client.changedFiles(pull, headSha);
  const allowed = checkChangedFiles(files, goal.submission);
  let reasons = allowed.ok ? outcome.reasons : allowed.reasons;
  let ok = allowed.ok && outcome.ok;

  if (ok && !isResult(outcome)) {
    ok = false;
    reasons = ['The check did not return a usable result.'];
  }
  if (ok) {
    const issue = await client.call('GET', `/issues/${outcome.task}`).catch((error) => {
      if (error.status === 404) return null;
      throw error;
    });
    if (!issue || !isTask(issue, leadsOf(goal, client.owner))) {
      ok = false;
      reasons = ['"task" does not match an open task on this board.'];
    }
  }

  const labels = pull.labels.map((label) => label.name);
  const mine = await findComment(client, outcome.pr);
  const previous = readMarker(mine?.body);
  // Editing notes keeps a result's standing. Changing the answer itself doesn't.
  const sameAnswer = ok && previous?.content === outcome.content;
  const versions = [...new Set([...(sameAnswer ? previous.versions : []), headSha])].slice(-20);
  const since = sameAnswer ? previous.since : new Date(now).toISOString();
  await saveComment(client, outcome.pr, mine, ok
    ? accepted({ ...outcome, folder: allowed.folder, versions, since }, goal, headSha)
    : refused(reasons));
  await setLabels(client, outcome.pr, labels, {
    add: [ok ? 'result' : 'check-failed'],
    remove: sameAnswer ? ['check-failed'] : STATES.filter((label) => label !== (ok ? 'result' : 'check-failed')),
  });
  if (ok) await updateTasks({ client, goal, task: outcome.task, now });
  return { ok, reasons };
}

function accepted(outcome, goal, sha) {
  return [
    TITLE, '',
    `**Passed.** ${goal.check.score_name}: **${shorten(outcome.score)}**. Starting point: ${goal.check.baseline}.`, '',
    `This is a claim until another person reproduces it. To confirm it, use commit \`${sha.slice(0, 10)}\`.`,
    '', writeMarker({ ...outcome, sha }),
  ].join('\n');
}

function refused(reasons) {
  return [TITLE, '', '**Not accepted yet.** Fix this and push again:', '', ...reasonList(reasons)].join('\n');
}

async function findComment(client, number) {
  const comments = await client.list(`/issues/${number}/comments`);
  return comments.find((comment) => isBoardBot(comment.user) && comment.body.startsWith(TITLE));
}

async function saveComment(client, number, mine, body) {
  if (mine) await client.call('PATCH', `/issues/comments/${mine.id}`, { body });
  else await client.call('POST', `/issues/${number}/comments`, { body });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const outcome = await readOutcome(process.env.RESULT_FILE);
  const done = await report({ client: createClient(), goal: await loadGoal(), outcome, headSha: process.env.HEAD_SHA });
  console.log(done.skipped ?? (done.ok ? 'Recorded a result.' : 'Recorded a failed check.'));
}
