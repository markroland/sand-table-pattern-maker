# Plan: "Image" pattern (draw real pictures with one continuous ball path)

## Context
Dune Weaver-style tables show actual pictures (portraits, animals, logos), not just generative curves. Sandify's image import only does the horizontal zig-zag with modulated amplitude, which looks like a scan-line image. The goal is a pattern that takes an uploaded image and produces a single continuous path that looks like drawn line art with tonal shading, previewed at ball width before printing.

Key constraint: a sand table has no pen-up. The ball is always carving, so every "travel" between strokes leaves a groove. The whole design is about hiding or reusing those travels.

Resolution: an 8 mm ball on a 520 x 225 mm table is about 65 x 28 ball-widths, so bold, high-contrast images with simple shapes work. Fine detail is not achievable; the preprocessing should simplify aggressively.

## Approach
1. **Input (v1)**: file upload only (p5 `createFileInput` / `loadImage`, client-side, so it works on GitHub Pages and in OctoPrint). URL and text-prompt are later TODO items (CORS, and an AI image service + API key + plugin endpoint).
2. **Preprocess** on an offscreen canvas: grayscale, resize to about 2-3 px per ball width, contrast/threshold/invert controls (sliders in `config`), optional blur to remove detail below the ball width.
3. **Stroke extraction** (the part beyond Sandify):
   - Outlines: threshold, trace contours (marching squares), simplify with Douglas-Peucker (reuse `optimizePath` ideas in the sketch).
   - Shading: hatching whose direction follows the image (or a fixed angle), with line spacing driven by darkness, so darker regions get 2-3 passes (denser grooves) and light regions get none. Spacing is clamped to at least one ball width so lines stay readable.
4. **Single-path routing**: build a graph of all strokes and solve a cheap route (greedy nearest-endpoint, then 2-opt). Where two strokes must be joined, prefer traveling **along an existing stroke** (retrace) or through a dark/hatched region, and only use a bare straight connector as a last resort. This is what makes it look like a picture instead of a scribble.
5. **Fit**: output goes through the existing pipeline unchanged (`raw_path` -> optimize -> optional fill -> clamp in `src/js/fitToTable.js`). Keep the image aspect ratio and center it; the existing "Fill the table" checkbox applies. `fillsTable` stays false.
6. **Preview**: the existing `drawPath` already renders at ball width; add a toggle to show the source image faintly beneath for comparison.

## Files
- New `src/js/patterns/Image.js` (scaffold with `node scripts/create-new.js Image`): `config` (contrast, threshold, detail, shading amount, hatch angle, invert), `draw()` (positional selectors; keep `config` key order in sync), `calc(...)` pure algorithm.
- New `src/js/utils/` helpers: `contours.js` (marching squares), `hatch.js`, `route.js`. Keep them pure so the CLI can reuse them.
- `src/js/patterns/index.js` registration (done by the scaffold); add to the Patterns list in `readme.md`.
- `src/js/sand_table_pattern_maker.js`: only if the pattern needs a file input hook beyond what `config.input` supports (check `draw_pattern_config` and the existing heightmap `imagePath` first; reuse before adding).
- `TODO.md`: track this feature, plus later items (image URL, text-prompt via AI, server-side generation).

## Open risks
- Persistence: an uploaded image can't go in `localStorage` config (size); store only the parameters and ask to re-upload after a reload.
- Path length/point count may be large; run through `optimizePath` and check `path_exceeds_plotter()`.
- Quality depends on the test images; expect to iterate on shading/routing on the real table (go/no-go like the other rectangular patterns).

## Verification
- `npm run dev`; upload a high-contrast image (logo, silhouette, portrait) and a photo; confirm the preview shows outlines + shading as one continuous line at ball width, stays inside the table, and `path_exceeds_plotter()` is false.
- Download G-code and spot-check the `G90` / `G1 F2000` format and absolute moves.
- `npm run lint` shows no new errors beyond the ~53 existing.
- `npm run build:octoprint`, deploy with `scripts/deploy-pi.sh`, hard-refresh, run a real print and judge the result.
