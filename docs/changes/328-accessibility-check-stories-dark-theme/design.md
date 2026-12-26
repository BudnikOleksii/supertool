# Design

Measured on `main` at `82ca24b1` in a scratch copy.

## 1. One Vitest project per theme

`storybookTest({ initialGlobals: { theme } })` sets the theme of a whole project, and `.storybook/preview.ts` already turns that global into `data-theme` and `color-scheme`. The two projects of today become four: every story of each project runs once per theme.

| Project | Stories | Theme |
| --- | --- | --- |
| `storybook-light`, `storybook-dark` | without the tag `reduced-motion` | in the name |
| `storybook-reduced-motion-light`, `storybook-reduced-motion-dark` | with the tag | in the name |

- Vitest prints the project before the file, `|storybook-dark (chromium)| src/stories/…`, so the name of the project is what names the theme in a report. Each browser instance has a name of its own, `<project> (chromium)`.
- One function in `vitest.config.mts` builds the projects from the two themes and the two kinds, so that a third kind cannot miss a theme.
- Measured: 113 stories in each theme. The local run goes from about 9 to 14 seconds. The CI job took 22 to 37 seconds and has a limit of 6 minutes, which stays.

A fifth project, `config`, runs `vitest.config.test.mts` in Node. The probe story of the acceptance criteria is not committed, so without this test nobody notices when a theme is dropped from the config.

## 2. The one violation in the dark theme, and why it comes and goes

`UnderlineLink` as a `button` keeps the grey background of the browser. With `color-scheme: dark` that is `#6b6b6b` under `--primary` `#d0bcfe`: a contrast of 3.12, where 4.5 is needed. The token is right and the use is wrong, so the component gets `background: none`.

The check finds it only sometimes (1 of about 15 full runs). The text of Poppins is taller than its line box, and axe then answers "partially obscured" (`incomplete`), which is not a violation. While the font is still loading, the fallback font fits and axe measures the contrast. Two consequences:

- A green run does not prove that the violation is gone. The proof is a `play` function that reads the background, which does not depend on the font.
- To see every hidden violation, run the stories in a scratch copy without the `@fontsource/poppins` imports of `preview.ts`. There `AsButton` failed in 3 of 3 runs, only in the dark theme, and it was the only failure. With `background: none` both themes were green in 2 of 2 runs.

No page renders `UnderlineLink` as a button: the three users pass `Link`. So no user sees a change, and there is no spec delta. In the story the grey box goes away in the light theme too.

Making axe measure these elements with the font loaded is not part of this story.
