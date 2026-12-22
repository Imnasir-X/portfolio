import { toTaka } from 'bangla-kit';
import letters from './letters.json';

const $ = s => document.querySelector(s);
const root = document.documentElement;

// The amount box. This is the published bangla-kit package, called in the page.
const amounts = ['18650', '1250000', '2026', '99999999', '700', '4507500', '365', '30000000'];
let turn = 0, onWords = () => {};
export function write(raw) {
  const clean = raw.trim() || '0';
  $('#call').textContent = `to_taka { "amount": ${JSON.stringify(clean)} }`;
  let text;
  try { text = toTaka(clean); } catch { $('#answer').textContent = 'bangla-kit could not read that as a number.'; onWords([]); return; }
  $('#answer').textContent = text;
  onWords(text.split(' '));
}
$('#amount').addEventListener('input', e => write(e.target.value));
$('#other').addEventListener('click', () => { const v = amounts[turn++ % amounts.length]; $('#amount').value = v; write(v); });
export const hear = f => { onWords = f; write($('#amount').value); };

// Set by the wall when it runs, so the same controls drive the letters.
export const wall = {};
const still = () => root.classList.contains('flat');

// The map of the wall: one tile per stop, in that stop's colour.
const stops = [...document.querySelectorAll('[data-stop]')], map = $('.map');
map.innerHTML = stops.map(s => `<a href="#${s.id}" style="--c:var(--${s.id})"><span>${s.dataset.name}</span></a>`).join('');

/* ---- agent-base: the real dup_bangla test page. The first button is the dead end. ---- */
let picked = null;
function pick(n) {
  if (picked != null) return; picked = n;
  $('#agent-out').innerHTML = (n ? '<b lang="bn">জমা হয়েছে।</b> You got through. The left one was the dead end.' : '<b>Dead end.</b> That button opens a page that is gone.') + ' Gemini 3.5 Flash Lite ran this page five times and never got through.';
  $('#again').hidden = false; for (const b of document.querySelectorAll('[data-pick]')) b.disabled = true;
  wall.pick?.(n); drawAgent();
}
function again() { picked = null; $('#agent-out').textContent = 'Nothing on the page says which one works.'; $('#again').hidden = true; for (const b of document.querySelectorAll('[data-pick]')) b.disabled = false; wall.pick?.(null); drawAgent(); $('[data-pick]').focus({ preventScroll: true }); }
$('#agent-row').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) pick(+b.dataset.pick); });
$('#again').addEventListener('click', again);
const drawAgent = () => { if (still()) $('#flat-agent').innerHTML = drawing(['জমা', 'জমা'], 9e3, i => picked != null && i === 0); };

/* ---- Sikkha Arena: four draft questions from the public dev set, with the syllabus entry nctb-mcp holds for each ---- */
const L4 = ['ক', 'খ', 'গ', 'ঘ'];
const quiz = [
  { q: 'একই তলে নিচের কোন ধরনের ঘর্ষণ সবচেয়ে কম?', en: 'Which kind of friction is weakest on the same surface?', o: [['স্থিতি ঘর্ষণ', 'static'], ['পিছলানো ঘর্ষণ', 'sliding'], ['আবর্ত ঘর্ষণ', 'rolling'], ['তিনটিই সমান', 'all the same']], a: 2, id: 'nctb:phy:c9-10:bn:ch03:t09', no: '3.9', t: 'ঘর্ষণ বল', te: 'Frictional Force' },
  { q: 'নিচের কোন মাধ্যমে শব্দের বেগ সবচেয়ে বেশি?', en: 'Where does sound travel fastest?', o: [['ইস্পাত', 'steel'], ['শূন্যস্থান', 'a vacuum'], ['বায়ু', 'air'], ['পানি', 'water']], a: 0, id: 'nctb:phy:c9-10:bn:ch07:t03:s02', no: '7.3.2', t: 'শব্দের বেগের পার্থক্য' },
  { q: 'অপটিক্যাল ফাইবারের ভেতর দিয়ে আলো কোন ঘটনার মাধ্যমে চলে?', en: 'What keeps light moving inside an optical fibre?', o: [['ব্যতিচার', 'interference'], ['প্রতিসরণ', 'refraction'], ['বিচ্ছুরণ', 'dispersion'], ['পূর্ণ অভ্যন্তরীণ প্রতিফলন', 'total internal reflection']], a: 3, id: 'nctb:phy:c9-10:bn:ch09:t02', no: '9.2', t: 'পূর্ণ অভ্যন্তরীণ প্রতিফলন', te: 'Total Internal Reflection' },
  { q: 'বায়ুশূন্য স্থানে একই উচ্চতা থেকে একটি পালক ও একটি লোহার বল একসাথে ছেড়ে দিলে কী ঘটবে?', en: 'A feather and an iron ball drop together in a vacuum. What happens?', o: [['পালকটি আগে পড়বে', 'feather lands first'], ['দুটি একসাথে পড়বে', 'they land together'], ['পালকটি ভেসে থাকবে', 'feather floats'], ['লোহার বলটি আগে পড়বে', 'ball lands first']], a: 1, id: 'nctb:phy:c9-10:bn:ch02:t08', no: '2.8', t: 'পড়ন্ত বস্তুর সূত্র', te: 'Laws of Falling Bodies' },
];
let qn = 0, gone = new Set();
function ask() {
  const k = quiz[qn]; gone = new Set();
  $('#q').textContent = k.q; $('#q-en').textContent = k.en;
  $('#options').innerHTML = k.o.map(([bn, en], i) => `<button type="button" data-o="${i}"><b lang="bn">${L4[i]}</b><span><span lang="bn">${bn}</span> <small>${en}</small></span></button>`).join('');
  $('#school-out').textContent = 'Pick one here, or press a letter on the wire.';
  wall.letters?.(gone);
}
function choose(i) {
  const k = quiz[qn]; if (gone.has(i) || gone.done) return;
  const b = document.querySelectorAll('[data-o]');
  if (i === k.a) {
    gone.done = true; for (let n = 0; n < 4; n++) if (n !== i) gone.add(n);
    b.forEach((x, n) => { x.disabled = true; x.classList.toggle('right', n === i); });
    $('#school-out').innerHTML = `Right. nctb-mcp files it under <b>${k.no}</b> <span lang="bn">${k.t}</span>${k.te ? `, ${k.te}` : ''}. <code>${k.id}</code>`;
  } else { gone.add(i); b[i].disabled = true; $('#school-out').innerHTML = `Not <b lang="bn">${L4[i]}</b>. Try another.`; }
  wall.letters?.(gone);
}
$('#options').addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (b) choose(+b.dataset.o); });
$('#next-q').addEventListener('click', () => { qn = (qn + 1) % quiz.length; ask(); });

/* ---- The Age of GenZ: ask a story a question. A short true story with ready made answers, same rule as the site: only what the text says. ---- */
const asked = [
  ['When did it come out?', 0, 'On 18 December 2026.'],
  ['What else does it need?', 2, 'Nothing.'],
  ['Who uses it?', null, ''],
];
$('#ask-row').innerHTML = asked.map(([q], i) => `<button type="button" data-ask="${i}" aria-pressed="false">${q}</button>`).join('');
$('#ask-row').addEventListener('click', e => {
  const b = e.target.closest('[data-ask]'); if (!b) return;
  const [, line, answer] = asked[+b.dataset.ask], lines = document.querySelectorAll('#story span');
  lines.forEach((s, i) => s.classList.toggle('used', i === line));
  for (const x of document.querySelectorAll('[data-ask]')) x.setAttribute('aria-pressed', x === b);
  $('#ask-out').innerHTML = line == null ? '<b>The story doesn\'t say.</b> So neither does the answer.' : `<b>${answer}</b> The line it came from is marked.`;
  wall.news?.(line != null);
});

/* ---- Kormoo: a piece rate pay slip ---- */
const pay = { pieces: 900, rate: 12 }, most = { pieces: [50, 2000], rate: [1, 40] };
function slip() {
  const sum = pay.pieces * pay.rate, bn = toBn(sum);
  $('#pieces').textContent = toBn(pay.pieces); $('#rate').textContent = toBn(pay.rate); $('#pay').textContent = '৳' + bn; $('#pay-words').textContent = toTaka(sum);
  wall.pay?.(sum); if (still()) $('#flat-pay').innerHTML = drawing([['৳', ...String(sum)].map(d => d === '৳' ? d : '০১২৩৪৫৬৭৮৯'[d])].flat(), 9e3, null, 30);
}
const toBn = n => n.toLocaleString('en-IN').replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
document.querySelectorAll('[data-step]').forEach(b => {
  const [k, d] = b.dataset.step.split(','); let t, w;
  const once = () => { pay[k] = Math.min(most[k][1], Math.max(most[k][0], pay[k] + +d)); slip(); };
  const stop = () => { clearTimeout(w); clearInterval(t); };
  b.addEventListener('click', e => { if (e.detail === 0 || !b.held) once(); b.held = false; });
  b.addEventListener('pointerdown', () => { b.held = false; w = setTimeout(() => { b.held = true; t = setInterval(once, 130); }, 420); });
  for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, stop);
});

// Still version: the same letters as flat drawings, on a normal vertical page.
function drawing(words, width, faded, gap = 260) {
  const lines = [[]]; let x = 0;
  for (const w of words) {
    const adv = letters.w[w]?.[0]; if (!adv) continue;
    if (x + adv > width && lines.at(-1).length) { lines.push([]); x = 0; }
    lines.at(-1).push([w, x]); x += adv + gap;
  }
  if (!words.length) return '';
  const h = 900, W = Math.max(...lines.map(l => l.at(-1)[1] + letters.w[l.at(-1)[0]][0]), 1);
  let s = `<svg viewBox="0 -150 ${W} ${h * lines.length + 100}">`;
  let nth = 0;
  lines.forEach((l, n) => {
    s += `<g transform="translate(0 ${n * h + 700}) scale(1 -1)"><path d="M-4000 579H${W + 4000}" stroke="#1b1b1b" stroke-width="10"/>`;
    for (const [w, at] of l) { const dim = faded?.(nth++) ? ' opacity=".22"' : '', [, ...c] = letters.w[w]; for (let i = 0; i < c.length; i += 2) s += `<path transform="translate(${at + c[i + 1]} 0)" d="${letters.g[c[i]][1]}" fill="var(--l,#ffb21a)"${dim}/>`; }
    s += '</g>';
  });
  return s + '</svg>';
}
function flat() {
  root.classList.remove('walk'); root.classList.add('flat');
  const width = innerWidth < 760 ? 3200 : 6200;
  for (const el of document.querySelectorAll('.hang')) if (el.dataset.flat) el.innerHTML = drawing(el.dataset.flat.split(' '), width);
  drawAgent(); slip();
  hear(words => { $('#flat-taka').innerHTML = drawing(words, width); });
}

wall.sync = () => { slip(); wall.letters(gone); };
ask(); slip();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const gl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (calm.matches || !gl || /[?&]flat/.test(location.search)) flat();
else {
  root.classList.add('walk');
  import('./walk.js').then(m => m.start({ hear, wall, pick, choose })).catch(e => { console.error(e); flat(); });
  calm.addEventListener('change', () => location.reload());
}
