# Making the letters and the plaster

These only matter when you want a new Bangla word on the wire or a new painted name. The results are already in `site/src/` and `assets/`.

    npm install --no-save @fontsource-variable/noto-serif-bengali @fontsource-variable/eczar
    pip install fonttools brotli uharfbuzz skia-pathops numpy pillow
    cd tools
    python3 glyphs.py    # the Bangla words listed in words.mjs, shaped with HarfBuzz
    python3 latin.py     # the painted Latin names
    python3 wall.py      # the plaster texture
