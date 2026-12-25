# Christmas Tree

An interactive 3D Christmas tree, built with [three.js](https://threejs.org).

**Live:** https://yiboma2333.github.io/ChristmasTree/

![The tree at night, lit, with presents, a train and a snowman](preview.jpg)

## Things to try

- Drag to look around, scroll or pinch to zoom
- Tap a **bauble** to ring it (higher on the tree means a higher note)
- Tap a **present** to pop the lid
- Tap the **star**, or press Relight, to replay the lighting ceremony
- Tap the **train** and the **snowman**
- Switch the lights between Candlelight, Carnival, Candy cane and Aurora
- Turn on Carols for a music box: Jingle Bells, Silent Night, Deck the Halls

## Run it locally

There is no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

## Publish changes

GitHub Pages serves the `gh-pages` branch. After committing to `main`:

```bash
git push origin main main:gh-pages
```

## Code

| File | What it holds |
| --- | --- |
| `src/main.js` | Renderer, camera, controls, interaction, main loop |
| `src/tree.js` | Branches, needles, string lights |
| `src/lights.js` | Light colour modes, shared by bulbs and needles |
| `src/decorations.js` | Baubles, candy canes, garland, star |
| `src/props.js` | Presents, train, snowman, tree skirt |
| `src/world.js` | Sky, aurora, snow, forest, cabin |
| `src/effects.js` | Gold dust, fireworks |
| `src/music.js` | Synthesised carols and sound effects |

`vendor/three.min.js` is three.js 0.188.0 bundled from `vendor/three.entry.js`. To rebuild it:

```bash
npm install --no-save three@0.188.0 esbuild && npx esbuild vendor/three.entry.js --bundle --minify --format=esm --outfile=vendor/three.min.js
```

three.js is MIT licensed; the fonts (Grenze Gotisch, Alegreya Sans) are under the SIL Open Font License. Licences sit next to the files.
