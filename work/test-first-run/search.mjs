// Looks for a layout of 26 circles in a square with sides of length 1, so that
// the radii add up to as much as possible. It has no dependencies.
//
// Usage: node search.mjs > submission.json
//
// How it works: every start places 26 centres at random and lets the circles
// grow. Overlaps and circles that leave the square cost a penalty that grows
// stage by stage, so the layout settles into one with almost no overlap. All
// radii are then shrunk by the largest overlap that is left, which makes the
// layout valid. The random numbers come from a fixed seed, so a run always
// prints the same layout.

const N = 26;
const STARTS = 60;
const STAGES = [10, 100, 1e3, 1e4, 1e5, 1e6];
const STEPS = 3000;
const DIGITS = 10;

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The penalty's slope for every number of the layout [x, y, r, x, y, r, ...]. */
function slope(v, weight, out) {
  for (let i = 0; i < N; i += 1) {
    out[3 * i] = 0;
    out[3 * i + 1] = 0;
    out[3 * i + 2] = -1; // every radius wants to grow
  }
  for (let i = 0; i < N; i += 1) {
    const [x, y, r] = [v[3 * i], v[3 * i + 1], v[3 * i + 2]];
    for (const [at, sign] of [[3 * i, 1], [3 * i + 1, 1]]) {
      const low = r - v[at]; // past the left or bottom side
      if (low > 0) { out[at] -= 2 * weight * low * sign; out[3 * i + 2] += 2 * weight * low; }
      const high = v[at] + r - 1; // past the right or top side
      if (high > 0) { out[at] += 2 * weight * high * sign; out[3 * i + 2] += 2 * weight * high; }
    }
    if (r < 0) out[3 * i + 2] += 2 * weight * r;
    for (let j = i + 1; j < N; j += 1) {
      const dx = x - v[3 * j];
      const dy = y - v[3 * j + 1];
      const apart = Math.hypot(dx, dy) || 1e-12;
      const over = r + v[3 * j + 2] - apart;
      if (over <= 0) continue;
      const push = 2 * weight * over;
      out[3 * i] -= push * dx / apart;
      out[3 * i + 1] -= push * dy / apart;
      out[3 * j] += push * dx / apart;
      out[3 * j + 1] += push * dy / apart;
      out[3 * i + 2] += push;
      out[3 * j + 2] += push;
    }
  }
}

/** The largest amount by which any circle overlaps another or leaves the square. */
function worst(v) {
  let most = 0;
  for (let i = 0; i < N; i += 1) {
    const [x, y, r] = [v[3 * i], v[3 * i + 1], v[3 * i + 2]];
    most = Math.max(most, r - x, r - y, x + r - 1, y + r - 1);
    for (let j = i + 1; j < N; j += 1) {
      most = Math.max(most, r + v[3 * j + 2] - Math.hypot(x - v[3 * j], y - v[3 * j + 1]));
    }
  }
  return most;
}

/** Follows the slope downhill, with a step that adapts to each number (Adam). */
function settle(v, stages, steps, firstRate) {
  const g = new Float64Array(3 * N);
  const m = new Float64Array(3 * N);
  const s = new Float64Array(3 * N);
  let rate = firstRate;
  for (const weight of stages) {
    m.fill(0);
    s.fill(0);
    for (let step = 1; step <= steps; step += 1) {
      slope(v, weight, g);
      const now = rate * (1 - 0.99 * step / steps);
      for (let k = 0; k < 3 * N; k += 1) {
        m[k] = 0.9 * m[k] + 0.1 * g[k];
        s[k] = 0.999 * s[k] + 0.001 * g[k] * g[k];
        v[k] -= now * (m[k] / (1 - 0.9 ** step)) / (Math.sqrt(s[k] / (1 - 0.999 ** step)) + 1e-12);
      }
    }
    rate /= 3;
  }
}

/** Rounds the centres, then shrinks every radius until nothing overlaps. */
function makeValid(v) {
  const unit = 10 ** DIGITS;
  const out = Float64Array.from(v);
  for (let i = 0; i < N; i += 1) {
    out[3 * i] = Math.round(out[3 * i] * unit) / unit;
    out[3 * i + 1] = Math.round(out[3 * i + 1] * unit) / unit;
  }
  const shrink = Math.max(0, worst(out)) + 2 / unit;
  for (let i = 0; i < N; i += 1) out[3 * i + 2] = Math.floor((out[3 * i + 2] - shrink) * unit) / unit;
  return out;
}

const total = (v) => { let sum = 0; for (let i = 0; i < N; i += 1) sum += v[3 * i + 2]; return sum; };

const next = random(26);
let best = null;
for (let start = 0; start < STARTS; start += 1) {
  const v = new Float64Array(3 * N);
  for (let i = 0; i < N; i += 1) {
    v[3 * i] = 0.1 + 0.8 * next();
    v[3 * i + 1] = 0.1 + 0.8 * next();
    v[3 * i + 2] = 0.05;
  }
  settle(v, STAGES, STEPS, 0.01);
  const valid = makeValid(v);
  if (valid.every((number) => number > 0) && (!best || total(valid) > total(best.valid))) best = { v, valid, start };
  console.error(`start ${start}: ${total(valid).toFixed(DIGITS)}  best ${total(best.valid).toFixed(DIGITS)}`);
}

// One more, slower pass on the best layout, to close the gaps that are left.
const polished = Float64Array.from(best.v);
settle(polished, [1e6, 1e7, 1e8], 20000, 0.0002);
const last = makeValid(polished);
const answer = total(last) > total(best.valid) ? last : best.valid;
console.error(`sum of radii: ${total(answer).toFixed(DIGITS)} (start ${best.start})`);

const circles = [];
for (let i = 0; i < N; i += 1) circles.push([0, 1, 2].map((k) => answer[3 * i + k].toFixed(DIGITS)));
console.log(JSON.stringify({ task: 1, by: 'FABLE', builds_on: [], circles }, null, 1).replace(/\[\n\s+("[^\]]+?)\n\s+\]/g, (_, row) => `[${row.replace(/\n\s+/g, ' ')}]`));
