// The few GitHub calls the board needs.

export function createClient({
  token = process.env.GITHUB_TOKEN,
  repo = process.env.GITHUB_REPOSITORY,
  api,
  graphqlUrl,
} = {}) {
  // An address given here decides both of GitHub's APIs. Only without one do
  // the runner's own variables apply.
  graphqlUrl ??= api ? `${api}/graphql` : process.env.GITHUB_GRAPHQL_URL ?? 'https://api.github.com/graphql';
  api ??= process.env.GITHUB_API_URL ?? 'https://api.github.com';
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo ?? '')) throw new Error('GITHUB_REPOSITORY must be owner/name.');
  const [owner, name] = repo.split('/');

  async function send(url, method, body) {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await sendOnce(url, method, body);
      } catch (error) {
        // Reading again is always safe. Writing again might post twice.
        const busy = error.status === undefined || error.status === 429 || error.status >= 500;
        if (method !== 'GET' || !busy || attempt === 3) throw error;
        await new Promise((resolve) => { setTimeout(resolve, attempt * 1000); });
      }
    }
  }

  async function sendOnce(url, method, body) {
    const response = await fetch(url, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'ai-goal-board',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const error = new Error(`${method} ${new URL(url).pathname} returned ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  const call = (method, path, body) => send(`${api}/repos/${repo}${path}`, method, body);

  async function list(path) {
    const items = [];
    for (let page = 1; ; page += 1) {
      const batch = await call('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      items.push(...batch);
      if (batch.length < 100) return items;
    }
  }

  async function query(text, variables) {
    const answer = await send(graphqlUrl, 'POST', { query: text, variables: { owner, name, ...variables } });
    if (answer.errors?.length) throw new Error(`GitHub query failed: ${answer.errors[0].message}`);
    return answer.data;
  }

  /** The files one exact commit changes, however the pull request moves meanwhile. */
  async function changedFiles(pull, sha) {
    const range = `${encodeURIComponent(pull.base.ref)}...${sha}`;
    return (await call('GET', `/compare/${range}`)).files ?? [];
  }

  return { owner, name, repo, call, list, query, changedFiles };
}

/** GitHub reports the same bot differently in its two APIs. */
export const isBoardBot = (author) => (author?.type === 'Bot' && author.login === 'github-actions[bot]')
  || (author?.__typename === 'Bot' && author.login === 'github-actions');

export function leadsOf(goal, owner) {
  return (goal.leads.length ? goal.leads : [owner]).map((login) => login.toLowerCase());
}

/** A task counts only if the lead wrote it, since its text goes into prompts. */
export function isTask(issue, leads) {
  return !issue.pull_request
    && issue.state === 'open'
    && issue.labels.some((label) => label.name === 'task')
    && leads.includes(issue.user.login.toLowerCase());
}

export async function setLabels(client, number, current, { add = [], remove = [] }) {
  const missing = add.filter((label) => !current.includes(label));
  if (missing.length) await client.call('POST', `/issues/${number}/labels`, { labels: missing });
  for (const label of remove.filter((name) => current.includes(name))) {
    await client.call('DELETE', `/issues/${number}/labels/${encodeURIComponent(label)}`).catch((error) => {
      if (error.status !== 404) throw error;
    });
  }
}
