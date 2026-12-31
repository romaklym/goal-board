// Refreshes the summary at the top of one task, or of every open task.
// Runs on every comment, when a result's pull request is labelled, merged or
// closed, and on a timer. Uses no AI.

import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { buildState, labelsFor } from '../lib/state.mjs';
import { placeSummary, renderSummary } from '../lib/summary.mjs';
import { createClient, isBoardBot, isTask, leadsOf, setLabels } from './github.mjs';
import { readMarker } from './marker.mjs';

const RESULTS = `query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(first: 50, after: $cursor, labels: ["result"], orderBy: { field: CREATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number url headRefOid merged closed
        author { login }
        labels(first: 20) { nodes { name } }
        comments(first: 30) { pageInfo { hasNextPage } nodes { body author { login __typename } } }
      }
    }
  }
}`;

// One request covers 100 comments and their approvals, so reactions can't be
// used to exhaust the hourly allowance.
const COMMENTS = `query($owner: String!, $name: String!, $task: Int!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    issue(number: $task) {
      comments(first: 100, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          body url createdAt updatedAt
          author { login __typename }
          reactions(content: THUMBS_UP, first: 100) { nodes { user { login } } }
        }
      }
    }
  }
}`;

export async function loadGoal() {
  return JSON.parse(await readFile(new URL('../goal.json', import.meta.url), 'utf8'));
}

export async function loadResults(client) {
  const results = [];
  let cursor = null;
  do {
    const { repository } = await client.query(RESULTS, { cursor });
    const { nodes, pageInfo } = repository.pullRequests;
    for (const node of nodes) {
      const isRecord = (comment) => isBoardBot(comment.author ?? comment.user) && readMarker(comment.body);
      let note = node.comments.nodes.find(isRecord);
      // Someone may have posted many comments before the board's own one.
      if (!note && node.comments.pageInfo.hasNextPage) {
        note = (await client.list(`/issues/${node.number}/comments`)).find(isRecord);
      }
      results.push({
        pr: node.number,
        url: node.url,
        login: node.author?.login ?? 'ghost',
        headSha: node.headRefOid,
        merged: node.merged,
        closed: node.closed,
        labels: node.labels.nodes.map((label) => label.name),
        marker: note ? readMarker(note.body) : null,
      });
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);
  return results;
}

/** Every comment on a task, with whether a lead gave it a thumbs-up. */
async function loadComments(client, task, leads) {
  const comments = [];
  let cursor = null;
  do {
    const { repository } = await client.query(COMMENTS, { task, cursor });
    const { nodes, pageInfo } = repository.issue.comments;
    for (const node of nodes) {
      comments.push({
        login: node.author?.login ?? 'ghost',
        isBot: node.author?.__typename === 'Bot',
        createdAt: node.createdAt,
        updatedAt: node.updatedAt,
        url: node.url,
        body: node.body,
        approved: node.reactions.nodes.some((entry) => leads.includes(entry.user?.login.toLowerCase())),
      });
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);
  return comments;
}

export async function updateTasks({ client, goal, task = null, now = Date.now() }) {
  const leads = leadsOf(goal, client.owner);
  const issues = task
    ? [await client.call('GET', `/issues/${task}`)]
    : await client.list('/issues?labels=task&state=open');
  const tasks = issues.filter((issue) => isTask(issue, leads));
  if (!tasks.length) return [];

  const allResults = await loadResults(client);
  const updated = [];
  for (const issue of tasks) {
    const comments = await loadComments(client, issue.number, leads);
    const results = allResults.filter((result) => result.marker?.task === issue.number);
    const state = buildState({ goal, leads, comments, results, now });

    const body = placeSummary(issue.body, renderSummary(state, goal));
    if (body.trim() !== (issue.body ?? '').replace(/\r\n/g, '\n').trim()) {
      await client.call('PATCH', `/issues/${issue.number}`, { body });
    }
    await setLabels(client, issue.number, issue.labels.map((label) => label.name),
      state.holder ? { add: ['taken'] } : { remove: ['taken'] });

    const managed = ['reproduced', 'disputed', 'needs-recheck'];
    for (const result of state.results) {
      const wanted = labelsFor(result);
      const current = results.find((entry) => entry.pr === result.pr).labels;
      await setLabels(client, result.pr, current, {
        add: wanted,
        remove: managed.filter((label) => !wanted.includes(label)),
      });
    }
    updated.push({ task: issue.number, state });
  }
  return updated;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const task = Number(process.env.TASK) || null;
  const updated = await updateTasks({ client: createClient(), goal: await loadGoal(), task });
  console.log(`Updated ${updated.length} task(s).`);
}
