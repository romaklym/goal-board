// Rules every submission must follow, whatever the goal is.

import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseDecimal, shorten } from './decimal.mjs';
import { FOLDER, NAME, isNumber } from './names.mjs';

export { FOLDER, NAME, isNumber };
const FILE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.([a-z0-9]{1,8})$/;

// Several AI tools load Markdown files as instructions, under names that keep
// changing. Only these two plain ones are allowed.
const NOTES = ['NOTES.md', 'README.md'];

/**
 * Looks at the paths a pull request changes, as reported by GitHub.
 * Returns the one work folder it uses, or the reasons it is refused.
 */
export function checkChangedFiles(files, limits) {
  const reasons = [];
  const folders = new Set();
  if (files.length === 0) reasons.push('The pull request changes no files.');
  if (files.length > limits.max_files) reasons.push(`Change at most ${limits.max_files} files.`);

  for (const file of files) {
    if (file.status !== 'added') reasons.push('Only add new files. Use a new folder, even to improve merged work.');
    for (const path of [file.filename, file.previous_filename].filter(Boolean)) {
      const parts = path.split('/');
      if (parts.length !== 3 || parts[0] !== 'work' || !FOLDER.test(parts[1])) {
        reasons.push('Only files directly inside one folder, work/<your-folder>/, may change.');
        continue;
      }
      const match = FILE.exec(parts[2]);
      if (!match || !limits.extensions.includes(match[1])) {
        reasons.push(`File names must be simple and end in: ${limits.extensions.join(', ')}.`);
        continue;
      }
      if (match[1] === 'md' && !NOTES.includes(parts[2])) {
        reasons.push('Name your notes NOTES.md. Other Markdown files are not allowed.');
        continue;
      }
      folders.add(parts[1]);
    }
  }
  // An existing folder already has this file, so it can't be added again.
  if (!files.some((file) => file.filename.endsWith('/submission.json'))) reasons.push('Add a submission.json in your folder.');
  if (folders.size > 1) reasons.push('Use one work folder per pull request.');
  if (folders.has('example')) reasons.push('work/example is the starting point. Use your own folder.');
  const unique = [...new Set(reasons)];
  return { ok: unique.length === 0, folder: unique.length ? null : [...folders][0], reasons: unique };
}

/** Reads submission.json without following links or accepting huge files. */
export async function readSubmission(folder, limits) {
  const path = join(folder, 'submission.json');
  let info;
  try {
    info = await lstat(path);
  } catch {
    return { ok: false, reasons: ['submission.json is missing.'] };
  }
  if (!info.isFile()) return { ok: false, reasons: ['submission.json must be a normal file.'] };
  if (info.size > limits.max_bytes) return { ok: false, reasons: ['submission.json is too large.'] };
  const text = await readFile(path, 'utf8');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reasons: ['submission.json is not valid JSON.'] };
  }
  const reasons = checkDetails(data);
  return reasons.length ? { ok: false, reasons } : { ok: true, data, text, reasons: [] };
}

function checkDetails(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return ['submission.json must contain one object.'];
  }
  const reasons = [];
  if (!isNumber(data.task)) reasons.push('"task" must be the number of the task.');
  if (typeof data.by !== 'string' || !NAME.test(data.by)) {
    reasons.push('"by" must be a short name using letters, digits, - or _.');
  }
  const built = data.builds_on ?? [];
  if (!Array.isArray(built) || built.length > 20 || !built.every(isNumber)) {
    reasons.push('"builds_on" must be a list of up to 20 pull request numbers.');
  }
  return reasons;
}

/** Makes a reason safe to show on GitHub: plain characters only, and short. */
export function plainReason(reason) {
  return String(reason)
    .replace(/[^\w .,:;()"'/<>-]/g, '')
    .replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;'))
    .slice(0, 200);
}

/** The lines that say why a submission was not accepted. */
export function reasonList(reasons) {
  const list = (Array.isArray(reasons) ? reasons : []).slice(0, 5).map((reason) => `- ${plainReason(reason)}`);
  return list.length ? list : ['- The check failed.'];
}

/**
 * What the check says on its own run page, as Markdown.
 * The outcome comes from a stranger's files, so nothing in it is trusted.
 */
export function checkSummary(outcome, goal) {
  const score = typeof outcome?.score === 'string' && parseDecimal(outcome.score) !== null ? shorten(outcome.score) : null;
  if (outcome?.ok !== true || score === null) {
    return ['### Board check', '', '**Not accepted yet.** Fix this and push again:', '', ...reasonList(outcome?.reasons)].join('\n');
  }
  return [
    '### Board check', '',
    `**Passed.** ${goal.check.score_name}: **${score}**. Starting point: ${goal.check.baseline}.`, '',
    'The board records this on the pull request once it has checked this run. It stays a claim until another person reproduces it.',
  ].join('\n');
}
