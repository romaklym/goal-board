// Serves the built page at http://localhost:4173 for a look before publishing.
//
//   npm run preview                         made-up people and activity
//   npm run preview -- owner/name           the same, with links to your repository
//   npm run preview -- owner/name --live    the real board, read live from GitHub

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { build } from './build.mjs';

const args = process.argv.slice(2);
const live = args.includes('--live');
const repo = args.find((arg) => !arg.startsWith('--'));
if (live && !repo) {
  console.error('Name the repository to read: npm run preview -- owner/name --live');
  process.exit(1);
}
const out = await build({ repo, sample: !live });
const port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };

createServer(async (request, response) => {
  const path = normalize(new URL(request.url, 'http://localhost').pathname);
  try {
    const file = join(out, path === '/' ? 'index.html' : path);
    const content = await readFile(file);
    response.writeHead(200, { 'content-type': `${types[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' });
    response.end(content);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
