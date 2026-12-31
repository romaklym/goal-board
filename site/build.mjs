// Builds the page into dist/. On GitHub it points at the real board and shows
// live data. Anywhere else it shows made-up activity, so it can be previewed.

import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sampleBoard } from './sample.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = `${root}dist`;
const exists = (path) => stat(root + path).then(() => true, () => false);
const escape = (text) => text.replace(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);

export async function build({
  repo = process.env.GITHUB_REPOSITORY,
  commit = process.env.GITHUB_SHA ?? 'main',
  sample = !repo,
} = {}) {
  const real = Boolean(repo);
  repo ||= 'example/board';
  const goal = JSON.parse(await readFile(`${root}goal.json`, 'utf8'));

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const file of ['style.css', 'app.js', 'ui.js', 'icons.js', 'github.js']) await cp(`${root}site/${file}`, `${out}/${file}`);
  await cp(`${root}lib`, `${out}/lib`, { recursive: true });
  await cp(`${root}goal.json`, `${out}/goal.json`);

  // The goal's name goes into the page itself, so link previews show it.
  const page = await readFile(`${root}site/index.html`, 'utf8');
  await writeFile(`${out}/index.html`, page.replaceAll('{{title}}', escape(goal.title)).replaceAll('{{summary}}', escape(goal.summary)));

  // With a verify/view.mjs the page re-checks the best result and draws it.
  const view = await exists('verify/check.mjs') && await exists('verify/view.mjs');
  if (view) {
    await mkdir(`${out}/verify`);
    for (const file of ['check.mjs', 'view.mjs']) await cp(`${root}verify/${file}`, `${out}/verify/${file}`);
    if (await exists('work/example/submission.json')) await cp(`${root}work/example/submission.json`, `${out}/start.json`);
  }

  const prompts = {};
  for (const file of await readdir(`${root}prompts`)) {
    prompts[file.replace(/\.txt$/, '')] = await readFile(`${root}prompts/${file}`, 'utf8');
  }
  await writeFile(`${out}/prompts.json`, JSON.stringify(prompts));
  await writeFile(`${out}/config.json`, JSON.stringify({ repo, commit, sample, real, view, built: new Date().toISOString() }));

  if (sample) {
    const { board, files } = await sampleBoard({ root, goal, repo });
    await writeFile(`${out}/sample.json`, JSON.stringify(board));
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(`${out}/sample/${path}`), { recursive: true });
      await writeFile(`${out}/sample/${path}`, text);
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Built ${await build()}`);
}
