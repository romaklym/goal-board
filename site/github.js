// Reads a public repository straight from GitHub's API in the visitor's
// browser. Nobody signs in, so GitHub allows each visitor 60 requests an hour.
// Answers are kept in the browser for a few minutes, and when the limit is
// reached the page keeps showing what it has instead of breaking.

const API = 'https://api.github.com/repos/';
const MAX_STORED = 400_000;
const DEFAULT_PAUSE = 15 * 60_000;

/**
 * storage is the browser's localStorage, or anything with getItem and setItem.
 * Every answer goes through `trim` before it is kept or returned, so only
 * values the page has checked are ever stored.
 */
export function createGithub({ repo, fetch = globalThis.fetch, storage = null, now = Date.now }) {
  // The number names the shape of what is kept. Raise it when a trim changes.
  const prefix = `goal-board:1:${repo}:`;
  let paused = Number(read('paused')?.until) || 0;
  const usable = (kept) => Boolean(kept) && Number.isFinite(kept.at) && kept.at <= now() + 60_000 && 'data' in kept;

  function read(key) {
    try {
      return JSON.parse(storage?.getItem(prefix + key) ?? 'null');
    } catch {
      return null;
    }
  }

  function write(key, value) {
    try {
      const text = JSON.stringify(value);
      if (text.length <= MAX_STORED) storage?.setItem(prefix + key, text);
    } catch {
      // A full or blocked store only means the next visit starts cold.
    }
  }

  function pause(until) {
    paused = Math.max(paused, until);
    write('paused', { until: paused });
  }

  /**
   * Returns { data, at, stale, limited }. `at` is when GitHub gave the answer.
   * stale means GitHub could not be asked just now; limited says the hourly
   * limit is the reason. With nothing kept to fall back on, it throws.
   */
  async function get(path, { trim = (value) => value, fresh = 120_000 } = {}) {
    const kept = read(path);
    const have = usable(kept);
    if (have && now() - kept.at < fresh) return { data: kept.data, at: kept.at, stale: false, limited: false };
    const fallBack = (limited, reason) => {
      if (have) return { data: kept.data, at: kept.at, stale: true, limited };
      throw Object.assign(new Error(reason), { limited, until: limited ? paused : null });
    };
    if (now() < paused) return fallBack(true, 'limit');

    let response;
    try {
      response = await fetch(API + repo + path, { headers: { accept: 'application/vnd.github+json' } });
    } catch {
      return fallBack(false, 'offline');
    }
    const header = (name) => {
      const value = response.headers.get(name);
      return value === null || value === '' ? NaN : Number(value);
    };
    const remaining = header('x-ratelimit-remaining');
    const reset = header('x-ratelimit-reset') * 1000;
    const retry = header('retry-after') * 1000;

    if (response.status === 429 || (response.status === 403 && (remaining === 0 || retry > 0))) {
      pause(retry > 0 ? now() + retry : reset > now() ? reset : now() + DEFAULT_PAUSE);
      return fallBack(true, 'limit');
    }
    if (response.status === 404) throw Object.assign(new Error('missing'), { limited: false, until: null });
    if (!response.ok) return fallBack(false, `GitHub returned ${response.status}`);

    // Stop a little before the limit, so a reload still has something left.
    if (remaining <= 3 && reset > now()) pause(reset);
    let data;
    try {
      data = trim(await response.json());
    } catch {
      return fallBack(false, 'unreadable');
    }
    write(path, { at: now(), data });
    return { data, at: now(), stale: false, limited: false };
  }

  /** What an earlier visit kept for this path, however old, without asking GitHub. */
  function peek(path) {
    const kept = read(path);
    return usable(kept) ? { data: kept.data, at: kept.at } : null;
  }

  return { get, peek, pausedUntil: () => (paused > now() ? paused : 0) };
}
