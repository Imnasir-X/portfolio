import * as T from 'three';
import letters from './letters.json';
import latin from './latin.json';
import { solid, paint } from './shapes.js';
import { light, dhakaMinutes } from './sun.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// One wall, painted in a new pair of colours for each stop.
const PAINT = {
  home:    { wall: 0x5aaea1, dado: 0x74200f, letter: 0xffa600, edge: 0x9c4a00, latin: 0x0f3a36, name: 'Nasir Khan' },
  work:    { wall: 0xd87a80, dado: 0x18214a, letter: 0xfff3dc, edge: 0xc99a6a, latin: 0x6a1433, name: 'bangla-kit' },
  agent:   { wall: 0xe6cd62, dado: 0x1b2c74, letter: 0x2a4fe0, edge: 0x14246a, latin: 0x7c2413, name: 'agent-base' },
  school:  { wall: 0xa698cf, dado: 0x1c3a2c, letter: 0xfffbea, edge: 0xb9b09a, latin: 0x39195a, name: 'Sikkha Arena' },
  kormoo:  { wall: 0x4f9c6d, dado: 0x40190a, letter: 0xffb52e, edge: 0x9c5a06, latin: 0x0c331f, name: 'Kormoo' },
  news:    { wall: 0xb14a68, dado: 0x1b2a33, letter: 0xfff6e2, edge: 0xc9a98a, latin: 0x3d0a20, name: 'The Age of GenZ' },
  writing: { wall: 0x7396cf, dado: 0x4a2413, letter: 0xffffff, edge: 0xcccccc, latin: 0x1f2f66, name: 'Research & essays' },
  more:    { wall: 0xe29f28, dado: 0x0e4438, letter: 0xcf2c1a, edge: 0x7d160d, latin: 0x5a2a0c, name: 'More work' },
  about:   { wall: 0xcdbf9a, dado: 0x12343b, letter: 0xd0341a, edge: 0x7c170b, latin: 0x14414a, name: 'About me' },
  contact: { wall: 0xc2502f, dado: 0x23173a, letter: 0xffd54a, edge: 0xa8700a, latin: 0x3a0f16, name: 'Write to me' },
};

export function start({ hear, wall: bus, pick, choose }) {
  const canvas = $('#wall');
  const coarse = matchMedia('(pointer:coarse)').matches;
  let tier = coarse || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2;
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 100, 9000);

  // a small bright room for reflections in the enamel
  let shine;
  {
    const room = new T.Scene(); room.background = new T.Color(0x8f9aa0);
    const slab = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    slab(0, 9, 3, 14, 5, 0xffffff, 5); slab(-9, 2, 5, 4, 9, 0xfff0d8, 2.5); slab(9, -1, 6, 3, 9, 0xd8ecff, 1.6); slab(0, -9, 2, 20, 10, 0x6a3a2a, .8); slab(-2, 4.6, 9, 15, 6.2, 0xffffff, 2.2);
    const pm = new T.PMREMGenerator(gl); shine = pm.fromScene(room, .03).texture; pm.dispose();
  }

  const key = new T.SpotLight(0xffffff, 3, 0, .3, 1, 0); key.castShadow = true;
  const sky = new T.HemisphereLight(0xffffff, 0x9a6a50, 1);
  scene.add(key, key.target, sky);

  /* ---- layout ---- */
  const sections = [...document.querySelectorAll('[data-stop]')].map(el => ({ el, id: el.id, ...PAINT[el.id] }));
  let vw, vh, D, wz, f, line, small, camX = 0, camV = 0, stops = [], total = 0;
  const top = y => vh / 2 - y;                   // css y to world y
  const onWall = (s, x) => s.x + (x - vw / 2) / f; // css x at a stop to a point on the wall

  /* ---- wall ---- */
  const tex = new T.TextureLoader().load(WALL, wake); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  const N = sections.length;
  const wallU = { uX: { value: new Float32Array(N) }, uW: { value: sections.map(s => new T.Color(s.wall)) }, uD: { value: sections.map(s => new T.Color(s.dado)) }, uLine: { value: 0 }, tW: { value: tex }, uLamp: { value: new T.Vector4() } };
  const wallMat = new T.MeshStandardMaterial({ roughness: .95, metalness: 0, bumpMap: tex, bumpScale: 2.6, envMapIntensity: .25 });
  wallMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, wallU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vP; uniform float uX[${N}]; uniform vec3 uW[${N}]; uniform vec3 uD[${N}]; uniform float uLine; uniform sampler2D tW; float gDado;`)
      .replace('#include <color_fragment>', `
      vec3 a=texture2D(tW,vP/760.).rgb, b=texture2D(tW,vP/2900.+.37).rgb;
      float wob=(a.g-.5)*10.+(b.g-.5)*16.;
      vec3 up=uW[0], dn=uD[0];
      for(int i=1;i<${N};i++){ float k=smoothstep(-.9,.9,vP.x+wob-uX[i]); up=mix(up,uW[i],k); dn=mix(dn,uD[i],k); }
      float e=vP.y-uLine+wob*.22;
      gDado=1.-smoothstep(-.8,.8,e);
      up*=.80+.34*a.g+.12*(b.g-.5);
      float drip=smoothstep(.56,.80,b.b)*smoothstep(0.,420.,e); up*=1.-.10*drip;
      up*=1.-.10*exp(-max(e,0.)/60.)*(.4+a.g);
      dn*=.84+.30*a.g; dn=mix(dn,dn*1.5+.02,smoothstep(.66,.86,a.g)*.35);
      diffuseColor.rgb=mix(up,dn,gDado);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.52,gDado);');
  };
  const wall = new T.Mesh(new T.PlaneGeometry(1, 1), wallMat); wall.receiveShadow = true; scene.add(wall);

  /* ---- letters ---- */
  const cache = new Map();
  const shapeOf = id => { if (!cache.has(id)) cache.set(id, solid(letters.g[id][1], tier > 1)); return cache.get(id); };
  const enamel = s => s.mats ??= [
    new T.MeshStandardMaterial({ color: s.letter, roughness: .24, metalness: 0, envMap: shine, envMapIntensity: .42, bumpMap: tex, bumpScale: 1.5, roughnessMap: null }),
    new T.MeshStandardMaterial({ color: s.edge, roughness: .5, metalness: 0, envMap: shine, envMapIntensity: .3 })];
  const wires = [];
  const steel = new T.MeshStandardMaterial({ color: 0x2a2d30, roughness: .42, metalness: .7, envMap: shine });
  const nailGeo = new T.CylinderGeometry(3, 3, 1, 12); nailGeo.rotateX(Math.PI / 2);
  const SEG = 150, RING = 6;
  function makeWire() {
    const g = new T.BufferGeometry(), idx = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array((SEG + 1) * RING * 3), 3).setUsage(T.DynamicDrawUsage));
    const nor = new Float32Array((SEG + 1) * RING * 3);
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < RING; j++) { const a = j / RING * Math.PI * 2; nor.set([0, Math.sin(a), Math.cos(a)], (i * RING + j) * 3); if (i < SEG) { const p = i * RING + j, q = i * RING + (j + 1) % RING; idx.push(p, p + RING, q, q, p + RING, q + RING); } }
    g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx);
    const mesh = new T.Mesh(g, steel); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    const w = { mesh, x0: 0, x1: 0, y: 0, hits: [], beads: [], pull: null, nails: [] };
    wires.push(w); return w;
  }
  const main = makeWire();
  function lift(w, x) { // how far the wire is from rest at x
    let y = 0;
    for (const h of w.hits) { const t = now - h.t; y += h.a * Math.exp(-2.7 * t) * Math.sin(34 * t - Math.abs(x - h.x) * .010 + 1.2) * Math.exp(-(((x - h.x) / 460) ** 2)); }
    if (w.pull) y += w.pull.y * Math.exp(-Math.abs(x - w.pull.x) / 240);
    if (w !== main || w.x1 - w.x0 < 1e5) { const e = Math.min(1, (x - w.x0) / 60, (w.x1 - x) / 60); y *= Math.max(0, e); }
    return y;
  }
  const pluck = (w, x, a) => { if (Math.abs(a) < .4) return; w.hits.push({ x, a: clamp(a, -46, 46), t: now }); if (w.hits.length > 7) w.hits.shift(); };

  function bead(s, id, size) {
    const m = new T.Mesh(shapeOf(id), enamel(s)); m.castShadow = m.receiveShadow = true; m.rotation.order = 'ZXY';
    scene.add(m);
    return { m, s, w: letters.g[id][0] * .001 * size, h: size, size, x: 0, tx: 0, v: 0, a: 0, av: 0, r: 0, id, free: .7 + Math.random() * .75 };
  }
  // hang words on wires: returns the target layout for a list of words
  function fit(words, width, rows, max) {
    let size = max;
    for (;;) {
      const lines = [[]]; let x = 0, ok = true;
      for (const w of words) {
        const adv = letters.w[w][0] * .001 * size;
        if (x && x + adv > width) { lines.push([]); x = 0; }
        if (adv > width) ok = false;
        lines.at(-1).push([w, x]); x += adv + size * .26;
      }
      if ((ok && lines.length <= rows) || size < 30) return { size, lines };
      size *= .965;
    }
  }

  /* ---- things painted on the wall ---- */
  for (const s of sections) {
    s.latinMesh = new T.Mesh(paint(latin.t[s.name][1]), new T.MeshStandardMaterial({ color: s.latin, roughness: .8, envMapIntensity: .2, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    s.latinMesh.receiveShadow = true; scene.add(s.latinMesh);
  }

  /* ---- palm leaves between the sun and the wall, seen only as shadows ---- */
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide });
  const frond = (() => {
    const v = [], n = 21, L = 720;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = L * t, y = -190 * t * t, len = 250 * Math.sin(Math.PI * (.16 + .8 * t)) + 30;
      for (const side of [-1, 1]) {
        const a = -.35 * t + side * (1.2 - .6 * t) + .16 * Math.sin(i * 12.9 + side * 4), ca = Math.cos(a), sa = Math.sin(a), w = 13 - 5 * t;
        v.push(x - w, y, 0, x + w, y, 0, x + ca * len, y + sa * len - 60 * t, 0);
      }
      if (i) { const u = (i - 1) / (n - 1), px = L * u, py = -190 * u * u; v.push(px, py - 4, 0, x, y - 4, 0, x, y + 4, 0, px, py - 4, 0, x, y + 4, 0, px, py + 4, 0); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); return g;
  })();
  for (const s of sections) {
    s.palm = new T.Group();
    [[0, 0, 0, 2.95, 1], [90, 120, 30, 3.5, .7]].forEach(([x, y, z, r, k]) => { const m = new T.Mesh(frond, ghost); m.position.set(x, y, z); m.rotation.z = r; m.scale.setScalar(k); m.castShadow = true; m.userData.r = r; m.frustumCulled = false; s.palm.add(m); });
    scene.add(s.palm);
  }

  /* ---- place everything for this window size ---- */
  function hangWord(s, words, wireList, xs, size) {
    s.beads = [];
    words.forEach((line, n) => { const w = wireList[n]; let i = 0;
      for (const [word, at] of line) { const c = letters.w[word]; for (let k = 1; k < c.length; k += 2) { const b = bead(s, c[k], size); b.tx = xs[n] + at + c[k + 1] * .001 * size; b.x = b.tx; b.wire = w; b.word = word; w.beads.push(b); s.beads.push(b); } }
    });
  }
  function drop(b) { scene.remove(b.m); b.wire.beads.splice(b.wire.beads.indexOf(b), 1); }
  let first = true, kitWires = [], kitWords = null;
  function layout() {
    const w0 = vw; vw = innerWidth; const box = canvas.getBoundingClientRect(); vh = Math.round(box.height) || innerHeight; small = vw < 760;
    const ratio = Math.min(devicePixelRatio || 1, tier > 1 ? 2 : tier === 1 ? 1.6 : 1);
    gl.setPixelRatio(ratio); gl.setSize(vw, vh, false);
    D = vh / 2 / Math.tan(12 * Math.PI / 180); cam.aspect = vw / vh; cam.near = D * .3; cam.far = D * 1.6; cam.updateProjectionMatrix(); cam.position.z = D;
    wz = -clamp(vh * .105, 54, 104); f = D / (D - wz);
    line = small ? vh * .5 : Math.min(vh * .665, vh - 290);
    const gap = small ? vw * .5 : vw * .32, hold = vh * .5;
    let x = 0, y = 0; stops = [];
    sections.forEach((s, i) => { s.x = x; stops.push({ x, a: y, b: y + hold }); y += hold; if (i < N - 1) { x += vw + gap; y += (vw + gap) * (small ? 1.2 : .72); } });
    total = y; document.body.style.height = `${total + vh}px`;
    sections.forEach((s, i) => { wallU.uX.value[i] = i ? onWall(s, 0) - gap * .5 / f : -1e6; });
    wallU.uLine.value = top(line) / f;
    wall.scale.set(x + vw * 5, vh * 2.2, 1); wall.position.set(x / 2, 0, wz);
    const uv = wall.geometry.attributes.uv, W = wall.scale.x / 760, H = wall.scale.y / 760; uv.setXY(0, 0, H); uv.setXY(1, W, H); uv.setXY(2, 0, 0); uv.setXY(3, W, 0); uv.needsUpdate = true;
    key.shadow.mapSize.setScalar(tier > 1 ? 2048 : tier === 1 ? 1280 : 768); key.shadow.map?.dispose(); key.shadow.map = null;
    key.shadow.radius = tier > 1 ? 3.2 : 2.2;

    const pad = Math.max(20, vw * .044);
    // latin names stand on the painted edge
    for (const s of sections) {
      const adv = latin.t[s.name][0] * .001, size = Math.min((s.id === 'home' ? (small ? .9 : .56) : small ? .74 : .33) * vw / adv, vh * (s.id === 'home' ? .24 : .15), 9e3);
      s.latinMesh.scale.set(size / f, size / f, 1); s.latinMesh.position.set(onWall(s, pad - size * .03), top(line) / f, wz + .5);
      s.latinTop = line - size * latin.cap * .001;
      s.palm.scale.setScalar(small ? .5 : clamp(vh / 900, .6, 1.15) * .92); s.palm.children[1].visible = !small;
    }
    // wires
    for (const w of wires) for (const n of w.nails) scene.remove(n);
    const nail = (w, x) => { const n = new T.Mesh(nailGeo, steel); n.scale.z = -wz + 8; n.position.set(x, w.y, wz / 2 + 2); n.castShadow = true; scene.add(n); w.nails.push(n); };
    for (const w of wires) w.nails = [];
    const roof = small ? Math.max(100, vh * .15) : Math.max(118, vh * .197);
    main.x0 = -1e6; main.x1 = 1e6; main.y = top(roof);
    sections.forEach((s, i) => { if (i) nail(main, s.x - vw / 2 - gap / 2); }); nail(main, x + vw * .5 + 60);
    // home
    const home = sections[0]; home.beads?.forEach(drop);
    const homeWords = ['নাসির', 'খান'], twoRows = vw / vh < .95;
    home.w2 ??= makeWire();
    if (twoRows) {
      const size = Math.min((vw - pad * 2) / 2.411, (home.latinTop - roof) / 2.05, (roof - 60) / .32), step = size * 1.0;
      home.w2.y = top(roof + step); home.w2.x0 = home.x - vw * .5 + pad * .35; home.w2.x1 = home.x + vw * .5 + gap * .3; nail(home.w2, home.w2.x0); nail(home.w2, home.w2.x1); home.w2.mesh.visible = true;
      hangWord(home, [[['নাসির', 0]], [['খান', 0]]], [main, home.w2], [home.x - vw / 2 + pad, home.x + vw / 2 - pad - 1.548 * size], size);
    } else {
      home.w2.mesh.visible = false; home.w2.x0 = home.w2.x1 = -1e5;
      const size = Math.min((vw - pad * 2) / 4.25, (home.latinTop - roof) / .98, (roof - 64) / .32);
      hangWord(home, [[['নাসির', 0], ['খান', 2.671 * size]]], [main], [home.x + vw / 2 - pad - 4.22 * size], size);
    }
    // bangla-kit
    const work = sections.find(s => s.id === 'work');
    if (work) {
      const rows = small ? 3 : 2; while (kitWires.length < rows) kitWires.push(kitWires.length ? makeWire() : main);
      kitWires.length = rows; const room = work.latinTop - roof - (small ? 6 : 20);
      work.max = Math.min(small ? 104 : 240, room / (rows - 1 + .86)); work.pitch = Math.min(work.max * 1.06, room / (rows - .14)); work.left = work.x - vw / 2 + pad; work.width = vw - pad * 2;
      kitWires.forEach((w, i) => { if (!i) return; w.y = top(roof + work.pitch * i); w.x0 = work.x - vw / 2 + pad * .3; w.x1 = work.x + vw / 2 - pad * .3; nail(w, w.x0); nail(w, w.x1); });
      work.beads?.forEach(b => b.wire && drop(b)); work.beads = [];
      if (kitWords) say(kitWords, true);
    }
    // one word each
    for (const [id, words] of [['news', ['খবর']], ['more', ['আরও']], ['about', ['আমি']], ['contact', ['কথা', 'হোক']]]) {
      const s = sections.find(q => q.id === id); if (!s) continue; s.beads?.forEach(drop);
      const em = words.reduce((n, w) => n + letters.w[w][0] * .001, (words.length - 1) * .26), size = Math.min(small ? 160 : 330, (s.latinTop - roof) / .95, (vw - pad * 2 - (id === 'about' && small ? photoSize(s, pad)[0] + 16 : 0)) / em, id === 'about' ? (roof - 62) / .32 : 1e4);
      let x = 0; const row = words.map(w => { const r = [w, x]; x += letters.w[w][0] * .001 * size + .26 * size; return r; });
      hangWord(s, [row], [main], [id === 'about' ? s.x - vw / 2 + pad + (small ? 0 : vw * .06) : s.x + vw / 2 - pad - em * size], size);
    }
    // stops with something to press
    for (const id of ['agent', 'school', 'kormoo']) { const s = sections.find(q => q.id === id); if (!s) continue; s.beads?.forEach(b => b.wire && drop(b)); s.beads = []; s.pad = pad; s.width = vw - pad * 2; const room = s.latinTop - roof;
      s.size = id === 'agent' ? Math.min(room / .92, (vw - pad * 2) / (small ? 3.8 : 4.4), 340) : id === 'school' ? Math.min(room / .92, small ? vw * .27 : vw * .2, 330) : Math.min(room / .9, (vw - pad * 2) / 4.1, 360); }
    { const q = id => sections.find(s => s.id === id); if (q('agent')) agentWords(q('agent'), true); if (q('school')) bus.letters(out, true); if (q('kormoo') && sum != null) bus.pay(sum, true); }
    papers(sections.find(s => s.id === 'writing'), pad); photo(sections.find(s => s.id === 'about'), pad);
    if (first) { // letters arrive from the right, one after another
      home.beads.forEach((b, i) => { b.x = b.tx + vw * 1.15 + i * 90; b.wait = .15 + i * .07; b.v = 0; });
      first = false;
    }
    main.beads.sort((a, b) => a.tx - b.tx);
    wake();
  }

  /* ---- words that change while you watch ---- */
  function letGo(o, kick = 1) { o.fall = { vy: 60 + Math.random() * 160, vx: (Math.random() - .5) * 260 * kick, vz: 140 + Math.random() * 260, s: (Math.random() - .5) * 7, y: 0, z: 0 }; const B = o.wire.beads; B.splice(B.indexOf(o), 1); falling.push(o); pluck(o.wire, o.x, 7); }
  function rehang(s, lines, size, wireList, left, { still, flip }) {
    const old = (s.beads || []).filter(b => !b.fall), used = new Set(), next = [];
    lines.forEach((ln, n) => { for (const [word, at] of ln) { const c = letters.w[word]; for (let k = 1; k < c.length; k += 2) {
      const tx = left + at + c[k + 1] * .001 * size, wire = wireList[n];
      // a letter already on this wire can stay if the order still works
      let b = old.find(o => !used.has(o) && o.id === c[k] && o.wire === wire && o.word === word && (!flip || Math.abs(o.tx - tx) < size * .3) && !next.some(q => q.wire === wire && q.old && q.x > o.x));
      if (b) { used.add(b); b.old = true; } else { b = bead(s, c[k], size); b.wire = wire; b.old = false; b.x = still || flip ? tx : tx + s.width * .9 + vw * .35 + Math.random() * 60; b.v = still || flip ? 0 : -900; if (flip && !still) b.a = -1.05; b.word = word; wire.beads.push(b); }
      b.tx = tx; b.to = size; b.w = letters.g[c[k]][0] * .001 * size; next.push(b);
    } } });
    for (const o of old) if (!used.has(o)) letGo(o);
    s.beads = next;
    for (const w of wireList) w.beads.sort((a, b) => a.tx - b.tx);
    wake();
  }
  function say(words, still) { // bangla-kit
    kitWords = words; const s = sections.find(q => q.id === 'work'); if (!s || !vw) return;
    if (words.some(w => !letters.w[w])) return;
    const L = fit(words, s.width, kitWires.length, s.max); rehang(s, L.lines, L.size, kitWires, s.left, { still });
  }
  let sum = null;
  bus.pay = (n, still) => { // Kormoo: the pay, digit by digit
    sum = n; const s = sections.find(q => q.id === 'kormoo'); if (!s || !vw || !s.size) return;
    const d = [...String(n)], row = [['৳', 0]]; let x = .70;
    d.forEach((c, i) => { const w = '০১২৩৪৫৬৭৮৯'[c], left = d.length - i; if (i && (left === 3 || (left > 3 && left % 2 === 1))) x += .14; row.push([w, x]); x += letters.w[w][0] * .001 + .02; });
    const edge = small ? (vw - s.pad * 2 - x * s.size) / 2 : vw - s.pad * 2 - x * s.size;
    rehang(s, [row.map(([w, at]) => [w, at * s.size])], s.size, [main], s.x - vw / 2 + s.pad + edge, { still, flip: true });
  };
  let agentPick = null;
  bus.pick = n => { const s = sections.find(q => q.id === 'agent'); if (!s?.size) return; agentPick = n; if (n == null) return agentWords(s, false); const dead = s.beads.filter(b => b.group === 0); s.beads = s.beads.filter(b => b.group !== 0); dead.forEach(b => letGo(b, .5)); for (const b of s.beads) { b.av -= n ? 5 : 1.5; pluck(main, b.x, n ? -16 : 6); } wake(); };
  function agentWords(s, still) {
    const em = letters.w['জমা'][0] * .001, gap = small ? .42 : .8, all = (em * 2 + gap) * s.size, left = s.x + vw / 2 - s.pad - all + (small ? .1 * s.size : 0);
    rehang(s, [agentPick == null ? [['জমা', 0], ['জমা', (em + gap) * s.size]] : [['জমা', (em + gap) * s.size]]], s.size, [main], left, { still });
    s.beads.forEach(b => { b.group = b.tx > left + em * s.size ? 1 : 0; });
  }
  bus.news = found => { const s = sections.find(q => q.id === 'news'); if (!s?.beads) return; s.beads.forEach((b, i) => { b.av += found ? -4 - i : 2.2 * (i % 2 ? 1 : -1); if (found) pluck(main, b.x, -14); }); wake(); };
  let out = new Set();
  bus.letters = (g, still) => { out = g; const s = sections.find(q => q.id === 'school'); if (!s?.size) return;
    const span = vw - s.pad * 2 - .62 * s.size, row = ['ক', 'খ', 'গ', 'ঘ'].map((w, i) => [w, span * (small ? i / 3 : .19 + .27 * i), i]).filter(r => !g.has(r[2]));
    rehang(s, [row], s.size, [main], s.x - vw / 2 + s.pad, { still }); s.beads.forEach((b, i) => { b.option = row[i][2]; if (g.done) b.av -= 6; }); };
  const falling = [];

  /* ---- things clipped to the wire: research, essays, the photo ---- */
  function sheet(s, W, H, x, t, curl, clips = [.24, .76]) {
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const geo = new T.PlaneGeometry(W, H, 1, 10); geo.translate(W / 2, -H / 2 + 8, 0); const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const q = p.getY(k) / H; p.setZ(k, 6 + 16 * (Math.sin(q * 3 + curl) - Math.sin(curl))); } geo.computeVertexNormals();
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .85, envMapIntensity: .3 })); m.castShadow = m.receiveShadow = true;
    for (const c of clips) { const k = new T.Mesh(new T.BoxGeometry(15, 30, 13), steel); k.position.set(W * c, -2, 6); k.castShadow = true; m.add(k); } scene.add(m);
    const b = { m, s, w: W, h: H, x, tx: x, v: 0, a: 0, av: 0, r: 0, free: 1, wire: main, paper: true, size: 1 }; main.beads.push(b); (s.sheets ??= []).push(b); return b;
  }
  function clear(s) { s.sheets?.forEach(b => { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.map.dispose(); main.beads.splice(main.beads.indexOf(b), 1); }); s.sheets = []; }
  function wrap(g, text, x, y, w, lh, most) { let l = '', n = 0; for (const t of text.split(' ')) { if (g.measureText(l + t).width > w && l) { if (++n === most) { g.fillText(l.trim() + '…', x, y); return y + lh; } g.fillText(l.trim(), x, y); y += lh; l = ''; } l += t + ' '; } g.fillText(l.trim(), x, y); return y + lh; }
  function papers(s, pad) {
    if (!s) return; clear(s);
    const real = PIECES.length, count = Math.min(small ? 2 : 6, real || 4), W = small ? vw * .4 : Math.min(vw * .19, 270, (vw - pad * 2) / count * .86), H = Math.min(W * 1.34, s.latinTop - (vh / 2 - main.y) - (small ? 34 : 60)), space = real ? Math.min(W * .3, (vw - pad * 2 - W * count) / Math.max(1, count - 1)) : (vw - pad * 2 - W * count) / Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * H / W); const g = c.getContext('2d'), it = PIECES[i], research = it ? it.kind === 'research' : i < count / 2;
      g.fillStyle = research ? '#fffdf6' : '#fff3c9'; g.fillRect(0, 0, 512, c.height); g.fillStyle = '#1f2f66';
      if (it) {
        g.font = '600 30px Hind,sans-serif'; g.fillText(`${research ? 'Research' : 'Essay'}, ${it.day}`, 40, 84); g.font = '700 52px Eczar,serif'; const y = wrap(g, it.title, 40, 156, 432, 54, 4);
        g.font = '400 32px Hind,sans-serif'; g.fillStyle = '#1f2f66cc'; wrap(g, it.line, 40, y + 14, 432, 42, Math.max(1, Math.floor((c.height - y - 40) / 42)));
      } else {
        g.font = '600 44px Eczar,serif'; g.fillText(research ? 'Research' : 'Essay', 40, 108);
        g.fillStyle = '#1f2f6633'; [430, 360, 410].forEach((w, k) => g.fillRect(40, 150 + k * 44, w, 26)); g.fillStyle = '#1f2f661f'; for (let y = 316; y < c.height - 70; y += 30) g.fillRect(40, y, 380 + (y * 37 % 52), 12);
        g.strokeStyle = '#c8321f'; g.fillStyle = '#c8321f'; g.lineWidth = 6; g.save(); g.translate(300, c.height - 76); g.rotate(-.08); g.strokeRect(0, 0, 172, 52); g.font = '600 32px Hind,sans-serif'; g.fillText('LAYOUT', 24, 37); g.restore();
      }
      sheet(s, W, H, s.x - vw / 2 + pad + i * (W + space), new T.CanvasTexture(c), i).href = it?.href;
    }
  }
  const face = new Image(); face.src = PHOTO; face.decode().then(() => { const s = sections.find(s => s.id === 'about'); if (s && vw) { photo(s, Math.max(20, vw * .044)); main.beads.sort((a, b) => a.tx - b.tx); wake(); } }, () => {});
  const photoSize = (s, pad) => { const H = Math.min(s.latinTop - (vh / 2 - main.y) + (small ? 0 : vh * .13), small ? 225 : 460); return [H * .86, H]; };
  function photo(s, pad) { // a print with a white border
    if (!s) return; clear(s); if (!face.naturalWidth) return;
    const [W, H] = photoSize(s, pad), c = document.createElement('canvas'); c.width = 880; c.height = 1024;
    const g = c.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 880, 1024); g.drawImage(face, 40, 0, 720, 800, 44, 44, 792, 880);
    sheet(s, W, H, s.x + vw / 2 - pad - W - (small ? 0 : vw * .05), new T.CanvasTexture(c), .4);
  }

  /* ---- light ---- */
  let clockMin = dhakaMinutes(), manual = false, L = null;
  const slider = $('#sun');
  function setLight() {
    L = light(clockMin); const dayK = clamp((L.sun - .5) * 2, 0, 1), lampK = clamp((.5 - L.sun) * 2, 0, 1), day = L.sun >= .5;
    key.userData.day = day;
    if (day) { key.color.setRGB(...L.key); key.intensity = L.keyPower * (.35 + .65 * dayK); key.penumbra = .2; }
    else { key.color.setRGB(1, .68, .40); key.intensity = 4.1 * lampK; key.penumbra = 1; }
    sky.color.setRGB(...(day ? L.sky : [.14, .23, .46])); sky.groundColor.set(day ? 0xb9988a : 0x1c1a30);
    sky.intensity = lerp(3.1, L.skyPower, L.sun); for (const s of sections) s.mats?.forEach((m, i) => { m.envMapIntensity = lerp(.16, i ? .3 : .42, L.sun); });
    document.documentElement.classList.toggle('night', L.night > .5);
    const h = Math.floor(clockMin / 60), m = String(Math.floor(clockMin % 60)).padStart(2, '0');
    $('#clock').textContent = `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}${manual ? '' : ' in Dhaka'}`; $('#sunword').textContent = L.word;
    if (!manual) slider.value = clockMin; slider.setAttribute('aria-valuetext', $('#clock').textContent + ', ' + L.word); wake();
  }
  const dir = new T.Vector3();
  function placeLight() {
    const tx = camX, R = Math.hypot(vw, vh) * .60;
    key.target.position.set(tx, 0, wz);
    if (key.userData.day) { const far = 5200; dir.set(...L.dir); key.position.copy(key.target.position).addScaledVector(dir, far); key.angle = Math.atan(R / far); key.shadow.camera.near = far - 1500; key.shadow.camera.far = far + 1300; }
    else { key.position.set(tx - vw * (small ? .3 : .24), vh * (small ? .58 : .66), small ? vh * 1.25 : Math.max(560, vw * .52)); dir.copy(key.position).sub(key.target.position).normalize(); key.angle = clamp(Math.atan(R * 1.05 / key.position.distanceTo(key.target.position)), .5, 1.15); key.shadow.camera.near = 60; key.shadow.camera.far = 4000; }
    key.shadow.bias = -.0006; key.shadow.normalBias = 1.2;
    for (const s of sections) {
      const on = tier > 0 && Math.abs(s.x - camX) < vw * 1.5; s.palm.visible = on; if (!on) continue;
      const ax = onWall(s, vw * (small ? 1.06 : 1.01)), ay = vh * (small ? .43 : .44); const reach = key.userData.day ? 640 : 300;
      s.palm.position.set(ax, ay, wz).addScaledVector(key.userData.day ? dir : s.tmp ??= new T.Vector3(), reach);
      if (!key.userData.day) { s.tmp.set(key.position.x - ax, key.position.y - ay, key.position.z - wz).multiplyScalar(.42); s.palm.position.set(ax, ay, wz).add(s.tmp); }
      s.palm.quaternion.setFromUnitVectors(Z, dir); s.palm.children.forEach((m, i) => { m.rotation.z = m.userData.r + Math.sin(now * (.7 + i * .16) + i * 2) * .045 + Math.sin(now * 1.9 + i) * .012; });
    }
  }
  const Z = new T.Vector3(0, 0, 1);

  /* ---- scroll walks the camera along the wall ---- */
  const ease = t => t + (t * t * (3 - 2 * t) - t) * .7;
  function along(y) {
    for (let i = 0; i < stops.length; i++) { const s = stops[i]; if (y <= s.b || i === N - 1) return s.x; const n = stops[i + 1]; if (y < n.a) return lerp(s.x, n.x, ease((y - s.b) / (n.a - s.b))); }
    return 0;
  }
  const go = (id, smooth = true) => { const i = sections.findIndex(s => s.id === id); if (i >= 0) scrollTo({ top: i ? stops[i].a + (stops[i].b - stops[i].a) * .3 : 0, behavior: smooth ? 'smooth' : 'instant' }); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); go(a.hash.slice(1)); try { history.replaceState(null, '', a.hash); } catch {} } });
  document.addEventListener('focusin', e => { const s = e.target.closest?.('[data-stop]'); const o = s && sections.find(q => q.el === s); if (o && Math.abs(along(scrollY) - o.x) > 4) { for (let n = $('#track'); n; n = null) n.scrollLeft = n.scrollTop = 0; go(o.id, false); } });
  addEventListener('scroll', () => { $('#track').scrollLeft = 0; wake(); }, { passive: true });

  /* ---- hands on the letters ---- */
  let hand = null, px = 0, py = 0;
  const at = e => { const wx = e.clientX - vw / 2 + camX, wy = top(e.clientY); for (const w of wires) for (const b of w.beads) if (wx > b.x && wx < b.x + b.w && wy < w.y + b.h * .28 && wy > w.y - b.h * (b.paper ? 1 : .72)) return { b, w, wx, wy }; for (const w of wires) if (wx > w.x0 && wx < w.x1 && Math.abs(wy - w.y) < 16) return { w, wx, wy }; };
  canvas.addEventListener('pointermove', e => {
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    if (hand) { const wx = e.clientX - vw / 2 + camX, wy = top(e.clientY); hand.b && (hand.b.goal = wx - hand.off); hand.w.pull = { x: wx, y: clamp((wy - hand.y0) * .5, -90, 46) }; wake(); return; }
    if (e.pointerType === 'touch') return;
    const h = at(e); canvas.classList.toggle('grab', !!h); canvas.classList.toggle('press', !!h?.b && ((h.b.group != null && agentPick == null) || h.b.option != null || !!h.b.href));
    if (h?.b) { const k = clamp(Math.hypot(dx, dy), 0, 40); h.b.av += (dy <= 0 ? -1 : 1) * k * .035; h.b.v += clamp(dx, -30, 30) * 3; wake(); }
    else if (h && Math.abs(dy) > 2) { pluck(h.w, h.wx, dy * .6); wake(); }
  });
  canvas.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; const h = at(e); if (!h) return; hand = { ...h, t0: e.timeStamp, sx: px, sy: py, off: h.b ? h.wx - h.b.x : 0, y0: h.wy }; if (h.b) { h.b.goal = h.b.x; h.b.av -= 1.6; } canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing'); wake(); });
  const press = b => { if (b.group != null && agentPick == null) pick(b.group); else if (b.option != null) choose(b.option); else if (b.href) location.href = b.href; };
  const let_go = e => { if (!hand) return; if (e?.type === 'pointerup' && hand.b && Math.hypot(e.clientX - hand.sx, e.clientY - hand.sy) < 8 && e.timeStamp - hand.t0 < 500) { const b = hand.b; b.goal = null; hand = null; canvas.classList.remove('grabbing'); press(b); wake(); return; } const { b, w } = hand; if (w.pull) pluck(w, w.pull.x, w.pull.y * .8 || -6); w.pull = null; if (b) { b.goal = null; } hand = null; canvas.classList.remove('grabbing'); wake(); };
  canvas.addEventListener('pointerup', let_go); canvas.addEventListener('pointercancel', let_go);

  const tiles = [...document.querySelectorAll('.map a')];
  addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const i = sections.findIndex(s => s.id === document.body.dataset.at), n = sections[clamp(i + d, 0, N - 1)]; e.preventDefault(); go(n.id); });

  /* ---- physics ---- */
  let now = 0;
  function step(dt) {
    let busy = 0;
    for (const w of wires) {
      const B = w.beads;
      for (const b of B) {
        if (b.wait > 0) { b.wait -= dt; busy = 1; continue; }
        if (Math.abs(b.tx - camX) > vw * 2.4 && Math.abs(b.x - camX) > vw * 2.4) { b.x = b.tx; b.v = 0; continue; }
        const goal = b.goal ?? b.tx, far = goal - b.x, k = b.goal != null ? 240 : 34, c = b.goal != null ? 24 : 8.6;
        b.f = clamp(far, -340, 340) * k - b.v * c; b.v += b.f * dt; b.x += b.v * dt;
        if (b.to && b.size !== b.to) { b.size = Math.abs(b.to - b.size) < .2 ? b.to : lerp(b.size, b.to, 1 - Math.exp(-9 * dt)); b.h = b.size; }
      }
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < B.length - 1; i++) {
        const a = B[i], b = B[i + 1]; if (a.wait > 0 || b.wait > 0) continue;
        const need = Math.min(a.w, b.tx - a.tx) * .995, over = a.x + need - b.x;
        if (over > 0) {
          const ma = a.goal != null ? 1e4 : a.w, mb = b.goal != null ? 1e4 : b.w, q = ma + mb; a.x -= over * mb / q; b.x += over * ma / q;
          const rel = a.v - b.v; if (rel > 0) { const j = 1.32 * rel / q; a.v -= j * mb; b.v += j * ma; if (rel > 130 && !pass) { const hit = Math.min(rel, 1400); a.av -= hit * .0021; b.av -= hit * .0026; pluck(w, b.x, -hit * .006); } }
        }
      }
      for (const b of B) {
        const wind = clamp(camV * .0016, -1.1, 1.1);
        const drive = -Math.abs(b.v) * .0019 * 52 - Math.abs(wind) * 26;
        b.av += (-52 * Math.sin(b.a) + drive * .27 * b.free - b.av * (b.paper ? 1.5 : 2.1)) * dt; b.a = clamp(b.a + b.av * dt, -1.05, .62);
        const lean = clamp(-(b.f || 0) * .0000165 - wind * .10, -.16, .16); b.r += (lean - b.r) * (1 - Math.exp(-11 * dt));
        if (Math.abs(b.v) > 1 || Math.abs(b.av) > .01 || Math.abs(b.a) > .004 || (b.to && b.size !== b.to)) busy = 1;
      }
      w.hits = w.hits.filter(h => now - h.t < 2.2); if (w.hits.length || w.pull) busy = 1;
    }
    for (let i = falling.length - 1; i >= 0; i--) { const b = falling[i], q = b.fall; q.vy -= 3400 * dt; q.y += q.vy * dt; q.z += q.vz * dt; b.x += q.vx * dt; b.r += q.s * dt; b.a += q.s * .8 * dt; busy = 1; if (b.wire.y + q.y < -vh * .5 - b.size) { scene.remove(b.m); falling.splice(i, 1); } }
    return busy;
  }
  function pose() {
    for (const w of wires) {
      for (const b of w.beads) {
        const vis = Math.abs(b.x + b.w / 2 - camX) < vw * .5 + b.w + 420; b.m.visible = vis; if (!vis) continue;
        const c = b.x + b.w / 2, y = lift(w, c), sl = (lift(w, c + 14) - lift(w, c - 14)) / 28;
        b.m.scale.setScalar(b.paper ? 1 : b.size); const r = b.r + Math.atan(sl) * .85;
        b.m.position.set(c - b.w / 2 * Math.cos(r), w.y + y - b.w / 2 * Math.sin(r), 0); b.m.rotation.set(b.a, 0, r);
      }
      if (!w.mesh.visible) continue;
      const a = Math.max(w.x0, camX - vw * .62 - 300), z = Math.min(w.x1, camX + vw * .62 + 300), p = w.mesh.geometry.attributes.position.array, R = small ? 1.7 : 2.6;
      if (z <= a) { w.mesh.scale.setScalar(0); continue; } w.mesh.scale.setScalar(1);
      for (let i = 0; i <= SEG; i++) { const x = lerp(a, z, i / SEG), y = w.y + lift(w, x); for (let j = 0; j < RING; j++) { const t = j / RING * Math.PI * 2, o = (i * RING + j) * 3; p[o] = x; p[o + 1] = y + Math.sin(t) * R; p[o + 2] = Math.cos(t) * R; } }
      w.mesh.geometry.attributes.position.needsUpdate = true;
    }
    for (const b of falling) { b.m.position.set(b.x, b.wire.y + b.fall.y, b.fall.z); b.m.rotation.set(b.a, 0, b.r); }
    cam.position.x = camX;
    const near = sections.reduce((a, b) => Math.abs(b.x - camX) < Math.abs(a.x - camX) ? b : a).id; if (document.body.dataset.at !== near) { document.body.dataset.at = near; for (const a of tiles) a.hash.slice(1) === near ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }
    for (const s of sections) { const x = (s.x - camX) * f, on = Math.abs(x) < vw * 1.05; s.el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; s.latinMesh.visible = Math.abs(x) < vw * 1.4; }
  }

  /* ---- loop: full speed while something moves, slower when only the palm sways ---- */
  let last = 0, awake = 0, raf = 0, slow = 0, seen = 0, idleSkip = 0;
  function wake() { awake = 40; if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(ms) {
    raf = requestAnimationFrame(tick);
    const raw = last ? (ms - last) / 1000 : 1 / 60;
    if (awake <= 0 && raw < .030) return;
    last = ms; const dt = Math.min(raw, .05); now += dt;
    const to = along(clamp(scrollY, 0, total)), prev = camX; camX = Math.abs(to - camX) < .3 ? to : lerp(camX, to, 1 - Math.exp(-11 * dt)); camV = lerp(camV, (camX - prev) / dt, .3);
    let busy = Math.abs(to - camX) > .3; for (let n = Math.ceil(dt / .0085), i = 0; i < n; i++) busy = step(dt / n) || busy;
    awake = busy ? 24 : awake - 1;
    pose(); placeLight(); gl.render(scene, cam);
    // step down if this device can't keep up
    if (busy && raw < .25) { slow = lerp(slow, raw, .06); if (++seen > 70 && slow > .029 && tier > 0) { tier--; seen = 0; slow = .016; layout(); } }
    if (!canvas.dataset.on) { canvas.dataset.on = 1; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { if (!manual) { clockMin = dhakaMinutes(); setLight(); } wake(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });

  slider.addEventListener('input', () => { manual = true; clockMin = +slider.value; setLight(); });
  setInterval(() => { if (!manual) { clockMin = dhakaMinutes(); setLight(); } }, 30000);
  let rz; addEventListener('resize', () => { if (innerWidth === vw && coarse && Math.abs(innerHeight - vh) < 130) return; clearTimeout(rz); rz = setTimeout(() => { const i = stops.findIndex(s => Math.abs(s.x - along(scrollY)) < 2), id = sections[i]?.id; layout(); if (id) go(id, false); camX = along(scrollY); }, 120); });

  const q = new URLSearchParams(location.search); if (q.has('t')) { manual = true; clockMin = +q.get('t'); slider.value = clockMin; } if (q.has('tier')) tier = +q.get('tier');
  document.fonts.ready.then(() => { const s = sections.find(s => s.id === 'writing'); if (s && vw) { papers(s, Math.max(20, vw * .044)); main.beads.sort((a, b) => a.tx - b.tx); wake(); } });
  layout(); hear(say); bus.sync(); setLight();
  if (location.hash.length > 1) go(location.hash.slice(1), false);
  window.__wall = { state: () => ({ tier, slow, camX, stops, total, calls: gl.info.render.calls, tris: gl.info.render.triangles }), run(sec) { cancelAnimationFrame(raf); raf = 0; camX = along(scrollY); camV = 0; for (let t = 0; t < sec; t += 1 / 120) { now += 1 / 120; step(1 / 120); } pose(); placeLight(); gl.render(scene, cam); }, resume: wake };
}
