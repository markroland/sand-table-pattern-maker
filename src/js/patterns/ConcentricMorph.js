/**
 * Concentric Morph.
 *
 * One continuous spiral that winds in from the table edge to the middle. The
 * outer turn is a rounded rectangle that fills the table; as it winds inward
 * each turn is shrunk and gradually morphs toward a circle, optionally twisting
 * a little further with every turn.
 *
 * Every turn is a superellipse, |x / a|^n + |y / b|^n = 1: n = 2 is an ellipse
 * and a large n is a rounded rectangle.
 *
 * With Fill Corners on, the shape is grown until the outer turn would pass
 * through the table's corners. The part that sticks out is pressed onto the
 * table edge, so the first few turns run along the border and square off into
 * the corners instead of leaving them empty.
 *
 * Reverse draws it from the middle out.
 */

import { clampPath } from '../fitToTable.js';

const TAU = Math.PI * 2;
const STEPS_PER_TURN = 180;
const OUTLINE_SAMPLES = 72; // points used to measure how far a turn reaches
const WOBBLE_LOBES = 12;

/** Point on a superellipse with semi-axes a and b, at parameter t */
function superellipse(a, b, n, t) {
  const c = Math.cos(t);
  const s = Math.sin(t);
  const p = 2 / n;
  return [a * Math.sign(c) * Math.pow(Math.abs(c), p), b * Math.sign(s) * Math.pow(Math.abs(s), p)];
}

class ConcentricMorph {

  constructor(env) {
    this.key = "concentricmorph";
    this.name = "Concentric Morph";
    this.env = env;
    this.fillsTable = true; // spans the table edge to edge itself: hides "Fill the table"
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
      "rings": slider("Rings", 11, 24, 13, 1),
      "edge": slider("Edge Shape", 0, 1, 0.6, 0.05),
      "center": slider("Center Shape", 0, 1, 0.7, 0.05),
      "twist": slider("Twist", -180, 180, 30, 1),
      "wobble": slider("Wobble", 0, 1, 0, 0.05),
      "fill": {
        "name": "Fill Corners",
        "value": null,
        "input": {
          "type": "createCheckbox",
          "attributes": [{
            "type": "checkbox",
            "checked": true
          }],
          "params": [0, 1, 1],
          "displayValue": false
        }
      },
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
    this.config.rings.value = read(1);
    this.config.edge.value = read(2);
    this.config.center.value = read(3);
    this.config.twist.value = read(4);
    this.config.wobble.value = read(5);
    this.config.fill.value = document.querySelector('#pattern-controls > div:nth-child(6) > input[type=checkbox]').checked;

    // Display selected values
    const show = (n, text) => {
      document.querySelector('#pattern-controls > div.pattern-control:nth-child(' + n + ') > span').innerHTML = text;
    };
    show(1, this.config.rings.value);
    show(2, this.config.edge.value);
    show(3, this.config.center.value);
    show(4, this.config.twist.value + '°');
    show(5, this.config.wobble.value);

    this.path = this.calc(
      this.config.rings.value,
      this.config.edge.value,
      this.config.center.value,
      this.config.twist.value,
      this.config.wobble.value,
      this.config.fill.value
    );

    return this.path;
  }

  /**
   * Calculate the pattern as one path of [x, y] points, centered on (0, 0).
   *
   * @param {number} rings Number of turns of the spiral
   * @param {number} edge 0 = the outer turn is an ellipse, 1 = nearly a rectangle
   * @param {number} center 0 = turns keep the outer shape, 1 = they become circles by the middle
   * @param {number} twist Degrees the innermost turn is rotated from the outer one
   * @param {number} wobble 0 = smooth, 1 = a ripple around every turn
   * @param {boolean} fill Grow the shape to reach the table's corners, pressing the excess onto the edge
   **/
  calc(rings, edge, center, twist, wobble, fill) {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const outerN = 2 + 8 * edge;
    const innermost = 1 / (rings + 1); // size of the last turn, as a fraction of the first
    const total = rings * STEPS_PER_TURN;
    const twistRad = (twist * Math.PI) / 180;

    // The shape that just passes through the table corners is 2^(1/n) times the table
    const grow = fill ? Math.pow(2, 1 / outerN) : 1;

    const path = [];
    for (let i = 0; i <= total; i++) {
      const progress = i / total; // 0 at the table edge, 1 in the middle
      const scale = 1 - (1 - innermost) * progress;
      const morph = center * progress; // how far the shape has become a circle
      const a = halfW + (halfH - halfW) * morph;
      const n = outerN + (2 - outerN) * morph;
      const turn = twistRad * progress;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const rotate = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];

      // Without Fill Corners, shrink a twisted turn just enough to stay on the table
      let fit = 1;
      if (!fill) {
        let reachX = 0;
        let reachY = 0;
        for (let k = 0; k < OUTLINE_SAMPLES; k++) {
          const [x, y] = rotate(superellipse(a, halfH, n, (k / OUTLINE_SAMPLES) * TAU));
          reachX = Math.max(reachX, Math.abs(x));
          reachY = Math.max(reachY, Math.abs(y));
        }
        fit = Math.min(1, halfW / reachX, halfH / reachY);
      }

      const angle = (i / STEPS_PER_TURN) * TAU;
      const ripple = 1 - wobble * 0.05 * (1 - Math.sin(WOBBLE_LOBES * angle)); // never bigger than 1
      const [x, y] = rotate(superellipse(a, halfH, n, angle));
      const size = scale * fit * ripple * grow;
      path.push([x * size, y * size]);
    }

    return fill ? clampPath(path, this.env) : path;
  }
}

export default ConcentricMorph;
