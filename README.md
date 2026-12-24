# Inkwell lite

A one-screen font editor: draw letters, see them set in words, export an installable OTF. Based on the "Draw on screen" part of [simple-font-maker](https://github.com/nickburser122/simple-font-maker). No build step.

- `index.html`: the app
- `test.html`: self-test, results in the browser console. It draws into this browser's saved font, so run it in a private window.
- `js/app.js`: editor, navigation, history, resets, saving
- `js/geometry.js`: stroke outlines, metrics and OTF export
- `js/icons.js`: icon set, 24 px grid with 2 px strokes
- `css/style.css`: light and dark styling
- `images/logo.svg`: logo and favicon

## Features
Glyph library, recent glyph trail, clickable live text, editable strokes (select, move, scale, rotate, points), draggable side spacing, neighbour preview, start from a related glyph, font-wide weight, slant, tracking and word space, pan and zoom, OTF export.

- **History**: every step for the open letter, with a thumbnail. Click one to go back or forward. Up to 100 steps per letter, until reload.
- **Reset letter** (Shift Delete): clears strokes and spacing. Undoable.
- **Reset canvas**: zoom, position, guide, neighbours and tool. Keeps strokes.
- **Reset whole font**: clears every letter and font dial after confirmation, with a 12 second Undo.

## Brand
Bottle green `#00392b`, ink pink `#ff8fc7`, deep ink `#00291f`. Archivo, set wide and black for the wordmark. The logo is a lowercase i made of an ink drop and a nib.

## Storage
Autosaves to `localStorage` under `inkwell.studio.v1`, the same key as before, so fonts saved at the same address still load. **Save copy** downloads an editable `.inkwell` file and **Open** restores it.

## Not included
Paper templates, photo capture, tracing, kerning, alternates, TTF/WOFF export and `.fontproject` files from the original repo.

Not published yet, so there is no public URL.

Fonts: Archivo and Caveat (OFL). Libraries: opentype.js 1.3.4 (MIT), clipper-lib 6.4.2 (BSL). Their licence headers are kept.
