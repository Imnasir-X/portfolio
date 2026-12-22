// Run from the repo root:
//   npm run build     writes the site to the repo root, which is what GitHub Pages and Vercel serve
//   npm run preview   writes it to preview/, with the Research & essays layout shown while nothing is written
import { build } from 'esbuild';
import { marked } from 'marked';
import { cpSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'fs';

process.chdir(import.meta.dirname);

const preview = process.argv.includes('--preview'), D = preview ? '../preview' : '..';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Every .md file in writing/ becomes one paper on the wire and one reading page. Files that start with _ are skipped.
const pieces = readdirSync('writing').filter(f => f.endsWith('.md') && !/^[_R]/.test(f)).map(f => {
  const m = readFileSync(`writing/${f}`, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw Error(`writing/${f} has no header. Copy the top of writing/_template.md.`);
  const head = Object.fromEntries(m[1].split(/\r?\n/).filter(Boolean).map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  for (const k of ['title', 'kind', 'date', 'line']) if (!head[k]) throw Error(`writing/${f} needs "${k}" in its header`);
  if (!/^\d{4}-\d\d-\d\d$/.test(head.date)) throw Error(`writing/${f}: write the date like 2027-01-15`);
  if (!['research', 'essay'].includes(head.kind)) throw Error(`writing/${f}: kind is research or essay`);
  return { ...head, slug: f.slice(0, -3), html: marked.parse(m[2]), day: new Date(head.date + 'T00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) };
}).sort((a, b) => b.date.localeCompare(a.date));

const papers = pieces.length ? `<section id="writing" data-stop data-name="Research &amp; essays" aria-labelledby="h-wri">
    <h2 id="h-wri" class="painted">Research &amp; essays</h2>
    <div class="dado wide"><ul class="more">${pieces.slice(0, 6).map(p => `
      <li><a href="writing/${p.slug}.html">${esc(p.title)}</a> <span>${p.kind === 'essay' ? 'Essay' : 'Research'}, ${p.day}. ${esc(p.line)}</span></li>`).join('')}
    </ul></div>
  </section>` : preview ? `<section id="writing" data-stop data-name="Research &amp; essays" aria-labelledby="h-wri">
    <h2 id="h-wri" class="painted">Research &amp; essays</h2>
    <div class="dado">
      <p class="lead"><mark>Layout only.</mark> This stop stays off the public site until a first piece is written.</p>
      <div class="side"><p>Each paper on the wire is one piece. It shows the title, the date and one line on what you found. A press opens the full text on a plain reading page.</p></div>
    </div>
  </section>` : '';

rmSync(`${D}/writing`, { recursive: true, force: true }); mkdirSync(`${D}/writing`, { recursive: true });
await build({
  entryPoints: ['src/app.js'], absWorkingDir: import.meta.dirname, bundle: true, minify: true, format: 'esm', target: 'es2022', outdir: D, splitting: true, chunkNames: '[name]', legalComments: 'none', loader: { '.json': 'json' },
  define: {
    WALL: '"assets/wall.webp"', PHOTO: '"assets/nasir.webp"',
    PIECES: JSON.stringify(pieces.map(({ title, kind, day, line, slug }) => ({ title, kind, day, line, href: `writing/${slug}.html` }))),
  },
});
let h = readFileSync('index.html', 'utf8').replace('<!--writing-->\n\n', papers ? papers.replace(/^/, '  ') + '\n\n' : '');

cpSync('style.css', `${D}/style.css`); if (preview) cpSync('../assets', `${D}/assets`, { recursive: true });
const page = readFileSync('writing/_page.html', 'utf8');
for (const p of pieces) writeFileSync(`${D}/writing/${p.slug}.html`, page.replace(/\{\{(\w+)\}\}/g, (_, k) => k === 'body' ? p.html : k === 'label' ? (p.kind === 'essay' ? 'Essay' : 'Research') : esc(p[k])));
if (!pieces.length) rmSync(`${D}/writing`, { recursive: true });
writeFileSync(`${D}/index.html`, h);
console.log(`${preview ? 'preview/' : 'site'} built: ${pieces.length} pieces of writing`);
