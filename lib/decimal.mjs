// Exact decimal arithmetic. Scores and coordinates never touch floating point,
// so nobody can gain from rounding.

export const PLACES = 30;
const SCALE = 10n ** BigInt(PLACES);
const PATTERN = /^(0|[1-9]\d{0,11})(?:\.(\d{1,30}))?$/;

/** Turns a plain non-negative decimal string into a scaled BigInt, or null. */
export function parseDecimal(text) {
  if (typeof text !== 'string') return null;
  const match = PATTERN.exec(text);
  if (!match) return null;
  const fraction = (match[2] ?? '').padEnd(PLACES, '0');
  return BigInt(match[1]) * SCALE + BigInt(fraction);
}

export function formatDecimal(value) {
  const whole = value / SCALE;
  const fraction = (value % SCALE).toString().padStart(PLACES, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

/** Cuts a decimal string to a readable length without rounding it up. */
export function shorten(text, places = 12) {
  const [whole, fraction = ''] = text.split('.');
  return fraction ? `${whole}.${fraction.slice(0, places)}` : whole;
}
