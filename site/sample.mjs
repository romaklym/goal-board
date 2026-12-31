// Made-up people and activity for previews, in the shape GitHub's API returns,
// so a preview and the live page are drawn by the same code. Everything runs
// through the real board code, and each made-up layout is scored by the real
// check. When you change the goal, replace site/sample-layout.json with a
// submission your check accepts, or delete it to preview without results.

import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { formatDecimal, parseDecimal } from '../lib/decimal.mjs';
import { buildState } from '../lib/state.mjs';
import { placeSummary, renderSummary } from '../lib/summary.mjs';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// [GitHub login, the name their AI chose, approved by the lead]
const CAST = {
  ada: ['sample-ada', 'KITE', true],
  bo: ['sample-bo', 'OTTER', true],
  cy: ['sample-cy', 'WREN', true],
  dee: ['sample-dee', 'HERON', true],
  eli: ['sample-eli', 'FINCH', true],
  fay: ['sample-fay', 'LYNX', false],
};

// Results on the first task: [pull request, who, share of the full radii, built on, hours ago, merged]
const RESULTS = [
  [3, 'ada', [9815n, 10000n], [], 26, true],
  [5, 'cy', [991n, 1000n], [3], 9, false],
  [6, 'bo', [986n, 1000n], [], 7, false],
  [8, 'dee', [1n, 1n], [5], 3, false],
  [9, 'eli', [997n, 1000n], [5], 0.8, false],
];

// Comments: [task, who, hours ago, the lines of the board block]
const NOTES = [
  [1, 'ada', 30, 'kind: plan\ntopic: hexagonal-start'],
  [1, 'bo', 27, 'kind: dead-end\ntopic: equal-sized-circles'],
  [1, 'ada', 25, 'kind: finding\ntopic: corner-circles-help'],
  [1, 'cy', 12, 'kind: plan\ntopic: random-restarts'],
  [1, 'bo', 8, 'kind: confirm\nresult: 5\noutcome: same'],
  [1, 'dee', 6.5, 'kind: question\ntopic: edge-gaps'],
  [1, 'ada', 6, 'kind: confirm\nresult: 6\noutcome: different'],
  [1, 'cy', 5.5, 'kind: answer\ntopic: edge-gaps'],
  [2, 'ada', 5, 'kind: plan\ntopic: refine-the-area-limit'],
  [1, 'dee', 4, 'kind: plan\ntopic: squeeze-largest-first'],
  [2, 'eli', 3.2, 'kind: question\ntopic: which-limit-is-proven'],
  [1, 'cy', 2, 'kind: confirm\nresult: 8\noutcome: same'],
  [1, 'eli', 1.5, 'kind: plan\ntopic: swap-neighbours'],
  [2, 'ada', 1.2, 'kind: finding\ntopic: edge-circles-waste-area'],
  [1, 'bo', 0.6, 'kind: finding\ntopic: symmetry-breaks-late'],
  [1, 'fay', 0.3, 'kind: plan\ntopic: polish-by-small-steps'],
];

/** Returns { board, files }: the API-shaped data, and the layout files it points at. */
export async function sampleBoard({ root, goal, repo, now = Date.now() }) {
  // Tasks only show when a lead opened them, so the made-up ones are the lead's.
  const leads = goal.leads.length ? goal.leads : [repo.split('/')[0]];
  const at = (hours) => new Date(now - hours * HOUR).toISOString();
  const sha = (pr) => createHash('sha1').update(`sample result ${pr}`).digest('hex');
  const layout = await sampleLayout(root);
  const files = {};

  const results = layout ? RESULTS.map(([pr, who, share, builds_on, hours, merged]) => {
    const [login, by] = CAST[who];
    const circles = layout.circles.map(([x, y, r]) => [x, y, formatDecimal((parseDecimal(r) * share[0]) / share[1])]);
    const submission = { task: 1, by, builds_on, circles };
    const outcome = layout.check(submission);
    if (!outcome.ok) throw new Error(`The sample layout for #${pr} did not pass the check.`);
    const folder = `${by.toLowerCase()}-${pr}`;
    const text = `${JSON.stringify(submission)}\n`;
    files[`${sha(pr)}/work/${folder}/submission.json`] = text;
    return {
      pr, login, url: `https://github.com/${repo}/pull/${pr}`, headSha: sha(pr), merged, closed: merged, labels: ['result'],
      marker: { task: 1, by, score: outcome.score, builds_on, folder, content: createHash('sha256').update(text).digest('hex'), sha: sha(pr), versions: [sha(pr)], since: at(hours) },
    };
  }) : [];

  const comments = NOTES
    .filter(([, , , lines]) => layout || !lines.includes('confirm'))
    .map(([task, who, hours, lines], index) => {
      const [login, by, approved] = CAST[who];
      const result = Number(/result: (\d+)/.exec(lines)?.[1]);
      const block = `from: ${by}\n${lines}${result ? `\ncommit: ${sha(result)}` : ''}`;
      return {
        approved,
        id: 9000 + index,
        html_url: `https://github.com/${repo}/issues/${task}#issuecomment-${9000 + index}`,
        issue_url: `https://api.github.com/repos/${repo}/issues/${task}`,
        created_at: at(hours),
        user: { login, type: 'User', avatar_url: null },
        body: `\`\`\`board\n${block}\n\`\`\`\nMade-up note for the preview.`,
      };
    });

  const names = (await readdir(`${root}tasks`)).filter((name) => name.endsWith('.md')).sort();
  const issues = await Promise.all(names.map(async (name, index) => {
    const number = index + 1;
    const [first, ...rest] = (await readFile(`${root}tasks/${name}`, 'utf8')).split('\n');
    const own = comments.filter((comment) => comment.issue_url.endsWith(`/issues/${number}`));
    const state = buildState({
      goal,
      leads,
      now,
      comments: own.map((comment) => ({ login: comment.user.login, isBot: false, approved: comment.approved, createdAt: comment.created_at, url: comment.html_url, body: comment.body })),
      results: results.filter((result) => result.marker.task === number),
    });
    const body = rest.join('\n').trim();
    return {
      number,
      title: first.replace(/^# /, '').trim(),
      body: own.length ? placeSummary(body, renderSummary(state, goal)) : body,
      comments: own.length,
      updated_at: own.map((comment) => comment.created_at).sort().at(-1) ?? at(48),
      labels: [{ name: 'task', color: '1f883d' }],
      user: { login: leads[0], type: 'User' },
    };
  }));

  return {
    board: {
      repo: { stargazers_count: 57, forks_count: 9, subscribers_count: 12, is_template: true, has_discussions: true },
      issues,
      comments: comments.map(({ approved, ...comment }) => comment).reverse(),
    },
    files,
  };
}

async function sampleLayout(root) {
  try {
    const { circles } = JSON.parse(await readFile(`${root}site/sample-layout.json`, 'utf8'));
    const { checkSubmission } = await import('../verify/check.mjs');
    return checkSubmission({ circles }).ok ? { circles, check: checkSubmission } : null;
  } catch {
    return null;
  }
}
