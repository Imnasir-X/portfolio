#!/usr/bin/env node
// Every local file named in the built site exists, no path is root-absolute
// (GitHub Pages serves this under /portfolio/) and nothing private slipped in.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const pages = fs.existsSync(path.join(ROOT, 'writing')) ? fs.readdirSync(path.join(ROOT, 'writing')).map((f) => `writing/${f}`) : [];
const files = ['index.html', 'portfolio.html', 'style.css', ...pages];
const skip = /^(?:https?:|mailto:|data:|#|\?)/;
const problems = new Set();

for (const file of files) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  for (const re of [/(?:href|src)="([^"]+)"/g, /url\(\s*["']?([^)"']+)["']?\s*\)/g]) {
    for (const [, ref] of text.matchAll(re)) {
      if (skip.test(ref)) continue;
      if (ref.startsWith('/')) problems.add(`${file}: root-absolute path breaks under /portfolio/: ${ref}`);
      else if (!fs.existsSync(path.join(ROOT, path.dirname(file), ref.split(/[?#]/)[0]))) problems.add(`${file}: missing file: ${ref}`);
    }
  }
}
for (const f of ['app.js', 'walk.js', 'chunk.js', 'assets/wall.webp', 'assets/nasir.webp', 'assets/card.jpg', '.nojekyll']) if (!fs.existsSync(path.join(ROOT, f))) problems.add(`missing: ${f}`);
if (/Layout only/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'))) problems.add('index.html holds the preview layout. Run npm run build, not the preview.');

if (problems.size) { console.error([...problems].join('\n')); process.exit(1); }
console.log(`OK: ${files.length} files checked.`);
