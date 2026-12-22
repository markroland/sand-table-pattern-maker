/**
 * Harmonograph.
 *
 * Imitates the drawing machine with swinging pendulums: each axis is driven by
 * two slightly detuned pendulums, and the swing slowly dies away. The result is
 * a woven, spirograph-like line that starts at the table edge and winds in
 * toward the center (Reverse draws it from the center out).
 *
 * The swing is as wide as the table in both directions, so unlike a Lissajous
 * curve it uses the full rectangle.
 *
 * https://en.wikipedia.org/wiki/Harmonograph
 */

const TAU = Math.PI * 2;
const POINTS_PER_WAVE = 24;
const MAX_PASSES = 4; // the drawing ends before any ball-sized square has more passes than this (crossings are fine)
const NEW_PASS_GAP = 6; // half-ball checks of line that must go by before a return to a square is a new pass

class Harmonograph {

  constructor(env) {
    this.key = "harmonograph";
    this.name = "Harmonograph";
    this.env = env;
    this.fillsTable = true; // already spans the table edge to edge: hides "Fill the table"
    this.width = env.table.x.max - env.table.x.min;
    this.height = env.table.y.max - env.table.y.min;

    const slider = (name, min, max, value, step) => ({
      "name": name,
      "value": null,
      "input": {
        "type": "createSlider",
        "params": [min, max, value, step],
        "class": "slider",
        "displayValue": true
      }
    });

    this.config = {
      "freqX": slider("Frequency X", 1, 10, 3, 1),
      "freqY": slider("Frequency Y", 1, 10, 2, 1),
      "detune": slider("Detune", 0, 0.1, 0.02, 0.005),
      "phase": slider("Phase", 0, 360, 90, 1),
      "decay": slider("Decay", 0, 5, 3, 0.1),
      "cycles": slider("Length", 2, 40, 5, 1),
      "reverse": {
        "name": "Reverse",
        "value": null,
        "input": {
          "type": "createCheckbox",
          "attributes": [{
            "type": "checkbox",
            "checked": null
          }],
          "params": [0, 1, 0],
          "displayValue": false
        }
      }
    };

    this.path = [];
  }

  draw() {

    // Update object
    const read = (n) => parseFloat(document.querySelector('#pattern-controls > div:nth-child(' + n + ') > input').value);
    this.config.freqX.value = read(1);
    this.config.freqY.value = read(2);
    this.config.detune.value = read(3);
    this.config.phase.value = read(4);
    this.config.decay.value = read(5);
    this.config.cycles.value = read(6);

    // Display selected values
    const show = (n, text) => {
      document.querySelector('#pattern-controls > div.pattern-control:nth-child(' + n + ') > span').innerHTML = text;
    };
    show(1, this.config.freqX.value);
    show(2, this.config.freqY.value);
    show(3, this.config.detune.value);
    show(4, this.config.phase.value + '°');
    show(5, this.config.decay.value);
    show(6, this.config.cycles.value + ' swings');

    this.path = this.calc(
      this.config.freqX.value,
      this.config.freqY.value,
      this.config.detune.value,
      this.config.phase.value,
      this.config.decay.value,
      this.config.cycles.value
    );

    return this.path;
  }

  /**
   * Calculate the pattern as one path of [x, y] points, centered on (0, 0).
   *
   * @param {number} freqX Swings of the X pendulums per cycle
   * @param {number} freqY Swings of the Y pendulums per cycle
   * @param {number} detune How far the second pendulum on each axis is out of tune (fraction)
   * @param {number} phase Phase of the Y pendulums, in degrees
   * @param {number} decay The swing shrinks to e^-decay of its size by the end
   *   (the drawing stops early if it gets too crowded for the ball)
   * @param {number} cycles How many cycles to draw
   **/
  calc(freqX, freqY, detune, phase, decay, cycles) {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const offset = (phase / 360) * TAU;

    const steps = Math.ceil(cycles * (Math.max(freqX, freqY) * (1 + detune)) * POINTS_PER_WAVE);
    const path = [];

    // The loops pile up wherever the swing shrinks, which is usually the middle.
    // Count how many separate times the line passes through each ball-sized
    // square of the table, and stop before any square gets too many passes.
    // The line is checked every half ball; coming back to a square after at
    // least NEW_PASS_GAP checks away counts as a new pass.
    const ball = this.env.ball.diameter;
    const squares = new Map();
    let checks = 0;
    const crowdedAt = (x, y) => {
      checks++;
      const key = Math.floor((x + halfW) / ball) + ',' + Math.floor((y + halfH) / ball);
      const square = squares.get(key);
      if (!square) {
        squares.set(key, { passes: 1, lastCheck: checks });
        return false;
      }
      if (checks - square.lastCheck > NEW_PASS_GAP) {
        square.passes++;
      }
      square.lastCheck = checks;
      return square.passes > MAX_PASSES;
    };
    let last = null;

    for (let i = 0; i <= steps; i++) {
      const t = (cycles * i) / steps;
      const fade = Math.exp((-decay * t) / cycles);

      // Two pendulums per axis, each half the swing, so the peak is the table edge
      const x = 0.5 * (Math.sin(TAU * freqX * t) + Math.sin(TAU * freqX * (1 + detune) * t));
      const y = 0.5 * (Math.sin(TAU * freqY * t + offset) + Math.sin(TAU * freqY * (1 - detune) * t + offset));
      const point = [halfW * fade * x, halfH * fade * y];

      if (last) {
        // Walk the new segment in half-ball steps
        const length = Math.hypot(point[0] - last[0], point[1] - last[1]);
        const pieces = Math.max(1, Math.ceil(length / (ball / 2)));
        let crowded = false;
        for (let k = 1; k <= pieces && !crowded; k++) {
          const f = k / pieces;
          crowded = crowdedAt(last[0] + (point[0] - last[0]) * f, last[1] + (point[1] - last[1]) * f);
        }
        if (crowded) {
          break;
        }
      }

      path.push(point);
      last = point;
    }

    return path;
  }
}

export default Harmonograph;
