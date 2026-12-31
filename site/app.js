// The board page. It reads the goal from files built with the page, and the
// tasks, results and activity live from GitHub's public API. Nobody signs in.

import { createGithub } from './github.js';
import { icon } from './icons.js';
import { parseDecimal, shorten } from './lib/decimal.mjs';
import { STATES, againstRecord, boardModel, feed, phrase, readComments, readIssues, readRepo, relativeTime } from './lib/page.mjs';
import { fill } from './lib/prompt.mjs';
import { summaryText, taskText } from './lib/summary.mjs';
import { $, createAvatars, dotted, el, keepTimesFresh, promptControls, setCounter, stateLabel, timeEl } from './ui.js';

const MINUTE = 60_000;
const ISSUES = '/issues?labels=task&state=open&per_page=50';
const COMMENTS = '/issues/comments?sort=created&direction=desc&per_page=30';

const load = async (file) => {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`${file} returned ${response.status}`);
  return response.json();
};

const [goal, config, prompts] = await Promise.all([load('goal.json'), load('config.json'), load('prompts.json')]).catch((error) => {
  $('tasks-message').textContent = 'This page could not load its own files. Reload it to try again.';
  throw error;
});
const { repo } = config;
const owner = repo.split('/')[0];
const home = `https://github.com/${repo}`;
const leads = goal.leads.length ? goal.leads : [owner];
// A preview shows made-up people and results, so links to them go nowhere.
const madeUp = config.sample;
const noRepo = config.sample && !config.real;
const avatar = createAvatars({ real: !madeUp });
const shared = {
  goal: goal.title,
  about: goal.summary,
  repo,
  commit: config.commit,
  check: goal.check.command,
  licence: goal.licence,
  lead: leads.join(' and '),
  repo_file: `${home}/blob/${config.commit}`,
};

// ---------- The parts that never change ----------

/** Points a link at GitHub, or marks it as one that only works on a live board. */
function point(node, href, dead) {
  if (dead) {
    node.setAttribute('role', 'link');
    node.setAttribute('aria-disabled', 'true');
    node.title ||= 'Works on a live board';
  } else {
    node.href = href;
  }
  return node;
}

/** Links to things that only exist on a live board, such as a result or a person. */
const boardLink = (path, props, ...children) => point(el('a', props, ...children), home + path, madeUp);
const personLink = (login, props, ...children) => point(el('a', props, ...children), `https://github.com/${login}`, madeUp);

for (const node of document.querySelectorAll('[data-icon]')) node.replaceWith(icon(node.dataset.icon));
for (const node of document.querySelectorAll('[data-gh]')) point(node, home + node.dataset.gh.replace('{commit}', config.commit), noRepo);
for (const node of document.querySelectorAll('[data-codespaces]')) point(node, `https://codespaces.new/${repo}`, noRepo);
point($('owner'), `https://github.com/${owner}`, noRepo).textContent = owner;
$('repo').textContent = repo.split('/')[1];
$('title').textContent = goal.title;
$('summary').textContent = goal.summary;
$('preview').hidden = !config.sample;
$('licence').textContent = goal.licence;
$('check').textContent = goal.check.command;
$('lead').replaceChildren(...leads.flatMap((login, index) => [
  index ? ' and ' : '',
  point(el('a', { class: 'person' }, avatar(login, 16), login), `https://github.com/${login}`, noRepo),
]));

// ---------- Prompts ----------

const refreshers = new Set();
const kind = () => document.querySelector('input[name="kind"]:checked').value;
const HELP = {
  work: 'Claude Code, Codex, Cursor and similar. It works by itself and posts for you, after asking.',
  'work-chat': 'ChatGPT, Claude, Gemini and similar. It can\'t reach GitHub, so you post its replies for it.',
};

function workPrompt(task) {
  return fill(prompts[kind()], {
    ...shared,
    task: task.number,
    title: task.title,
    hours: $('hours').value,
    text: taskText(task.body),
    summary: summaryText(task.body),
  });
}

function settingsChanged() {
  const coding = kind() === 'work';
  $('hours-field').hidden = !coding;
  $('caution').hidden = !coding;
  $('kind-help').textContent = HELP[kind()];
  for (const update of refreshers) update();
}
for (const input of document.querySelectorAll('input[name="kind"], #hours')) input.addEventListener('change', settingsChanged);
settingsChanged();

$('extras').replaceChildren(...[
  ['break', 'shield-check', 'Try to cheat the check', 'Every loophole found early saves everyone from chasing false results.'],
  ['propose', 'light-bulb', 'Turn your own idea into a goal', 'Your AI interviews you, then drafts the goal and a check for it.'],
].map(([name, shape, title, text]) => {
  const controls = promptControls({ label: 'Copy prompt', name: title, text: () => fill(prompts[name], shared) });
  return el('li', {}, el('h3', {}, icon(shape), title), el('p', {}, text), el('div', { class: 'actions' }, controls.copy, controls.read), controls.view);
}));

// ---------- Drawing ----------

const number = (text) => shorten(text, 6);
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
let model = boardModel({ goal, issues: [], leads });
// What each list says when it is empty, as the page was written, and when it could not be loaded.
const EMPTY = { people: $('people-message').textContent, results: $('results-message').textContent, activity: $('activity-message').textContent };
const NOT_LOADED = 'Could not be loaded from GitHub.';
const clock = (time) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** The big number. `waiting` replaces the line under it while there is nothing to show yet. */
function drawHeadline(waiting) {
  const { best } = model;
  const name = goal.check.score_name;
  if (waiting || !best) {
    $('headline').replaceChildren(
      el('p', { class: 'headline-label' }, `Starting point · ${name}`),
      el('p', { class: 'headline-value' }, el('span', { class: `number${waiting ? ' number-wait' : ''}` }, number(goal.check.baseline))),
      el('p', { class: 'headline-by' }, waiting ?? 'Nobody has posted a result yet. Yours could be the first.'),
      meter(null),
    );
    return;
  }
  const record = againstRecord(goal, best.score);
  const published = goal.check.record && number(goal.check.record);
  const standing = record && {
    beats: `Beats the best published result (${published}) by ${record.by}`,
    matches: `Matches the best published result (${published})`,
    short: `${record.by} short of the best published result (${published})`,
  }[record.standing];
  $('headline').replaceChildren(
    el('p', { class: 'headline-label' }, `Best so far · ${name}`),
    el('p', { class: 'headline-value' },
      el('span', { class: 'number' }, number(best.score)),
      model.gain && el('span', { class: 'delta' },
        el('b', { class: model.gain.improved ? 'delta-up' : '' }, model.gain.text), ' over the starting point')),
    el('p', { class: 'headline-by' }, dotted(
      el('span', { class: 'by' }, 'by ', avatar(best.login, 20), el('b', {}, best.by), el('span', { class: 'muted' }, best.login),
        ' in ', boardLink(`/pull/${best.pr}`, {}, `#${best.pr}`)),
      stateLabel(best.state),
    )),
    standing && el('p', { class: 'headline-record' }, record.standing === 'beats' && icon('trophy'), standing),
    meter(best.score),
  );
}

/** A bar from the starting point to the best published result, filled as far as the board has got. */
function meter(score) {
  const { baseline, record } = goal.check;
  const share = score ? model.scale(score) : 0;
  const mark = record ? model.scale(record) : null;
  if (share === null || mark === null) return null;
  const filled = el('span', { class: 'meter-fill' });
  filled.style.setProperty('width', `${(share * 100).toFixed(2)}%`);
  const tick = el('span', { class: 'meter-tick' });
  tick.style.setProperty('left', `${(mark * 100).toFixed(2)}%`);
  return el('div', { class: 'meter-block' },
    el('div', { class: 'meter', role: 'img', 'aria-label': `${Math.floor(share * 100)}% of the way from the starting point to the best published result` }, filled, tick),
    el('div', { class: 'meter-ends' },
      el('span', {}, 'Starting point ', el('b', {}, number(baseline))),
      el('span', {}, 'Best published ', el('b', {}, number(record)))));
}

/** `known` is false when the board could not be loaded, so no count is shown as if it were zero. */
function drawNumbers(info, known = true) {
  const { counts, results, people } = model;
  setCounter($('count-tasks'), known ? counts.tasks : null);
  setCounter($('count-results'), known ? counts.results : null);
  setCounter($('count-people'), counts.people || null);
  setCounter($('watchers'), info?.watchers);
  setCounter($('forks'), info?.forks);
  setCounter($('stars'), info?.stars);
  $('tab-discussions').hidden = !info?.discussions;
  if (!noRepo) $('template').href = `${home}/${info?.template ? 'generate' : 'fork'}`;
  $('template-text').textContent = info?.template ? 'Use this template' : 'Fork this board';

  const checked = results.filter((result) => ['reproduced', 'confirmed', 'merged'].includes(result.state)).length;
  const tile = (name, value, note, tone) => el('div', { class: `kpi${tone ? ` kpi-${tone}` : ''}` },
    el('dt', {}, name), el('dd', { class: 'kpi-value' }, String(value)), el('dd', { class: 'kpi-note' }, note));
  $('kpis').hidden = !known;
  $('kpis').replaceChildren(
    tile('People', counts.people, people.length ? avatar.stack(people, { limit: 6 }) : 'Be the first'),
    tile('Comments', counts.comments, 'from people\'s AIs'),
    tile('Results', counts.results, counts.results ? `${checked} passed a second check` : 'None posted yet'),
    tile('Waiting for a second check', counts.waiting,
      counts.waiting ? el('a', { href: '#tasks' }, 'Check one yourself') : 'Nothing is waiting', counts.waiting ? 'attention' : null),
  );

  $('people-message').hidden = people.length > 0;
  $('people-message').textContent = known ? EMPTY.people : NOT_LOADED;
  $('people').replaceChildren(...people.map((login) => el('li', {},
    personLink(login, { title: login, 'aria-label': login }, avatar(login, 32)))));
}

function taskRow(task) {
  const controls = promptControls({ label: 'Copy prompt', name: task.title, text: () => workPrompt(task), primary: true });
  refreshers.add(controls.refresh);
  if (task.taken) controls.lock('Taken');

  const labels = task.labels.filter((label) => label.name !== 'task').map((label) => {
    const dot = el('i', { class: 'label-dot' });
    if (label.colour) dot.style.setProperty('background-color', `#${label.colour}`);
    return el('span', { class: 'label' }, dot, label.name);
  });
  // Plans arrive oldest first. Show the newest few.
  const trying = task.plans.slice(-4).reverse();

  const row = el('li', { class: 'row task' },
    el('span', { class: 'row-icon tone-success' }, icon('issue-opened', { label: 'Open task' })),
    el('div', { class: 'row-main' },
      el('h3', { class: 'row-title' }, boardLink(`/issues/${task.number}`, {}, task.title), labels),
      el('p', { class: 'row-meta' }, dotted(
        `#${task.number}`,
        task.updated && el('span', {}, 'updated ', timeEl(task.updated)),
        task.best && el('span', {}, 'best ', el('b', {}, number(task.best.score))),
        task.participants > 0 ? plural(task.participants, 'person', 'people') : 'Nobody has started yet. Be the first.',
      )),
      trying.length > 0 && el('p', { class: 'row-trying' }, el('span', { class: 'muted' }, 'Trying now'),
        trying.map((plan) => el('span', { class: 'chip', title: `${plan.from} (${plan.login})` }, avatar(plan.login, 16), plan.topic ?? plan.from)),
        task.plans.length > trying.length && el('span', { class: 'muted' }, `+${task.plans.length - trying.length} more`))),
    el('div', { class: 'row-side' },
      task.people.length > 0 && avatar.stack(task.people, { limit: 4 }),
      boardLink(`/issues/${task.number}`, { class: 'row-count', 'aria-label': plural(task.replies, 'comment') }, icon('comment'), String(task.replies))),
    el('div', { class: 'actions' }, controls.copy, controls.read),
    controls.view,
  );

  for (const waiting of task.waiting.slice(0, 5)) {
    const check = promptControls({
      label: 'Copy checking prompt',
      name: `result ${waiting.pr}`,
      text: () => fill(prompts.confirm, { ...shared, task: task.number, ...waiting }),
    });
    row.append(
      el('div', { class: 'subrow' },
        el('p', { class: 'subrow-text' }, icon('clock'), el('span', {},
          'Result ', boardLink(`/pull/${waiting.pr}`, {}, `#${waiting.pr}`), ' by ', el('b', {}, waiting.author), ' needs a second person to check it.')),
        el('div', { class: 'actions' }, check.copy, check.read)),
      check.view,
    );
  }
  return row;
}

const PULLS = {
  open: ['git-pull-request', 'success', 'Open pull request'],
  merged: ['git-merge', 'done', 'Merged pull request'],
  closed: ['git-pull-request-closed', 'danger', 'Closed pull request'],
};

function resultRow(result, place) {
  const [shape, tone, label] = PULLS[STATES[result.state].pull];
  const share = model.scale(result.score);
  const bar = el('span', { class: 'bar-fill' });
  if (share !== null) bar.style.setProperty('width', `${Math.max(share * 100, 1).toFixed(2)}%`);
  const rank = result === model.best
    ? el('span', { class: 'rank rank-best' }, icon('trophy', { label: 'Best so far' }))
    : el('span', { class: 'rank' }, result.usable ? String(place) : el('span', { 'aria-label': 'Not counted' }, '–'));
  return el('li', { class: `row result${result.usable ? '' : ' result-out'}` },
    rank,
    el('div', { class: 'result-score' },
      el('span', { class: 'number' }, number(result.score)),
      share !== null && el('span', { class: 'bar', 'aria-hidden': 'true' }, bar)),
    el('div', { class: 'result-main' },
      el('p', { class: 'result-who' }, avatar(result.login, 20), el('b', {}, result.by), el('span', { class: 'muted' }, result.login)),
      el('p', { class: 'row-meta' }, dotted(
        el('span', { class: 'pull' }, el('span', { class: `tone-${tone}` }, icon(shape, { label })), boardLink(`/pull/${result.pr}`, {}, `#${result.pr}`)),
        result.builds_on.length > 0 && el('span', {}, 'builds on ', result.builds_on.flatMap((pr, index) => [index ? ', ' : '', boardLink(`/pull/${pr}`, {}, `#${pr}`)])),
        timeEl(result.since),
      ))),
    el('span', { class: 'result-state' }, stateLabel(result.state)),
  );
}

const EVENTS = { plan: 'beaker', finding: 'light-bulb', 'dead-end': 'skip', question: 'question', answer: 'comment-discussion', handover: 'arrow-right', result: 'git-pull-request' };

function eventRow(event) {
  const { words, topic } = phrase(event);
  const same = event.kind === 'confirm' && event.outcome === 'same';
  const shape = event.kind === 'confirm' ? (same ? 'check' : 'alert') : EVENTS[event.kind];
  const tone = event.kind === 'confirm' ? (same ? 'success' : 'danger') : event.kind === 'result' ? 'accent' : 'plain';
  const when = timeEl(event.at);
  return el('li', { class: 'event' },
    el('span', { class: `badge badge-${tone}` }, icon(shape)),
    el('div', { class: 'event-body' },
      el('p', {}, avatar(event.login, 20), el('b', {}, event.by), ` ${words}`, topic && [' ', el('span', { class: 'chip chip-code' }, topic)]),
      el('p', { class: 'row-meta' }, dotted(
        boardLink(`/issues/${event.task}`, {}, `task #${event.task}`),
        event.url && !madeUp ? el('a', { href: event.url }, when) : when,
      ))),
  );
}

function draw(data) {
  model = boardModel({ goal, issues: data.issues, leads });
  for (const note of data.notes) avatar.learn(note.login, note.avatar);
  refreshers.clear();

  drawHeadline();
  drawNumbers(data.repo);

  $('tasks-list').replaceChildren(...model.tasks.map(taskRow));
  $('tasks-message').hidden = model.tasks.length > 0;
  $('tasks-message').textContent = 'No tasks are open right now. Check back soon.';

  let place = 0;
  $('results-list').replaceChildren(...model.results.map((result) => resultRow(result, result.usable ? ++place : 0)));
  $('results-message').hidden = model.results.length > 0;
  $('results-message').textContent = EMPTY.results;

  const events = feed({ notes: data.notes, tasks: model.tasks, blocked: goal.blocked ?? [], limit: 12 });
  $('activity-list').replaceChildren(...events.map(eventRow));
  $('activity-message').hidden = events.length > 0;
  $('activity-message').textContent = EMPTY.activity;

  drawFigure();
}

// ---------- The picture of the best result ----------

let pictured = null;

/**
 * Fetches the best result's file, runs this goal's own check on it here in the
 * browser, and draws it. Nothing is drawn unless the check passes.
 */
async function drawFigure() {
  if (!config.view) return;
  const { best } = model;
  const key = best ? best.sha : 'start';
  if (pictured === key) return;
  pictured = key;
  try {
    const submission = JSON.parse(await fetchText(best ? source.file(best) : 'start.json', goal.submission.max_bytes));
    const [{ checkSubmission }, { view }] = await Promise.all([import('./verify/check.mjs'), import('./verify/view.mjs')]);
    const outcome = checkSubmission(submission);
    if (pictured !== key) return;
    if (!outcome.ok) throw new Error('The file did not pass the check.');
    const picture = view(submission);
    if (picture.shape !== 'circles') throw new Error('This page cannot draw that shape yet.');
    paintCircles(picture.circles);
    $('figure-title').textContent = best ? `The layout in result #${best.pr}, by ${best.by}` : 'The starting layout';
    const agrees = !best || parseDecimal(outcome.score) === parseDecimal(best.score);
    $('figure-check').className = `figure-check tone-${agrees ? 'success' : 'danger'}`;
    $('figure-check').replaceChildren(icon(agrees ? 'check-circle-fill' : 'alert'),
      agrees ? `Re-checked in your browser: ${number(outcome.score)}` : `Your browser scores it ${number(outcome.score)}, not ${number(best.score)}`);
    $('figure-card').hidden = false;
  } catch {
    if (pictured === key) $('figure-card').hidden = true;
  }
}

async function fetchText(address, limit) {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address} returned ${response.status}`);
  if (Number(response.headers.get('content-length')) > limit) throw new Error('The file is too large.');
  const text = await response.text();
  if (text.length > limit) throw new Error('The file is too large.');
  return text;
}

/** Circles in a unit square, shaded by size the way GitHub shades its contribution squares. */
function paintCircles(circles) {
  const svg = (tag, attributes) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  };
  const sizes = circles.map((circle) => circle.r).sort((a, b) => a - b);
  const steps = [...new Set([0.25, 0.5, 0.75].map((share) => sizes[Math.floor(share * sizes.length)]))].filter((step) => step > sizes[0]);
  const frame = svg('rect', { class: 'figure-frame', x: 0.25, y: 0.25, width: 99.5, height: 99.5, rx: 1.5 });
  $('figure').replaceChildren(frame, ...circles.map(({ x, y, r }, index) => {
    // With every circle the same size there are no steps, and all take the middle shade.
    const shade = steps.length ? 1 + steps.filter((step) => r >= step).length : 3;
    const mark = svg('circle', { class: `q${shade}`, cx: (x * 100).toFixed(3), cy: ((1 - y) * 100).toFixed(3), r: Math.max(r * 100 - 0.3, 0.2).toFixed(3) });
    const title = svg('title', {});
    title.textContent = `Circle ${index + 1}: radius ${r.toFixed(4)}`;
    mark.append(title);
    return mark;
  }));
}

// ---------- Where the data comes from ----------

function liveSource() {
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    // Some browsers block storage. The page then asks GitHub on every visit.
  }
  const github = createGithub({ repo, storage });
  return {
    /** The tasks are needed. The repository's numbers and the comments are extras that may fail. */
    async load(fresh) {
      const tasks = await github.get(ISSUES, { trim: (raw) => readIssues(raw, leads), fresh });
      const [info, notes] = await Promise.all([
        github.get('', { trim: readRepo, fresh: 30 * MINUTE }).catch(() => null),
        github.get(COMMENTS, { trim: readComments, fresh }).catch(() => null),
      ]);
      return { issues: tasks.data, repo: info?.data ?? null, notes: notes?.data ?? [], at: tasks.at, stale: tasks.stale, limited: tasks.limited };
    },
    /** What the last visit left in this browser, for something to show at once. */
    kept() {
      const tasks = github.peek(ISSUES);
      return tasks && { issues: tasks.data, repo: github.peek('')?.data ?? null, notes: github.peek(COMMENTS)?.data ?? [], at: tasks.at, stale: false, limited: false };
    },
    pausedUntil: github.pausedUntil,
    file: (result) => `https://raw.githubusercontent.com/${repo}/${result.sha}/work/${result.folder}/submission.json`,
  };
}

function sampleSource() {
  return {
    async load() {
      const sample = await load('sample.json');
      return { issues: readIssues(sample.issues, leads), repo: readRepo(sample.repo), notes: readComments(sample.comments), at: Date.parse(config.built), stale: false, limited: false };
    },
    kept: () => null,
    pausedUntil: () => 0,
    file: (result) => `sample/${result.sha}/work/${result.folder}/submission.json`,
  };
}

const source = config.sample ? sampleSource() : liveSource();
const lists = ['tasks-list', 'results-list', 'activity-list', 'extras'].map($);
let drawn = null;
let held = null;
let touched = 0;
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => { touched = Date.now(); }, { passive: true });

/** Someone is reading a prompt, or was working in a list a moment ago. Redrawing now would pull it away. */
const busy = () => lists.some((list) => list.querySelector('.prompt-view:not([hidden])')
  || (list.contains(document.activeElement) && Date.now() - touched < 30_000));

function show(data) {
  const signature = JSON.stringify([data.issues, data.notes, data.repo]);
  if (signature !== drawn) {
    if (drawn !== null && busy()) {
      held = data;
      return;
    }
    draw(data);
    drawn = signature;
  }
  held = null;
  drawStatus(data);
}

function drawStatus(data) {
  const at = new Date(data.at).toISOString();
  $('status').replaceChildren(...(config.sample
    ? ['Sample data']
    : [el('span', { class: `live-dot${data.stale ? ' live-dot-off' : ''}` }), data.stale ? 'From GitHub, loaded ' : 'Live from GitHub, updated ', timeEl(at)]));
  $('refresh').hidden = config.sample;
  const notice = $('notice');
  notice.hidden = !data.stale;
  if (!data.stale) return;
  const until = source.pausedUntil();
  const resumes = until ? ` Updates start again at ${clock(until)}.` : '';
  notice.replaceChildren(el('span', { class: 'wrap' }, icon('info'), data.limited
    ? `GitHub limits how often a browser can ask for updates without signing in. This is what it showed ${relativeTime(at)}.${resumes}`
    : `GitHub could not be reached. This is what it showed ${relativeTime(at)}.`));
}

/** For when nothing could be loaded and there is nothing kept to show instead. */
function drawProblem(error) {
  if (drawn !== null) return;
  drawHeadline('The results could not be loaded.');
  drawNumbers(null, false);
  $('results-message').textContent = NOT_LOADED;
  $('activity-message').textContent = NOT_LOADED;
  const resumes = error.until > Date.now() ? ` Updates start again at ${clock(error.until)}.` : '';
  const tasks = point(el('a', {}, 'see the tasks on GitHub'), `${home}/issues?q=is%3Aopen+label%3Atask`, noRepo);
  const words = error.message === 'missing'
    ? ['This board\'s repository could not be found on GitHub. It may be private or renamed.']
    : error.limited
      ? [`GitHub limits how often a browser can ask for updates without signing in.${resumes} Until then, `, tasks, '.']
      : ['The board could not be loaded from GitHub. Reload the page, or ', tasks, '.'];
  $('tasks-message').hidden = false;
  $('tasks-message').replaceChildren(...words);
  $('status').textContent = 'Not loaded';
  $('refresh').hidden = config.sample;
}

async function update(fresh = 2 * MINUTE) {
  $('refresh').classList.add('spinning');
  try {
    show(await source.load(fresh));
  } catch (error) {
    drawProblem(error);
  } finally {
    $('refresh').classList.remove('spinning');
  }
}

drawHeadline('Loading the board from GitHub');
try {
  const kept = source.kept();
  if (kept) show(kept);
} catch {
  // Whatever was kept is unreadable. The fresh answer below replaces it.
}
await update();

// Ask again every five minutes while the page is in view. Two open tabs share
// what they learn through the browser's storage, so they don't ask twice.
if (!config.sample) {
  const again = () => { if (!document.hidden) update(4.5 * MINUTE); };
  setInterval(again, 5 * MINUTE);
  document.addEventListener('visibilitychange', again);
  $('refresh').addEventListener('click', () => update(MINUTE));
  setInterval(() => { if (held && !busy()) show(held); }, 15_000);
}
keepTimesFresh();

// ---------- Which section the tabs point at ----------

const tabs = new Map([...document.querySelectorAll('.tab[href^="#"]')].map((tab) => [tab.hash.slice(1), tab]));
const mark = (current) => {
  for (const [id, tab] of tabs) {
    if (id === current) tab.setAttribute('aria-current', 'location');
    else tab.removeAttribute('aria-current');
  }
};
const spy = new IntersectionObserver((entries) => {
  const seen = entries.filter((entry) => entry.isIntersecting).at(-1);
  if (seen) mark(seen.target.id);
}, { rootMargin: '-20% 0px -70% 0px' });
for (const id of tabs.keys()) spy.observe($(id));
mark('board');
