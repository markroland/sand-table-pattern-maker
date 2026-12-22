/**
 * Pipes (like the old Windows screen saver).
 *
 * A random maze (a spanning tree of grid cells) is generated, then the ball
 * traces all the way around it, hugging both sides of every corridor. Cutting
 * each cell into 2 x 2 sub-cells makes this one closed loop that visits every
 * sub-cell exactly once, so the pattern covers the whole table in a single
 * line with no crossings and no retracing.
 *
 * The loop is stretched so its outer tracks sit on the table edge. Neighbouring
 * tracks on either side of a corridor are one corridor width apart, so keep the
 * Corridor Width at the ball diameter or more to leave room for the ball.
 */

import { roundCorners } from './utils/Rounding.js';

// How round the corners are when Round Corners is on (0 = sharp, 1 = fully round)
const ROUNDING = 0.5;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Pipes {

  constructor(env) {
    this.key = "pipes";
    this.name = "Pipes";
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
      "seed": slider("Seed", 1, 999, 1, 1),
      // From one ball width up to where the maze is still about 9 x 4 cells
      "corridor": slider("Corridor Width", env.ball.diameter, Math.round(this.height / 8), Math.round(1.5 * env.ball.diameter), 1),
      "branchiness": slider("Branchiness", 0, 1, 0.3, 0.05),
      "rounded": {
        "name": "Round Corners",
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
    this.config.seed.value = read(1);
    this.config.corridor.value = read(2);
    this.config.branchiness.value = read(3);
    this.config.rounded.value = document.querySelector('#pattern-controls > div:nth-child(4) > input[type=checkbox]').checked;

    // Display selected values
    const show = (n, text) => {
      document.querySelector('#pattern-controls > div.pattern-control:nth-child(' + n + ') > span').innerHTML = text;
    };
    show(1, this.config.seed.value);
    show(2, this.config.corridor.value + ' mm');
    show(3, this.config.branchiness.value);

    this.path = this.calc(
      this.config.seed.value,
      this.config.corridor.value,
      this.config.branchiness.value,
      this.config.rounded.value
    );

    return this.path;
  }

  /** Number of maze cells across and down for a corridor width (a cell is two corridors wide) */
  grid(corridor) {
    return {
      cols: Math.max(2, Math.round(this.width / (2 * corridor))),
      rows: Math.max(2, Math.round(this.height / (2 * corridor)))
    };
  }

  /**
   * Calculate the pattern as one closed path of [x, y] points,
   * centered on (0, 0).
   **/
  calc(seed, corridor, branchiness, rounded) {
    const rounding = rounded ? ROUNDING : 0;
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const { cols, rows } = this.grid(corridor);
    const rand = mulberry32(seed);

    // Maze: grow a spanning tree. Always extending the newest cell makes long
    // winding corridors; picking a random active cell makes it branchier.
    // openE[r][c]: cell (c, r) is joined to (c + 1, r); openS: to (c, r + 1)
    const openE = Array.from({ length: rows }, () => new Array(cols).fill(false));
    const openS = Array.from({ length: rows }, () => new Array(cols).fill(false));
    const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
    const startC = Math.floor(rand() * cols);
    const startR = Math.floor(rand() * rows);
    seen[startR][startC] = true;
    const active = [[startC, startR]];
    while (active.length) {
      const k = rand() < branchiness ? Math.floor(rand() * active.length) : active.length - 1;
      const [c, r] = active[k];
      const next = [];
      if (c > 0 && !seen[r][c - 1]) next.push([c - 1, r, 'W']);
      if (c < cols - 1 && !seen[r][c + 1]) next.push([c + 1, r, 'E']);
      if (r > 0 && !seen[r - 1][c]) next.push([c, r - 1, 'N']);
      if (r < rows - 1 && !seen[r + 1][c]) next.push([c, r + 1, 'S']);
      if (!next.length) {
        active[k] = active[active.length - 1];
        active.pop();
        continue;
      }
      const [nc, nr, dir] = next[Math.floor(rand() * next.length)];
      if (dir === 'E') openE[r][c] = true;
      if (dir === 'W') openE[r][nc] = true;
      if (dir === 'S') openS[r][c] = true;
      if (dir === 'N') openS[nr][c] = true;
      seen[nr][nc] = true;
      active.push([nc, nr]);
    }

    // Trace around the maze on a grid twice as fine. A step inside a cell is
    // allowed unless it would cross a corridor leaving that cell; a step
    // between two cells is only allowed alongside a corridor joining them.
    const nx = cols * 2;
    const ny = rows * 2;
    const horizontal = (i, j) => { // (i, j) -> (i + 1, j)
      const c = i >> 1;
      const r = j >> 1;
      if (i % 2 === 1) return openE[r][c];
      return j % 2 === 0 ? !(r > 0 && openS[r - 1][c]) : !(r < rows - 1 && openS[r][c]);
    };
    const vertical = (i, j) => { // (i, j) -> (i, j + 1)
      const c = i >> 1;
      const r = j >> 1;
      if (j % 2 === 1) return openS[r][c];
      return i % 2 === 0 ? !(c > 0 && openE[r][c - 1]) : !(c < cols - 1 && openE[r][c]);
    };
    const neighbours = (i, j) => {
      const out = [];
      if (i + 1 < nx && horizontal(i, j)) out.push([i + 1, j]);
      if (i > 0 && horizontal(i - 1, j)) out.push([i - 1, j]);
      if (j + 1 < ny && vertical(i, j)) out.push([i, j + 1]);
      if (j > 0 && vertical(i, j - 1)) out.push([i, j - 1]);
      return out;
    };

    // Walk the loop from the top-left corner until it closes
    const loop = [[0, 0]];
    let prev = null;
    let cur = [0, 0];
    for (let guard = 0; guard <= nx * ny; guard++) {
      const options = neighbours(cur[0], cur[1]).filter((n) => !prev || n[0] !== prev[0] || n[1] !== prev[1]);
      const step = options[0];
      prev = cur;
      cur = step;
      if (cur[0] === 0 && cur[1] === 0) {
        break;
      }
      loop.push(cur);
    }

    // Stretch the loop so its outer tracks sit on the table edge
    const toTable = ([i, j]) => [
      -halfW + (i * this.width) / (nx - 1),
      halfH - (j * this.height) / (ny - 1)
    ];

    // Keep only the corners of the loop, round them and close the loop
    return roundCorners(loop.map(toTable), rounding, true);
  }
}

export default Pipes;
