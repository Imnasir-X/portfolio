// Where the sun is over Dhaka at a given moment, and the light it throws on a south-facing wall.
const LAT = 23.81 * Math.PI / 180, LON = 90.41;
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => Math.pow(v / 255, 2.2));
const blend = (a, b, t) => hex(a).map((v, i) => mix(v, hex(b)[i], t));

export function dhakaMinutes(d = new Date()) {
  return (d.getUTCHours() * 60 + d.getUTCMinutes() + 360) % 1440;
}

export function light(minutes, d = new Date()) {
  const day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const g = 2 * Math.PI * (day - 81) / 365;
  const decl = 23.45 * Math.PI / 180 * Math.sin(g);
  const eot = 9.87 * Math.sin(2 * g) - 7.53 * Math.cos(g) - 1.5 * Math.sin(g);
  const solar = minutes + eot + 4 * (LON - 90);
  const h = (solar / 4 - 180) * Math.PI / 180;
  const up = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(h);
  const east = -Math.cos(decl) * Math.sin(h);
  const north = Math.cos(LAT) * Math.sin(decl) - Math.sin(LAT) * Math.cos(decl) * Math.cos(h);
  const alt = Math.asin(up) * 180 / Math.PI;
  const sun = step(-3, 9, alt), low = 1 - step(4, 34, alt);
  // the wall faces south: x is east, y is up, z comes out of the wall
  let v = [east, Math.max(up, .2), Math.max(-north, .42)];
  v[0] = Math.max(-.72, Math.min(.72, v[0]));
  const n = Math.hypot(...v); v = v.map(c => c / n);
  return {
    alt, sun, night: 1 - sun, dir: v,
    key: blend(0xfff2dc, 0xff9b4a, low * .85),
    keyPower: mix(2.5, 3.5, 1 - low),
    sky: blend(0xcfe6ff, 0xffc9a0, low * .5),
    skyPower: mix(2.3, 2.3, 1 - low),
    word: alt > 6 ? (minutes < 660 ? 'morning sun' : minutes < 810 ? 'midday sun' : minutes < 930 ? 'afternoon sun' : 'late sun') : alt > -3 ? (minutes < 720 ? 'sunrise' : 'sunset') : 'lamp is on',
  };
}
