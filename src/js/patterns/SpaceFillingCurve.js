/**
 * Space Filling Curves, fitted to the rectangular table.
 *
 * A single line that visits every point of a grid covering the whole table.
 * The grid is as wide as the table, so unlike a classic Hilbert curve (which
 * needs a square) the curve is stretched edge to edge with evenly spaced tracks.
 *
 * - Hilbert: a generalised Hilbert curve for any rectangle ("gilbert", by
 *   Jakub Cerveny, https://github.com/jakubcerveny/gilbert). Open path.
 * - Moore: four of those curves arranged so the path closes into a loop, so
 *   it starts and ends in the same place.
 *
 * https://en.wikipedia.org/wiki/Space-filling_curve
 */

import { roundCorners } from './utils/Rounding.js';

// How round the corners are when Round Corners is on (0 = sharp, 1 = fully round)
const ROUNDING = 0.5;

const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

/**
 * Generalised Hilbert curve through a rectangle of grid points.
 * Starts at (x, y), runs along the a axis (ax, ay) and spans the b axis (bx, by).
 * Pushes the visited grid points, in order, onto `out`.
 */
function gilbert(out, x, y, ax, ay, bx, by) {
  const w = Math.abs(ax + ay);
  const h = Math.abs(bx + by);
  const dax = sign(ax);
  const day = sign(ay);
  const dbx = sign(bx);
  const dby = sign(by);

  // A single row or column
  if (h === 1) {
    for (let i = 0; i < w; i++) {
      out.push([x, y]);
      x += dax;
      y += day;
    }
    return;
  }
  if (w === 1) {
    for (let i = 0; i < h; i++) {
      out.push([x, y]);
      x += dbx;
      y += dby;
    }
    return;
  }

  let ax2 = Math.floor(ax / 2);
  let ay2 = Math.floor(ay / 2);
  let bx2 = Math.floor(bx / 2);
  let by2 = Math.floor(by / 2);
  const w2 = Math.abs(ax2 + ay2);
  const h2 = Math.abs(bx2 + by2);

  if (2 * w > 3 * h) {
    // Long and thin: split in two along the long side
    if (w2 % 2 && w > 2) {
      ax2 += dax;
      ay2 += day;
    }
    gilbert(out, x, y, ax2, ay2, bx, by);
    gilbert(out, x + ax2, y + ay2, ax - ax2, ay - ay2, bx, by);
  } else {
    // Standard case: one step up, one long step along, one step down
    if (h2 % 2 && h > 2) {
      bx2 += dbx;
      by2 += dby;
    }
    gilbert(out, x, y, bx2, by2, ax2, ay2);
    gilbert(out, x + bx2, y + by2, ax, ay, bx - bx2, by - by2);
    gilbert(
      out,
      x + (ax - dax) + (bx2 - dbx),
      y + (ay - day) + (by2 - dby),
      -bx2, -by2, -(ax - ax2), -(ay - ay2)
    );
  }
}

class SpaceFillingCurve {

  constructor(env) {
    this.key = "spacefillingcurve";
    this.name = "Space Filling Curves";
    this.env = env;
    this.fillsTable = true; // already spans the table edge to edge: hides "Fill the table"
    this.width = env.table.x.max - env.table.x.min;
    this.height = env.table.y.max - env.table.y.min;

    this.config = {
      "curve": {
        "name": "Curve",
        "value": null,
        "input": {
          "type": "createSelect",
          "options": {
            "hilbert": "Hilbert",
            "moore": "Moore (closed loop)"
          }
        }
      },
      "detail": {
        "name": "Detail",
        "value": null,
        "input": {
          "type": "createSlider",
          "params": [1, 8, 4, 1],
          "class": "slider",
          "displayValue": true
        }
      },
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
    this.config.curve.value = document.querySelector('#pattern-controls > div:nth-child(1) > select').value;
    this.config.detail.value = parseInt(document.querySelector('#pattern-controls > div:nth-child(2) > input').value);
    this.config.rounded.value = document.querySelector('#pattern-controls > div:nth-child(3) > input[type=checkbox]').checked;

    // Display selected values
    document.querySelector('#pattern-controls > div.pattern-control:nth-child(2) > span').innerHTML = this.config.detail.value;

    this.path = this.calc(
      this.config.curve.value,
      this.config.detail.value,
      this.config.rounded.value
    );

    return this.path;
  }

  /**
   * Grid size for a level of detail: an even number of rows and columns, with
   * the spacing between tracks about the same in both directions and never
   * less than the ball diameter.
   */
  grid(detail) {
    const maxRows = Math.max(4, 2 * Math.floor((Math.floor(this.height / this.env.ball.diameter) + 1) / 2));
    const rows = Math.min(maxRows, Math.max(4, 2 * Math.round((3 + 3 * detail) / 2)));
    // A multiple of 4, so the Moore curve's quarters are even and never need a diagonal step
    const cols = 4 * Math.round(((rows - 1) * this.width / this.height + 1) / 4);
    return { cols, rows };
  }

  /**
   * Calculate the pattern as one path of [x, y] points, centered on (0, 0).
   **/
  calc(curve, detail, rounded) {
    const { cols, rows } = this.grid(detail);
    const points = [];

    if (curve === "moore") {
      // Four Hilbert curves, one per quarter, chained into a loop
      const w = cols / 2;
      const h = rows / 2;
      gilbert(points, w - 1, h - 1, -w, 0, 0, -h);      // bottom left
      gilbert(points, 0, h, w, 0, 0, h);                // top left
      gilbert(points, w, h, w, 0, 0, h);                // top right
      gilbert(points, cols - 1, h - 1, -w, 0, 0, -h);   // bottom right
      points.push(points[0]);
    } else {
      gilbert(points, 0, 0, cols, 0, 0, rows);
    }

    // Stretch the grid over the table, edge to edge
    const path = points.map(([i, j]) => [
      -this.width / 2 + (i * this.width) / (cols - 1),
      -this.height / 2 + (j * this.height) / (rows - 1)
    ]);

    return roundCorners(path, rounded ? ROUNDING : 0, curve === "moore");
  }
}

export default SpaceFillingCurve;
