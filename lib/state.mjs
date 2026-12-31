// Works out where a task stands from its comments and results.
// Pure functions: the same input always gives the same answer.

import { parseBlock, parseCommand } from './blocks.mjs';
import { parseDecimal } from './decimal.mjs';

const HOUR = 3_600_000;
const ACTIVE_HOURS = 24;
const RECENT = 15;
const KNOWN_ROOM = 20;
const NEWCOMER_ROOM = 6;
const PER_NEWCOMER = 2;

/**
 * comments: [{ login, isBot, createdAt, updatedAt, url, body, approved }]
 *           approved means a lead gave it a thumbs-up
 * results:  [{ pr, login, url, headSha, merged, closed, labels, marker }]
 *           marker is what the check recorded. Its versions are the commits
 *           that carried this same answer, and since is when it first appeared.
 */
export function buildState({ goal, leads = [], comments, results: allResults, now }) {
  const standing = trust({ goal, leads, comments, results: allResults });
  const allowed = (entry) => standing.get(entry.login.toLowerCase()) !== 'blocked';
  const results = allResults.filter(allowed);
  const people = comments
    .filter((comment) => !comment.isBot && allowed(comment))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const notes = people
    .map((comment) => ({ ...comment, block: parseBlock(comment.body) }))
    .filter((comment) => comment.block);

  const known = (note) => standing.get(note.login.toLowerCase()) === 'known';
  const label = (note) => ({ ...describe(note), known: known(note) });
  const ranked = rankResults(judgeResults(results, notes.filter(known), goal), goal);

  const names = new Map();
  for (const { login } of [...people, ...results]) if (!names.has(login.toLowerCase())) names.set(login.toLowerCase(), login);

  const plans = fairly(currentPlans(notes, now), known);

  return {
    participants: names.size,
    people: [...names.values()],
    comments: people.length,
    best: ranked.find((result) => result.usable) ?? null,
    results: ranked,
    waiting: ranked.filter((result) => result.state === 'claimed').map((result) => result.pr),
    trying: plans.map(label),
    findings: fairly(ofKind(notes, 'finding'), known).map(label),
    deadEnds: fairly(ofKind(notes, 'dead-end'), known).map(label),
    questions: openQuestions(notes, known).map(label),
    recent: notes.filter((note) => known(note) && (note.block.kind !== 'plan' || plans.includes(note))).slice(-RECENT).map((note) => ({ ...describe(note), kind: note.block.kind, text: note.block.text })),
    newcomers: firstUnread(notes.filter((note) => !known(note))),
    holder: goal.type === 'checklist' ? currentHolder(people, goal, now) : null,
  };
}

/**
 * Whose words may be shown to other people's AIs, and whose checks count.
 * A lead's thumbs-up covers one task. The lists in goal.json cover every task,
 * and blocking comes last so that nothing a person deletes or edits lifts it.
 */
function trust({ goal, leads, comments, results }) {
  const standing = new Map();
  const set = (logins, value) => logins.forEach((login) => standing.set(login.toLowerCase(), value));
  set(results.filter((result) => result.merged || result.labels.includes('confirmed')).map((result) => result.login), 'known');
  set(comments.filter((comment) => comment.approved).map((comment) => comment.login), 'known');
  set(goal.approved ?? [], 'known');
  set(goal.blocked ?? [], 'blocked');
  set(leads, 'known');
  return standing;
}

function firstUnread(notes) {
  const byPerson = new Map();
  for (const note of notes) if (!byPerson.has(note.login.toLowerCase())) byPerson.set(note.login.toLowerCase(), note);
  return [...byPerson.values()].slice(0, 20).map(({ login, url }) => ({ login, url }));
}

function judgeResults(results, notes, goal) {
  const judged = results
    .filter((result) => result.marker && (!result.closed || result.merged || result.labels.includes('withdrawn')))
    .map((result) => ({ ...result, state: judge(result, notes, goal) }));

  // A withdrawn result puts everything built on it in doubt, however far down.
  const inDoubt = new Set(judged.filter((result) => result.state === 'withdrawn').map((result) => result.pr));
  for (let changed = true; changed; ) {
    changed = false;
    for (const result of judged) {
      if (inDoubt.has(result.pr) || !result.marker.builds_on.some((pr) => inDoubt.has(pr))) continue;
      inDoubt.add(result.pr);
      if (result.state !== 'withdrawn') result.state = 'needs-recheck';
      changed = true;
    }
  }
  return judged.map((result) => ({
    pr: result.pr,
    url: result.url,
    login: result.login,
    by: result.marker.by,
    score: result.marker.score,
    builds_on: result.marker.builds_on,
    sha: result.marker.sha,
    folder: result.marker.folder,
    since: result.marker.since,
    state: result.state,
    usable: ['claimed', 'reproduced', 'confirmed', 'merged'].includes(result.state),
  }));
}

function judge(result, notes, goal) {
  if (result.labels.includes('withdrawn')) return 'withdrawn';
  if (result.headSha !== result.marker.sha) return 'changed';
  if (result.merged) return 'merged';

  // Only people the lead has approved can vouch for or dispute a result. Each
  // counts once, using the latest thing they said about this version.
  const verdicts = new Map();
  for (const { login, block } of notes) {
    if (block.kind !== 'confirm' || block.result !== result.pr) continue;
    if (login.toLowerCase() === result.login.toLowerCase()) continue;
    if (!result.marker.versions.some((sha) => sha.startsWith(block.commit))) continue;
    verdicts.set(login.toLowerCase(), block.outcome);
  }
  if (result.labels.includes('confirmed')) return 'confirmed';
  const outcomes = [...verdicts.values()];
  if (outcomes.includes('different')) return 'disputed';
  return outcomes.length >= goal.reproductions_needed ? 'reproduced' : 'claimed';
}

function rankResults(results, goal) {
  const gain = parseDecimal(goal.check.minimum_gain) || 1n;
  const lower = goal.check.better === 'lower';
  const score = (result) => parseDecimal(result.score);
  const lead = (result, over) => (lower ? score(over) - score(result) : score(result) - score(over));

  // The first to reach a score keeps the lead until someone clearly beats it.
  let best = null;
  for (const result of [...results].sort((a, b) => a.since.localeCompare(b.since) || a.pr - b.pr)) {
    if (result.usable && (!best || lead(result, best) >= gain)) best = result;
  }
  return [...results].sort((a, b) => {
    if (a === best || b === best) return a === best ? -1 : 1;
    if (a.usable !== b.usable) return a.usable ? -1 : 1;
    const difference = lead(a, b);
    return difference === 0n ? a.pr - b.pr : difference > 0n ? -1 : 1;
  });
}

function currentPlans(notes, now) {
  const plans = new Map();
  for (const note of notes) {
    const key = `${note.login.toLowerCase()}/${note.block.from.toLowerCase()}`;
    if (note.block.kind === 'plan') plans.set(key, note);
    if (note.block.kind === 'handover') plans.delete(key);
  }
  return [...plans.values()]
    .filter((note) => now - Date.parse(note.createdAt) < ACTIVE_HOURS * HOUR)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const ofKind = (notes, kind) => notes.filter((note) => note.block.kind === kind);

/**
 * Keeps the newest entries, with separate room for approved people and for
 * newcomers, so that nobody can flood a list and push everyone else out.
 */
function fairly(notes, known) {
  const perPerson = new Map();
  const newcomers = notes.filter((note) => !known(note)).reverse().filter((note) => {
    const login = note.login.toLowerCase();
    perPerson.set(login, (perPerson.get(login) ?? 0) + 1);
    return perPerson.get(login) <= PER_NEWCOMER;
  }).slice(0, NEWCOMER_ROOM);
  const kept = new Set([...notes.filter(known).slice(-KNOWN_ROOM), ...newcomers]);
  return notes.filter((note) => kept.has(note));
}

/** A question closes when its asker, or someone known, answers under the same topic. */
function openQuestions(notes, known) {
  const answered = (question) => notes.some((note) => (
    note.block.kind === 'answer' && note.block.topic && note.block.topic === question.block.topic
    && note.createdAt >= question.createdAt && (known(note) || note.login === question.login)
  ));
  return fairly(ofKind(notes, 'question').filter((question) => !answered(question)), known);
}

function describe({ login, url, block }) {
  return { from: block.from, login, url, topic: block.topic ?? null };
}

function currentHolder(people, goal, now) {
  const limit = goal.claim_hours * HOUR;
  let holder = null;
  // An edited comment counts from its edit, so nobody can backdate a claim.
  const writtenAt = (comment) => Date.parse(comment.updatedAt ?? comment.createdAt);
  for (const comment of [...people].sort((a, b) => writtenAt(a) - writtenAt(b))) {
    const at = writtenAt(comment);
    if (holder && at - holder.lastSeen >= limit) holder = null;
    const command = parseCommand(comment.body);
    if (!holder && command === 'claim') holder = { login: comment.login, lastSeen: at };
    else if (holder?.login === comment.login) holder = command === 'release' ? null : { ...holder, lastSeen: at };
  }
  if (!holder || now - holder.lastSeen >= limit) return null;
  return { login: holder.login, until: new Date(holder.lastSeen + limit).toISOString() };
}

/** Labels the board itself manages on each result. */
export function labelsFor(result) {
  return ['reproduced', 'disputed', 'needs-recheck'].filter((label) => label === result.state);
}
