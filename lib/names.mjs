// The strict shapes that names, folders and topics must have. Anything that
// travels from one person's AI to another's has to fit one of these.
// No Node-only imports here: the page loads this file too.

export const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/;
export const FOLDER = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
export const TOPIC = /^[a-z0-9]+(?:-[a-z0-9]+){0,5}$/;
export const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
export const SHA = /^[0-9a-f]{40}$/;
export const TIME = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;

export function isNumber(value) {
  return Number.isInteger(value) && value > 0 && value < 1e9;
}

export function isTopic(value) {
  return typeof value === 'string' && value.length <= 40 && TOPIC.test(value);
}
