/** Fills {placeholders}. Fails loudly rather than copying a broken prompt. */
export function fill(template, values) {
  return template.replace(/\{([a-z_]+)\}/g, (whole, name) => {
    if (values[name] === undefined || values[name] === null) throw new Error(`The prompt needs a value for ${whole}.`);
    return String(values[name]);
  }).trim();
}
