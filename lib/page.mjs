// Works out what the page shows from what GitHub returns. Pure functions, so
// they run in tests without a browser. Strangers' own words never get through:
// only numbers, names and topics that pass strict checks.

import { parseBlock } from './blocks.mjs';
import { formatDecimal, parseDecimal, shorten } from './decimal.mjs';
import { FOLDER, LOGIN, NAME, SHA, TIME, isNumber, isTopic } from './names.mjs';
import { readSummary } from './summary.mjs';

/** How each state of a result is named and coloured on the page. */
export const STATES = {
  claimed: { name: 'Needs a second check', tone: 'attention', icon: 'clock', pull: 'open' },
  reproduced: { name: 'Reproduced', tone: 'success', icon: 'check-circle-fill', pull: 'open' },
  confirmed: { name: 'Confirmed by the lead', tone: 'success', icon: 'verified', pull: 'open' },
  merged: { name: 'Merged', tone: 'done', icon: 'git-merge', pull: 'merged' },
  disputed: { name: 'Disputed', tone: 'danger', icon: 'alert', pull: 'open' },
  changed: { name: 'Changed since its check', tone: 'muted', icon: 'sync', pull: 'open' },
  'needs-recheck': { name: 'Needs a new check', tone: 'attention', icon: 'sync', pull: 'open' },
  withdrawn: { name: 'Withdrawn', tone: 'muted', icon: 'x-circle-fill', pull: 'closed' },
};
const USABLE = ['claimed', 'reproduced', 'confirmed', 'merged'];

const COMMENT_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|pull)\/\d+#issuecomment-\d+$/;
const AVATAR_URL = /^https:\/\/avatars\.githubusercontent\.com\/u\/\d+\?v=\d+$/;
const COLOUR = /^[0-9a-fA-F]{6}$/;

const fits = (value, pattern) => typeof value === 'string' && pattern.test(value);
const list = (value, limit) => (Array.isArray(value) ? value.slice(0, limit) : []);
const count = (value) => (Number.isInteger(value) && value >= 0 && value < 1e9 ? value : 0);
const lower = (login) => login.toLowerCase();

/** The data the board hides in a task, with every field checked again. */
export function taskData(body) {
  const raw = readSummary(body) ?? {};
  const results = list(raw.results, 15)
    .filter((entry) => entry && isNumber(entry.pr) && parseDecimal(entry.score) !== null && fits(entry.by, NAME)
      && fits(entry.login, LOGIN) && Object.hasOwn(STATES, entry.state) && fits(entry.since, TIME)
      && fits(entry.folder, FOLDER) && fits(entry.sha, SHA))
    .map(({ pr, score, by, login, state, since, folder, sha, builds_on }) => ({
      pr, score, by, login, state, since, folder, sha,
      builds_on: list(builds_on, 20).filter(isNumber),
      usable: USABLE.includes(state),
    }));
  return {
    participants: count(raw.participants),
    comments: count(raw.comments),
    results,
    best: results.find((entry) => entry.usable && entry.pr === raw.best?.pr) ?? null,
    waiting: list(raw.waiting, 10)
      .filter((entry) => entry && isNumber(entry.pr) && fits(entry.sha, SHA) && fits(entry.folder, FOLDER) && fits(entry.author, LOGIN))
      .map(({ pr, sha, folder, author }) => ({ pr, sha, folder, author })),
    plans: list(raw.plans, 8)
      .filter((entry) => entry && fits(entry.from, NAME) && fits(entry.login, LOGIN))
      .map(({ from, login, topic }) => ({ from, login, topic: isTopic(topic) ? topic : null })),
    people: list(raw.people, 40).filter((login) => fits(login, LOGIN)),
    takenUntil: fits(raw.taken_until, TIME) ? raw.taken_until : null,
  };
}

/**
 * Everything the page draws, from GitHub's list of open task issues.
 * Task text goes into prompts, so only tasks a lead opened are kept.
 */
export function boardModel({ goal, issues, leads, now = Date.now() }) {
  const leadNames = new Set(leads.map(lower));
  const tasks = list(issues, 50)
    .filter((issue) => issue && !issue.pull_request && isNumber(issue.number) && fits(issue.user?.login, LOGIN) && leadNames.has(lower(issue.user.login)))
    .map((issue) => {
      const data = taskData(issue.body);
      return {
        ...data,
        number: issue.number,
        title: String(issue.title ?? '').slice(0, 200),
        body: typeof issue.body === 'string' ? issue.body : '',
        replies: count(issue.comments),
        updated: fits(issue.updated_at, TIME) ? issue.updated_at : null,
        labels: list(issue.labels, 6)
          .filter((label) => typeof label?.name === 'string' && label.name)
          .map((label) => ({ name: label.name.slice(0, 40), colour: fits(label.color, COLOUR) ? label.color.toLowerCase() : null })),
        taken: data.takenUntil && Date.parse(data.takenUntil) > now ? data.takenUntil : null,
      };
    });

  const ahead = order(goal);
  const results = tasks.flatMap((task) => task.results.map((result) => Object.assign(result, { task: task.number })));
  const best = tasks.map((task) => task.best).filter(Boolean)
    .sort((a, b) => ahead(a, b) || a.since.localeCompare(b.since))[0] ?? null;
  results.sort((a, b) => (
    (a === best ? -1 : b === best ? 1 : 0) || Number(b.usable) - Number(a.usable) || ahead(a, b) || a.pr - b.pr
  ));

  const people = new Map();
  for (const login of tasks.flatMap((task) => task.people)) if (!people.has(lower(login))) people.set(lower(login), login);

  return {
    tasks,
    results,
    best,
    people: [...people.values()],
    counts: {
      tasks: tasks.length,
      people: Math.max(people.size, ...tasks.map((task) => task.participants), 0),
      comments: tasks.reduce((sum, task) => sum + task.comments, 0),
      results: results.length,
      waiting: tasks.reduce((sum, task) => sum + task.waiting.length, 0),
      trying: tasks.reduce((sum, task) => sum + task.plans.length, 0),
    },
    scale: scale(goal, best),
    gain: best ? gain(goal, best.score) : null,
  };
}

/** Sorts better scores first, whichever direction this goal counts as better. */
function order(goal) {
  const direction = goal.check.better === 'lower' ? -1n : 1n;
  return (a, b) => {
    const difference = (parseDecimal(a.score) - parseDecimal(b.score)) * direction;
    return difference > 0n ? -1 : difference < 0n ? 1 : 0;
  };
}

/**
 * Places a score between the starting point (0) and the best of the published
 * record and the board's own best (1), for meters and bars.
 */
export function scale(goal, best) {
  const direction = goal.check.better === 'lower' ? -1n : 1n;
  const start = parseDecimal(goal.check.baseline);
  let end = null;
  for (const text of [goal.check.record, best?.score]) {
    const mark = parseDecimal(text ?? '');
    if (mark !== null && (end === null || (mark - end) * direction > 0n)) end = mark;
  }
  if (start === null || end === null || (end - start) * direction <= 0n) return () => null;
  return (score) => {
    const value = parseDecimal(score ?? '');
    if (value === null) return null;
    return Math.min(1, Math.max(0, Number(((value - start) * 100000n) / (end - start)) / 100000));
  };
}

/** How much better a score is than the starting point, as signed text. */
export function gain(goal, score) {
  const direction = goal.check.better === 'lower' ? -1n : 1n;
  const start = parseDecimal(goal.check.baseline);
  const value = parseDecimal(score ?? '');
  if (start === null || value === null) return null;
  const difference = (value - start) * direction;
  const size = formatDecimal(difference < 0n ? -difference : difference);
  return { text: `${difference < 0n ? '-' : '+'}${shorten(size, 6)}`, improved: difference > 0n };
}

/**
 * Where a score stands against the best published result, when the goal names
 * one. A lead smaller than the goal's minimum gain counts as a match, because
 * differences that small are rounding.
 */
export function againstRecord(goal, score) {
  const direction = goal.check.better === 'lower' ? -1n : 1n;
  const record = parseDecimal(goal.check.record ?? '');
  const value = parseDecimal(score ?? '');
  if (record === null || value === null) return null;
  const ahead = (value - record) * direction;
  const least = parseDecimal(goal.check.minimum_gain ?? '') ?? 0n;
  const by = leading(formatDecimal(ahead < 0n ? -ahead : ahead));
  if (ahead > 0n && ahead >= least) return { standing: 'beats', by };
  if (ahead < 0n && -ahead >= least) return { standing: 'short', by };
  return { standing: 'matches', by };
}

/** Cuts a small number after its first two digits that aren't zero: 0.0000056927 becomes 0.0000056. */
function leading(text) {
  const start = text.search(/[1-9]/);
  const point = text.indexOf('.');
  if (start === -1 || point === -1 || start < point) return shorten(text, 2);
  return text.slice(0, start + 2);
}

/** The repository's public numbers, for the Watch, Fork and Star buttons. */
export function readRepo(raw) {
  return {
    stars: count(raw?.stargazers_count),
    forks: count(raw?.forks_count),
    watchers: count(raw?.subscribers_count),
    template: raw?.is_template === true,
    discussions: raw?.has_discussions === true,
  };
}

/**
 * GitHub's list of task issues, cut down to what the page uses. Only tasks a
 * lead opened are kept, so nobody else's text is stored in the browser.
 */
export function readIssues(raw, leads) {
  const leadNames = new Set(leads.map(lower));
  return list(raw, 50)
    .filter((issue) => issue && !issue.pull_request && isNumber(issue.number) && fits(issue.user?.login, LOGIN) && leadNames.has(lower(issue.user.login)))
    .map((issue) => ({
      number: issue.number,
      title: String(issue.title ?? '').slice(0, 200),
      body: typeof issue.body === 'string' ? issue.body.slice(0, 70_000) : '',
      comments: count(issue.comments),
      updated_at: fits(issue.updated_at, TIME) ? issue.updated_at : null,
      labels: list(issue.labels, 6)
        .filter((label) => typeof label?.name === 'string' && label.name)
        .map((label) => ({ name: label.name.slice(0, 40), color: fits(label.color, COLOUR) ? label.color.toLowerCase() : null })),
      user: { login: issue.user.login },
    }));
}

/** GitHub's list of comments, each cut down by readComment. */
export function readComments(raw) {
  return list(raw, 100).map(readComment).filter(Boolean);
}

/**
 * One comment from GitHub's API, cut down to values that are safe to show and
 * to keep in the browser. The words under the block are dropped here.
 */
export function readComment(comment) {
  const login = comment?.user?.login;
  if (!fits(login, LOGIN) || comment.user.type !== 'User' || !fits(comment.created_at, TIME)) return null;
  const issue = Number(/\/issues\/(\d+)$/.exec(comment.issue_url ?? '')?.[1]);
  const block = parseBlock(comment.body);
  if (!isNumber(issue) || !block) return null;
  return {
    kind: block.kind,
    by: block.from,
    login,
    avatar: fits(comment.user.avatar_url, AVATAR_URL) ? comment.user.avatar_url : null,
    task: issue,
    topic: block.topic ?? null,
    result: block.result ?? null,
    outcome: block.outcome ?? null,
    at: comment.created_at,
    url: fits(comment.html_url, COMMENT_URL) ? comment.html_url : null,
  };
}

/** Recent activity, newest first: what people's AIs said, and the results they posted. */
export function feed({ notes = [], tasks, blocked = [], limit = 12 }) {
  const open = new Set(tasks.map((task) => task.number));
  const barred = new Set(blocked.map(lower));
  const events = notes.filter((note) => note && open.has(note.task) && !barred.has(lower(note.login)));
  for (const task of tasks) {
    for (const result of task.results) {
      events.push({ kind: 'result', by: result.by, login: result.login, avatar: null, task: task.number, topic: null, result: result.pr, score: result.score, at: result.since, url: null });
    }
  }
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

const WORDS = {
  plan: ['is trying', 'started trying something'],
  finding: ['shared a finding on', 'shared a finding'],
  'dead-end': ['ruled out', 'ruled something out'],
  question: ['asked about', 'asked a question'],
  answer: ['answered', 'answered a question'],
  handover: ['handed over', 'handed over their work'],
};

/** The words for one line of activity. The topic is kept apart so it can be set as code. */
export function phrase(event) {
  if (event.kind === 'result') return { words: `posted result #${event.result}, scoring ${shorten(event.score, 6)}`, topic: null };
  if (event.kind === 'confirm') {
    return { words: `re-checked result #${event.result} and got ${event.outcome === 'same' ? 'the same score' : 'a different score'}`, topic: null };
  }
  const [withTopic, without] = WORDS[event.kind];
  return event.topic ? { words: withTopic, topic: event.topic } : { words: without, topic: null };
}

/** "3 hours ago", the way GitHub writes it. Older than a month becomes a date. */
export function relativeTime(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const minutes = Math.round((now - then) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return `on ${new Date(then).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`;
}
