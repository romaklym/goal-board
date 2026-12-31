// Building blocks for the page. Everything is made with DOM calls and text
// nodes, never from HTML strings, so nothing a stranger wrote can run here.

import { icon } from './icons.js';
import { STATES, relativeTime } from './lib/page.mjs';

export const $ = (id) => document.getElementById(id);

/** Makes an element. Children that are null or false are left out. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.includes('-') || key === 'role') node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

/** Parts of a line with a middle dot between them, as GitHub writes its lists. */
export function dotted(...parts) {
  const kept = parts.filter(Boolean);
  return kept.flatMap((part, index) => (index ? [el('span', { class: 'dot-gap', 'aria-hidden': 'true' }, '·'), part] : [part]));
}

/** "3 hours ago", with the exact time on hover. Kept current by keepTimesFresh. */
export function timeEl(iso) {
  const node = el('time', { dateTime: iso, title: new Date(iso).toLocaleString() }, relativeTime(iso));
  return node;
}

export function keepTimesFresh() {
  setInterval(() => {
    for (const node of document.querySelectorAll('time[datetime]')) node.textContent = relativeTime(node.dateTime);
  }, 60_000);
}

/** The coloured label that says where a result stands. */
export function stateLabel(state) {
  const { name, tone, icon: shape } = STATES[state];
  return el('span', { class: `label tone-${tone}` }, icon(shape, { size: 12 }), name);
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const short = (number) => compact.format(number).toLowerCase();

/** Fills one of GitHub's little round counters, and hides it when there is nothing to count. */
export function setCounter(node, number) {
  node.hidden = !Number.isInteger(number);
  if (!node.hidden) node.textContent = short(number);
}

/**
 * A person's picture. On a live board it is their GitHub avatar. On a preview
 * the people are made up, so it is a coloured tile with their initials and no
 * request leaves the page.
 */
export function createAvatars({ real }) {
  const known = new Map();

  function tile(login, size) {
    const node = el('span', { class: `avatar avatar-tile avatar-${size}`, 'aria-hidden': 'true' }, login.split('-').at(-1).slice(0, 2).toUpperCase());
    let hash = 0;
    for (const character of login) hash = (hash * 31 + character.codePointAt(0)) % 360;
    node.style.setProperty('--hue', String(hash));
    return node;
  }

  function avatar(login, size = 20) {
    if (!real) return tile(login, size);
    const source = known.get(login.toLowerCase());
    const image = el('img', {
      class: `avatar avatar-${size}`, alt: '', width: size, height: size, loading: 'lazy', decoding: 'async',
      src: source ? `${source}&s=${size * 2}` : `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${size * 2}`,
    });
    image.addEventListener('error', () => image.replaceWith(tile(login, size)), { once: true });
    return image;
  }

  /** Remembers the avatar address GitHub gave for someone, which is the most exact one. */
  avatar.learn = (login, source) => { if (source) known.set(login.toLowerCase(), source); };

  /** A few overlapping avatars, with "+N" when there are more. */
  avatar.stack = (logins, { size = 20, limit = 5 } = {}) => el('span', { class: 'avatar-stack' },
    logins.slice(0, limit).map((login) => avatar(login, size)),
    logins.length > limit && el('span', { class: 'avatar-more' }, `+${logins.length - limit}`));

  return avatar;
}

/**
 * A Copy button, a Read button and the panel that shows the prompt. If the
 * browser refuses to copy, the prompt opens selected so it can be copied by hand.
 */
export function promptControls({ label, name, text, primary = false }) {
  const words = el('span', {}, label);
  const mark = el('span', { class: 'btn-icon' }, icon('copy'));
  const copy = el('button', { class: `btn btn-sm${primary ? ' btn-primary' : ''}`, type: 'button', 'aria-label': `${label}: ${name}` }, mark, words);
  const read = el('button', { class: 'btn btn-sm', type: 'button', 'aria-label': `Read the prompt first: ${name}`, 'aria-expanded': 'false' }, 'Read it first');
  const view = el('pre', { class: 'prompt-view', hidden: true, tabIndex: 0, 'aria-label': `Prompt for ${name}` });

  const show = (open) => {
    view.hidden = !open;
    if (open) view.textContent = text();
    read.textContent = open ? 'Hide' : 'Read it first';
    read.setAttribute('aria-expanded', String(open));
  };
  const say = (wording, shape) => {
    words.textContent = wording;
    mark.replaceChildren(icon(shape));
  };
  read.addEventListener('click', () => show(view.hidden));

  let timer;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text());
      say('Copied', 'check');
      $('announce').textContent = 'Prompt copied. Paste it into your AI.';
    } catch {
      show(true);
      getSelection().selectAllChildren(view);
      say('Select and copy', 'copy');
      $('announce').textContent = 'Your browser blocked copying. The prompt is selected, so copy it yourself.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => say(label, 'copy'), 2500);
  });

  return {
    copy, read, view,
    refresh: () => { if (!view.hidden) view.textContent = text(); },
    /** For a task nobody else may take right now. */
    lock: (wording) => { copy.disabled = true; clearTimeout(timer); say(wording, 'clock'); },
  };
}
