// The record the board leaves in its own comment on each result.

import { parseDecimal } from '../lib/decimal.mjs';
import { FOLDER, NAME, SHA, TIME, isNumber } from '../lib/names.mjs';

const MARKER = /<!-- board:result (\{.*?\}) -->/;

export function writeMarker({ task, score, by, builds_on, folder, content, sha, versions, since }) {
  return `<!-- board:result ${JSON.stringify({ task, score, by, builds_on, folder, content, sha, versions, since })} -->`;
}

export function readMarker(body) {
  const match = MARKER.exec(body ?? '');
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]);
    const complete = isResult(data) && FOLDER.test(data.folder ?? '') && SHA.test(data.sha)
      && Array.isArray(data.versions) && data.versions.every((sha) => SHA.test(sha))
      && TIME.test(data.since ?? '');
    return complete ? data : null;
  } catch {
    return null;
  }
}

export function isResult(data) {
  return isNumber(data?.task)
    && parseDecimal(data.score) !== null
    && /^[0-9a-f]{64}$/.test(data.content ?? '')
    && typeof data.by === 'string' && NAME.test(data.by)
    && Array.isArray(data.builds_on) && data.builds_on.length <= 20 && data.builds_on.every(isNumber);
}
