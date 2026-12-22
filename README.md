# Nasir Khan, AI engineer

[![CI](https://github.com/Imnasir-X/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Imnasir-X/portfolio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Live: https://nasir-khan-portfolio-cyan.vercel.app/

Latin letters stand on a line. Bangla letters hang from one. This site is one long painted wall in Dhaka with a wire along it. The letters hang from the wire, swing, slide into each other and cast real shadows. Scrolling walks you along the wall.

![My name in orange Bangla letters on a green wall](./docs/screenshot-laptop.jpg)

| Answer by dropping a letter | A pay slip on the wire |
|---|---|
| ![A wrong answer falling off the wire](./docs/screenshot-question.jpg) | ![The Kormoo stop on a phone](./docs/screenshot-phone.jpg) |

## What you can press

- **bangla-kit:** type an amount in taka. The published npm library runs in the page and its words slide onto the wires.
- **agent-base:** two buttons with the same word, one a dead end. It's a real page from the test set.
- **Sikkha Arena:** a draft physics question. Wrong letters fall off.
- **Kormoo:** change the pieces or the rate and the pay flips over.
- **The Age of GenZ:** ask a short story a question. It answers only from its own text.
- **The sun:** the light follows the real sun over Dhaka. A slider moves it and a lamp comes on at night.

## How it's built

- three.js for the wall. The words are real HTML, so they can be read, searched and tabbed through.
- Bangla words are shaped once with HarfBuzz and shipped as outlines, so no Bangla display font has to load.
- About 350 KB in all. It steps down by itself on slower devices.
- People who ask for less motion get a still version. So does any browser without WebGL.

## Change it

```bash
npm install
npm run build     # writes the site to the repo root, which is what gets served
npm start         # http://127.0.0.1:4268
npm test
```

`site/` holds the source and all the words. To add research or an essay, see [`site/writing/README.md`](./site/writing/README.md). `tools/` made the letter shapes and the plaster.

Don't edit `index.html`, `style.css`, `app.js`, `chunk.js` or `walk.js` in the root by hand. The build writes them.

## License

Code is [MIT](./LICENSE). The fonts (Noto Serif Bengali, Eczar, Hind Siliguri, Spline Sans Mono) are under the SIL Open Font License, see `assets/OFL-*.txt`.
