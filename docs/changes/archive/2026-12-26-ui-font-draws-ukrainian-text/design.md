# Design

Checked on 2026-12-26 with the installed Next.js 16.5.3 and headless Chromium.

## 1. What the font has

`font-data.json` of the installed Next.js lists Montserrat with the subset `cyrillic` and the weights 400, 500, 600, 700 and 800, so the stop condition of B1 is not met. A probe page with the files of `@fontsource/montserrat` 5.3.1 drew і, ї, є, ґ and ₴ with Montserrat.

₴ (U+20B4) is not in the range of `cyrillic`. Google serves it in `cyrillic-ext` and `latin-ext`.

## 2. `subsets` chooses what is preloaded, not what is available

`next/font/google` downloads the files of every subset at build time, serves them from the app and writes a `unicode-range` for each. `subsets` only selects the files that get a preload link (`find-font-files-in-css.js`, `loader.js`). Consequences:

- ₴ works with `['latin', 'cyrillic']`, the two subsets of the story: the browser loads the file with the sign when a page needs it. `cyrillic-ext` is not added.
- Without `cyrillic` in the list the browser would still draw Montserrat, only later. So a browser test stays green, and the test that fails when the subset is lost is the unit test of the options (1.1).
- The browser test (section 3) shows the other half, which the unit test cannot: what is really drawn.

## 3. How a test sees the font that is drawn

`getComputedStyle` returns the list of families, also when the browser fell back. The Chromium command `CSS.getPlatformFontsForNode` (Playwright: `page.context().newCDPSession(page)`) returns the fonts that drew the text of a node. In the probe:

- the family is reported as `Montserrat Thin` for every weight, so compare the start of the name, and expect `isCustomFont` to be true;
- the result covers the node and its direct children only (`body` returned nothing), so ask for each element that has a text of its own;
- it works for the value of an `input`.

Not used: comparing text widths on a canvas. With a Latin-only font it reported ₴ as present.

## 4. Storybook

Storybook is built with Vite, where `next/font` does not exist, so it keeps a self-hosted `@fontsource` package. It imports `400.css` to `800.css`, not `latin-400.css`: those hold every subset with its `unicode-range`, ₴ included.

Version 5.3.1, not 6.0.0: 6.0.0 is one day old, and this repo takes a version when it is 3 days old (`.github/dependabot.yml`). 5.3.1 is also the version of the Poppins package it replaces.

`document.fonts.load('400 14px "Montserrat"', 'ґ')` returns the faces whose range holds the character. A face without a range (`U+0-10FFFF`), as in `latin-400.css`, matches every character, so the story also expects a limited range.
