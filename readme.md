# Sand Table Pattern Maker

![Sand Table](sand_table_pattern_maker.jpg)

[Launch Pattern Maker](https://markroland.github.io/sand-table-pattern-maker/)

This is part of my [Sand Table Build](https://markroland.com/portfolio/sand-table)

Built with [p5.js](https://p5js.org)

## Installation

```sh
npm install
npm run dev
```

## OctoPrint Plugin

This fork can run inside [OctoPrint](https://octoprint.org) as a "Sand Table" tab, so patterns can be
designed and sent straight to the table's printer queue.

 - **Download** saves the G-code, as in the standalone app.
 - **Send to OctoPrint** uploads the G-code and selects it.
 - **Send and Print** uploads, selects and starts the print (after a confirmation).
 - Sending is blocked if the pattern extends beyond the table.

Table size, ball size and speed are set in `src/js/env.js`.

### Install and deploy to a Raspberry Pi

```sh
cp scripts/deploy.env.example scripts/deploy.env   # set PI_HOST (e.g. pi@octopi.local)
scripts/deploy-pi.sh --install                      # first time: build, rsync, pip install -e
```

Then restart OctoPrint. For later changes run `scripts/deploy-pi.sh` and hard-refresh the browser;
add `--restart` when the Python plugin or its template changed. The script builds the app with
`npm run build:octoprint`, so Node is only needed on your computer, not on the Pi.

## Run using NPM

```sh
node sand-pattern.mjs --pattern=circle > circle.json
```

Or using the `bin` command:

```sh
sand-pattern --pattern=circle > circle.json
```

## Controls

 - Press "o" to toggle an overlay of the pattern settings in the canvas
 - Press "c" to toggle the live coordinates and plotter mechanism view
 - Press "d" to download a heightmap PNG of the pattern.
 - Press "p" to play/pause playback of pattern.

## How to Build a New Pattern

```sh
git branch pattern/{NewPatternName}
git checkout pattern/{NewPatternName}
node ./scripts/create-new.js {NewPatternName}
```

Pattern classes are made up of at least 4 methods:

 - **constructor** - The class constructor defines a few aspect of the class including:
   - `this.key` - Used for identifying the class's properties in the main sketch file
   - `this.name` - Used for referencing the pattern in the UI.
   - `this.config` - This is an object that defines the pattern's input configuration options.
   - `this.path` - Initializes the pattern's output path coordinates
 - **draw** - This class is called by the main sketch to draw the pattern. It reads and
   updates the UI input values and sends the input to the class's `calc` method.
 - **calc** - This is where the algorithm for the pattern is implemented. Using the selected
   inputs, the method returns the coordinates for the complete path.

Once you've completed your design, submit a Pull Request and if it works, I'll merge it in. Thanks in advance!

## Optimize a THR track

When creating tracks, it may be that there are far too many points than necessary - the sand table
may not be able to render the track with the precision specified. Since each instruction is processed
this may lead to an unnecessarily slow drawing time. In order to prevent this I have created a THR
optimization script that uses the drawing devices table and ball size to simplify the path to avoid
unnecessary drawing steps.

```sh
node ./scripts/optimize-thr.mjs {path_to_thr_file}
```

## Patterns

- XY Coordinates
- Circle
- Concentric Morph (Spiral from Table Rectangle to Circle)
- Cross
- Cycloid ([Epicycloid](https://en.wikipedia.org/wiki/Epicycloid), [Hypocycloid](https://en.wikipedia.org/wiki/Hypocycloid), [Hypotrochoid](https://en.wikipedia.org/wiki/Hypotrochoid))
- Curvature
- Diameters
- Free Draw
- Easter Eggs ([Reference](https://math.stackexchange.com/questions/3375853/parametric-equations-for-a-true-egg-shape))
- Farris Curve ([Reference](http://www.sineofthetimes.org/the-art-of-parametric-equations-2/))
- Fermat's Spiral ([Reference](https://en.wikipedia.org/wiki/Fermat%27s_spiral))
- Fibonacci
- Fibonacci Lollipops
- Frames (Border Patterns)
- G-Code
- Gravity
- Harmonograph ([Reference](https://en.wikipedia.org/wiki/Harmonograph))
- Heart ([Reference](http://mathworld.wolfram.com/HeartCurve.html))
- Karesansui (Rock Garden Islands and Waves)
- Space Filling Curves (Hilbert and Moore, fitted to a rectangle) \[[1](https://en.wikipedia.org/wiki/Space-filling_curve)\] \[[2](https://github.com/jakubcerveny/gilbert)\]
- Lissajous Curve ([Lissajous Curves](https://en.wikipedia.org/wiki/Lissajous_curve))
- Mountain Ranges (Layered Ridges and Sun)
- Parametric ([Butterfly Curve](https://en.wikipedia.org/wiki/Butterfly_curve_(transcendental)))
- Pipes (Maze Traced as One Continuous Pipe)
- Rectangle
- Rhodonea (Rose) Curve ([Rose Curve](https://en.wikipedia.org/wiki/Rose_(mathematics)))
- Shape Morph
- Shape Spin
- Spiral
- Spiral (Logarithmic) ([Reference](https://en.wikipedia.org/wiki/Logarithmic_spiral))
- Spokes
- Star
- Strange Attractor (Lorenz, Aizawa, Dadras) ([Reference](https://en.wikipedia.org/wiki/Attractor#Strange_attractor))
- Superellipse \[[1](https://en.wikipedia.org/wiki/Superellipse)\] \[[2](https://mathworld.wolfram.com/Superellipse.html)\] \[[3](https://thecodingtrain.com/CodingChallenges/019-superellipse.html)\]
- Text
- Theta Rho Coordinates
- Wiggly Spiral
- Zig Zag

## License

[![Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://i.creativecommons.org/l/by-nd/2.0/88x31.png)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

This work is licensed under a [Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/) License.

This work makes use of [p5.js](https://p5js.org), which carries a [GNU Lesser General Public License](https://p5js.org/copyright.html).
