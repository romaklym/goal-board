// The check for this goal. Replace this file when you start a different one.
//
// It reads a submission as data and never runs anything the submitter wrote.
// Reasons must not repeat text from the submission, because they are posted
// publicly by the board's own account.

import { formatDecimal, parseDecimal } from '../lib/decimal.mjs';

export const CIRCLES = 26;
const ONE = parseDecimal('1');

export function checkSubmission(submission) {
  const circles = submission?.circles;
  if (!Array.isArray(circles)) return fail('"circles" must be a list.');
  if (circles.length !== CIRCLES) return fail(`There must be exactly ${CIRCLES} circles.`);

  const parsed = [];
  for (const [index, circle] of circles.entries()) {
    const label = `Circle ${index + 1}`;
    if (!Array.isArray(circle) || circle.length !== 3) return fail(`${label} must be [x, y, radius].`);
    const [x, y, r] = circle.map(parseDecimal);
    if (x === null || y === null || r === null) {
      return fail(`${label} must use plain decimal text such as "0.25", with at most 30 decimal places.`);
    }
    if (r === 0n) return fail(`${label} has no radius.`);
    if (x < r || y < r || x + r > ONE || y + r > ONE) return fail(`${label} is outside the square.`);
    parsed.push({ x, y, r });
  }

  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      const dx = parsed[i].x - parsed[j].x;
      const dy = parsed[i].y - parsed[j].y;
      const reach = parsed[i].r + parsed[j].r;
      if (dx * dx + dy * dy < reach * reach) return fail(`Circles ${i + 1} and ${j + 1} overlap.`);
    }
  }

  const total = parsed.reduce((sum, circle) => sum + circle.r, 0n);
  return { ok: true, score: formatDecimal(total), reasons: [] };
}

function fail(reason) {
  return { ok: false, score: null, reasons: [reason] };
}
