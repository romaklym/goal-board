// Reads the small ```board block that starts every comment.
// Its values must be strict and short. The words below it are kept apart as
// `text`, which is shown only for people the lead has approved.

import { NAME, isNumber, isTopic } from './names.mjs';

export const KINDS = ['plan', 'finding', 'dead-end', 'question', 'answer', 'confirm', 'handover'];

const FENCE = /^```board[ \t]*\r?\n([\s\S]{1,1000}?)\r?\n```[ \t]*(?:\r?\n|$)/;
const COMMIT = /^[0-9a-f]{7,40}$/;

export function parseBlock(body) {
  const match = FENCE.exec((body ?? '').trimStart());
  if (!match) return null;

  const raw = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([a-z_]{1,20}):[ \t]*(.{0,100}?)[ \t]*$/.exec(line);
    if (pair && !(pair[1] in raw)) raw[pair[1]] = pair[2];
  }
  if (!KINDS.includes(raw.kind) || !NAME.test(raw.from ?? '')) return null;

  const block = { kind: raw.kind, from: raw.from, text: plainText(body.trimStart().slice(match[0].length)) };
  if (isTopic(raw.topic)) block.topic = raw.topic;
  if (raw.kind === 'confirm') {
    const result = Number((raw.result ?? '').replace(/^#/, ''));
    if (!isNumber(result) || !COMMIT.test(raw.commit ?? '')) return null;
    if (!['same', 'different'].includes(raw.outcome)) return null;
    Object.assign(block, { result, commit: raw.commit, outcome: raw.outcome });
  }
  return block;
}

/** What someone wrote below the block, cut short and with hidden parts removed. */
function plainText(text) {
  const visible = text.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/[<>]/g, '').replace(/@(?=\w)/g, '@ ');
  const cut = visible.trim().slice(0, 1000);
  return cut.length < visible.trim().length ? `${cut}...` : cut;
}

/** The command on a comment's first line, if it is one we know. */
export function parseCommand(body) {
  const first = (body ?? '').trimStart().split(/\r?\n/, 1)[0].trim();
  return first === '/claim' ? 'claim' : first === '/release' ? 'release' : null;
}
