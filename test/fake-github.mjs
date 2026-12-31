// A small stand-in for GitHub, with only the calls the board makes.

import { createServer } from 'node:http';

export class FakeGitHub {
  constructor(repo = 'lead/board') {
    this.repo = repo;
    this.issues = new Map();
    this.comments = [];
    this.reactions = [];
    this.nextNumber = 1;
    this.clock = Date.parse('2027-01-01T00:00:00Z');
    this.writes = [];
    this.reads = 0;
  }

  now() { this.clock += 1000; return new Date(this.clock).toISOString().replace('.000Z', 'Z'); }
  user(login) { return login.endsWith('[bot]') ? { login, type: 'Bot' } : { login, type: 'User' }; }

  addIssue({ login = 'lead', title = 'Task', body = 'Do the thing.', labels = ['task'], pull = null }) {
    const number = this.nextNumber++;
    this.issues.set(number, { number, title, body, state: 'open', labels: new Set(labels), user: this.user(login), created_at: this.now(), pull });
    return number;
  }

  addPull({ login, sha, files }) {
    return this.addIssue({ login, title: 'Result', body: '', labels: [], pull: { sha, files, merged: false, history: { [sha]: files } } });
  }

  addComment(number, login, body, createdAt = this.now()) {
    const id = 1000 + this.comments.length;
    const comment = { id, number, body, reactions: { '+1': 0, '-1': 0 }, user: this.user(login), created_at: createdAt, updated_at: createdAt, html_url: `https://github.com/${this.repo}/issues/${number}#issuecomment-${id}` };
    this.comments.push(comment);
    return comment;
  }

  react(comment, login, content) {
    comment.reactions[content] += 1;
    this.reactions.push({ comment: comment.id, content, user: this.user(login) });
  }

  labels(number) { return [...this.issues.get(number).labels]; }

  show(issue) {
    const { pull, labels, ...rest } = issue;
    return { ...rest, labels: [...labels].map((name) => ({ name })), ...(pull ? { pull_request: {} } : {}) };
  }

  /** Pushes a new commit to a pull request. */
  push(number, sha, files) {
    const { pull } = this.issues.get(number);
    pull.sha = sha;
    if (files) pull.files = files;
    pull.history[sha] = pull.files;
  }

  handle(method, url, body, login = 'github-actions[bot]') {
    if (url.pathname === '/graphql') {
      this.reads += 1;
      return body.query.includes('issue(number') ? this.threadPage(body.variables) : this.resultsPage();
    }
    if (method === 'GET') this.reads += 1;
    else this.writes.push(`${method} ${url.pathname}`);
    const path = url.pathname.replace(`/repos/${this.repo}`, '');
    const page = (items) => {
      const size = Number(url.searchParams.get('per_page')) || 30;
      const start = ((Number(url.searchParams.get('page')) || 1) - 1) * size;
      return items.slice(start, start + size);
    };
    let match;
    if (path === '/issues' && method === 'GET') {
      const wanted = url.searchParams.get('labels');
      return page([...this.issues.values()].filter((issue) => issue.state === 'open' && (!wanted || issue.labels.has(wanted))).map((issue) => this.show(issue)));
    }
    if ((match = /^\/compare\/main\.\.\.([0-9a-f]+)$/.exec(path)) && method === 'GET') {
      const pull = [...this.issues.values()].find((issue) => issue.pull?.history[match[1]])?.pull;
      this.afterCompare?.();
      return pull && { files: pull.history[match[1]] };
    }
    if ((match = /^\/issues\/comments\/(\d+)$/.exec(path)) && method === 'PATCH') {
      const comment = this.comments.find((entry) => entry.id === Number(match[1]));
      comment.body = body.body;
      return comment;
    }
    if ((match = /^\/issues\/(\d+)(\/.*)?$/.exec(path))) {
      const issue = this.issues.get(Number(match[1]));
      if (!issue) return undefined;
      const rest = match[2] ?? '';
      if (rest === '' && method === 'GET') return this.show(issue);
      if (rest === '' && method === 'PATCH') { Object.assign(issue, body); return this.show(issue); }
      if (rest === '/comments' && method === 'GET') {
        const since = url.searchParams.get('since');
        return page(this.comments.filter((entry) => entry.number === issue.number && (!since || entry.updated_at >= since)));
      }
      if (rest === '/comments' && method === 'POST') return this.addComment(issue.number, login, body.body);
      if (rest === '/labels' && method === 'POST') { body.labels.forEach((label) => issue.labels.add(label)); return this.show(issue).labels; }
      if (rest.startsWith('/labels/') && method === 'DELETE') return issue.labels.delete(decodeURIComponent(rest.slice(8))) ? [] : undefined;
    }
    if ((match = /^\/pulls\/(\d+)(\/files)?$/.exec(path)) && method === 'GET') {
      const issue = this.issues.get(Number(match[1]));
      if (!issue?.pull) return undefined;
      return match[2] ? page(issue.pull.files) : { ...this.show(issue), head: { sha: issue.pull.sha }, base: { ref: 'main' }, merged: issue.pull.merged };
    }
    throw new Error(`The stand-in does not know ${method} ${url.pathname}`);
  }

  threadPage({ task, cursor }) {
    const all = this.comments.filter((comment) => comment.number === task);
    const start = Number(cursor) || 0;
    const nodes = all.slice(start, start + 100).map((comment) => ({
      body: comment.body,
      url: comment.html_url,
      createdAt: comment.created_at,
      updatedAt: comment.updated_at,
      author: { login: comment.user.login.replace('[bot]', ''), __typename: comment.user.type },
      reactions: { nodes: this.reactions.filter((entry) => entry.comment === comment.id && entry.content === '+1').map((entry) => ({ user: { login: entry.user.login } })) },
    }));
    const end = start + nodes.length;
    return { data: { repository: { issue: { comments: { pageInfo: { hasNextPage: end < all.length, endCursor: String(end) }, nodes } } } } };
  }

  resultsPage() {
    const nodes = [...this.issues.values()].filter((issue) => issue.pull && issue.labels.has('result')).map((issue) => ({
      number: issue.number,
      url: `https://github.com/${this.repo}/pull/${issue.number}`,
      headRefOid: issue.pull.sha,
      merged: issue.pull.merged,
      closed: issue.state === 'closed',
      author: { login: issue.user.login },
      labels: { nodes: [...issue.labels].map((name) => ({ name })) },
      comments: {
        pageInfo: { hasNextPage: this.comments.filter((comment) => comment.number === issue.number).length > 30 },
        nodes: this.comments.filter((comment) => comment.number === issue.number).slice(0, 30).map((comment) => ({
          body: comment.body,
          author: { login: comment.user.login.replace('[bot]', ''), __typename: comment.user.type },
        })),
      },
    }));
    return { data: { repository: { pullRequests: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } } } };
  }

  async listen(port = 0) {
    this.server = createServer(async (request, response) => {
      let text = '';
      for await (const chunk of request) text += chunk;
      try {
        const answer = this.handle(request.method, new URL(request.url, 'http://x'), text ? JSON.parse(text) : null, request.headers['x-user']);
        response.writeHead(answer === undefined ? 404 : 200, { 'content-type': 'application/json' });
        response.end(JSON.stringify(answer ?? { message: 'Not Found' }));
      } catch (error) {
        response.writeHead(500).end(JSON.stringify({ message: error.message }));
      }
    });
    await new Promise((resolve) => { this.server.listen(port, '127.0.0.1', resolve); });
    return `http://127.0.0.1:${this.server.address().port}`;
  }

  close() { return new Promise((resolve) => { this.server.close(resolve); }); }
}
