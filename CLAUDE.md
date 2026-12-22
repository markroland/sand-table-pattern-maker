# CLAUDE.md

Browser app (p5.js + Vite) that generates sand-table drawing paths and exports G-code or Theta-Rho (`.thr`, Sisyphus) files. Deployed to GitHub Pages on push to `main` (`.github/workflows/publish.yml`).

This fork also ships an **OctoPrint plugin** (`octoprint_sandtable/`) that hosts the app in an OctoPrint tab on the user's own sand table (Raspberry Pi + OctoPrint), with buttons to send the G-code straight to OctoPrint.

**Open tasks live in [TODO.md](TODO.md).** When the user asks what's left or what to work on next, read it and summarize. Keep it up to date: tick off finished items and add new ones the user mentions.

## Editing files

Always make file changes with the Edit tool (or Write for new files), never with Python/sed/shell scripts, so the user can see exactly what changed in the diff view.

## Commands

- `npm run dev` — Vite dev server (root is `src/`, opens browser)
- `npm run build` — production build to `dist/` (base path `/sand-table-pattern-maker/`)
- `npm run build:octoprint` — build with relative paths into `octoprint_sandtable/static/app/` (gitignored)
- `scripts/deploy-pi.sh [--install] [--restart] [--no-build] [--dry-run]` — build and rsync the plugin to the Pi (host in git-ignored `scripts/deploy.env`, see `deploy.env.example`)
- `npm run lint` — ESLint over `src/js`
- `node sand-pattern.mjs --pattern=circle > circle.json` — CLI; currently only supports `circle`
- `node ./scripts/optimize-thr.mjs <file.thr>` — simplify a THR track using table/ball size
- `node ./scripts/create-new.js <PatternName>` — scaffold a new pattern

There is no test suite. Requires Node >= 22.

## Layout

- `src/index.html`, `src/css/` — page and styles
- `src/js/sand_table_pattern_maker.js` — main p5 sketch (~1100 lines): setup/draw loop, UI wiring, table/path rendering, playback, download, path optimization, heightmap image, per-pattern config persistence in `localStorage` (keys `v{app_version}_{pattern}`), URL `?pattern=` handling
- `src/js/env.js` — shared environment object (table size in mm, ball diameter, motor speed, canvas size, app version). Also a separate Vite entry, and imported by patterns and the CLI. Defaults are the user's table: cartesian, 520 × 225 mm, 8 mm ball, speed 2000, `G1` moves. In the browser, `?table_x=&table_y=&ball=&speed=` in the URL override them (the canvas size is derived from the table), which is how the OctoPrint plugin's settings reach the app
- `octoprint_sandtable/` — the OctoPrint plugin (`__init__.py`, `templates/sandtable_tab.jinja2` iframe tab); `setup.py` at the repo root. The built app is served from `static/app/`
- `src/js/gCode.js`, `src/js/thetaRho.js` — output format converters
- `src/js/fitToTable.js` — `clampPath` / `fillPath` / `tableBounds`. In the sketch, `raw_path` (pattern output) is turned into the final `path` every frame (optimize → optional fill → clamp), so never transform `path` in place; everything downstream (preview, G-code, send) reads `path`
- `src/js/patterns/` — one class per pattern, registered in `patterns/index.js`; `utils/` has `Easing.js` and `Utilities.js`
- `dist/` is gitignored in `.gitignore` but some build files are tracked; don't hand-edit

## Pattern classes

Each pattern (e.g. `Circle.js`) is a class taking `env` with:

- `key`, `name` — `key` must match the lowercase key in `patterns/index.js`; `name` is the UI label
- `fillsTable` (optional) — set `true` if the pattern already spans the table edge to edge; the sketch then hides the "Fill the table" / "Stretch" checkboxes for it
- `config` — object of inputs; each has `name`, `value`, and `input` (`type` is a p5 creator like `createSlider`/`createCheckbox`, plus `params`, `class`, `displayValue`)
- `draw()` — reads UI values from the DOM, updates `config`, calls `calc`, returns the path. **It finds inputs by positional selectors** such as `#pattern-controls > div:nth-child(1) > input`, so the order of keys in `config` must match the selectors in `draw()`
- `calc(...)` — pure algorithm returning the path coordinates (this is what the CLI calls)

To add a pattern: run `create-new.js` (copies `SpiralZigZag.js` as a template and inserts sorted import + entry into `patterns/index.js`), then implement `config`/`draw`/`calc`. Convention is a `pattern/{Name}` git branch per pattern. Add it to the Patterns list in `readme.md`.

## OctoPrint plugin

- Settings page (Settings → Sand Table, `sandtable_settings.jinja2`): table X/Y, ball diameter, feed rate, with defaults in `get_settings_defaults()`. The tab template passes them to the app as URL query params (see `env.js`), so changes need an OctoPrint page reload, not a rebuild.
- Only the Python plugin and templates need an OctoPrint restart; app (JS/CSS) changes just need a rebuild, deploy and browser hard-refresh.
- The app runs in a same-origin iframe. `getOctoPrint()` in `sand_table_pattern_maker.js` returns the parent's `OctoPrint` client; when it exists the app adds the "Send to OctoPrint" / "Send and Print" buttons (upload via `OctoPrint.files.upload`, so no API key) and an `embedded` body class that stacks the layout (see the end of `main.css`) and auto-sizes the iframe. Outside OctoPrint (GitHub Pages) only Download shows.
- Sent G-code is uploaded to the `generated/` folder in OctoPrint's Files list; after each send `pruneGenerated()` deletes our own `pattern-*-<stamp>.gcode` files beyond the newest 25 or older than 14 days (constants at the top of the sketch). Client-side only, so move it into the plugin if generation ever happens server-side.
- Sending is blocked if `path_exceeds_plotter()` is true.
- G-code format matches the table's working files: `G90`, `G1 F2000`, then absolute `G1 X.. Y..` moves, no homing or footer.

## Gotchas

- `package-lock.json` and several untracked personal files (SVGs, `sine-wave.py`, `Karesansui.mjs`, sample G-code) are the user's; don't commit them unless asked.
- `npm run build` rewrites tracked files in `dist/`; restore them with `git checkout dist` unless a deploy build is intended.
- `npm run lint` already reports ~53 pre-existing errors; don't treat them as regressions.
- Changing the saved config shape of a pattern may break loading stale `localStorage` state; the version in `env.app.version` (and `app_version` in the sketch) namespaces saved configs.
- Coordinates are in table units (mm); the table is 520 × 225 with origin at a corner, and patterns often center at (0, 0) — check how the sketch maps them before assuming.
- Paths are arrays of `[x, y]` points; `@markroland/path-helper` provides path utilities.
