/**
 * Mountain Ranges.
 *
 * Layered ridge silhouettes, like a misty mountain poster. Each layer is a
 * smooth rolling ridge line running the full width of the table; the layers
 * are joined end to end into one serpentine, back (top) to front (bottom).
 *
 * Nearer ranges hide the ones behind them. Since the ball can't lift, a hidden
 * stretch of a back ridge follows the front ridge that covers it, which is the
 * same groove in the sand. At the table edges, where two neighbouring ranges
 * are both hidden by the same nearer range, that shared stretch is skipped
 * instead of being run out to the edge and back: the nearer range draws it.
 *
 * A fixed sun sits behind the back range, just off center. Its lower part is
 * hidden behind the ridge, so it follows the ridge there.
 *
 * The whole drawing is stretched vertically to fill the table height, so there
 * is no unused space at the top or bottom whatever the Height setting.
 */

const TAU = Math.PI * 2;
const STEP = 4; // mm between samples along a ridge

// The sun: diameter as a fraction of the table height, and its horizontal
// offset from center as a fraction of the table width (positive = right)
const SUN_DIAMETER = 0.2;
const SUN_OFFSET = 0.08;

/** Smooth 2D value noise in [-1, 1], deterministic for a given seed */
function makeNoise(seed) {
  const hash = (ix, iy) => {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
  };
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = fade(x - ix);
    const fy = fade(y - iy);
    const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx;
    const bottom = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

class MountainRanges {

  constructor(env) {
    this.key = "mountainranges";
    this.name = "Mountain Ranges";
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
      "layers": slider("Ranges", 2, 8, 5, 1),
      "height": slider("Height", 10, 150, 70, 1),
      "detail": slider("Detail", 1, 10, 3, 1),
      "roughness": slider("Roughness", 0, 1, 0.2, 0.05),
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
    this.config.layers.value = read(2);
    this.config.height.value = read(3);
    this.config.detail.value = read(4);
    this.config.roughness.value = read(5);

    // Display selected values
    const show = (n, text) => {
      document.querySelector('#pattern-controls > div.pattern-control:nth-child(' + n + ') > span').innerHTML = text;
    };
    show(1, this.config.seed.value);
    show(2, this.config.layers.value);
    show(3, this.config.height.value + ' mm');
    show(4, this.config.detail.value);
    show(5, this.config.roughness.value);

    this.path = this.calc(
      this.config.seed.value,
      this.config.layers.value,
      this.config.height.value,
      this.config.detail.value,
      this.config.roughness.value
    );

    return this.path;
  }

  /**
   * Calculate the pattern as one continuous path of [x, y] points,
   * centered on (0, 0).
   **/
  calc(seed, layers, height, detail, roughness) {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const samples = Math.max(2, Math.ceil(this.width / STEP));
    const sunRadius = (SUN_DIAMETER * this.height) / 2;
    const sunX = SUN_OFFSET * this.width;

    // One smooth ridge height function per layer, back (0) to front (layers-1).
    // Each is normalised so its peaks reach exactly the layer's height.
    const ridges = [];
    for (let i = 0; i < layers; i++) {
      const t = layers === 1 ? 1 : i / (layers - 1);
      const noise = makeNoise(seed * 101 + i * 7919);
      // Nearer ranges are a little busier and taller, for depth
      const freq = detail * (1 + 0.3 * t) * 0.9;
      const g = (u) => {
        const x = u * freq;
        return noise(x, 0.5) + 0.45 * noise(x * 2.3 + 17, 1.5) + roughness * 0.35 * noise(x * 5.7 + 31, 2.5);
      };
      let lo = Infinity;
      let hi = -Infinity;
      for (let s = 0; s <= samples; s++) {
        const v = g(s / samples);
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      const base = -t * 0.9 * halfH;
      const amp = height * (0.7 + 0.6 * t);
      ridges.push((u) => base + amp * (g(u) - lo) / (hi - lo));
    }

    // What you can see of layer i is its own ridge, unless a nearer one is
    // higher. vis[i][s] is that height; own[i][s] is which layer it belongs to.
    const raw = ridges.map((ridge) => Array.from({ length: samples + 1 }, (_, s) => ridge(s / samples)));
    const vis = new Array(layers);
    const own = new Array(layers);
    vis[layers - 1] = raw[layers - 1].slice();
    own[layers - 1] = new Array(samples + 1).fill(layers - 1);
    for (let i = layers - 2; i >= 0; i--) {
      vis[i] = [];
      own[i] = [];
      for (let s = 0; s <= samples; s++) {
        if (raw[i][s] >= vis[i + 1][s]) {
          vis[i][s] = raw[i][s];
          own[i][s] = i;
        } else {
          vis[i][s] = vis[i + 1][s];
          own[i][s] = own[i + 1][s];
        }
      }
    }

    // Stretch vertically so the drawing spans the full table height, leaving
    // headroom above the back range for the sun
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < layers; i++) {
      for (let s = 0; s <= samples; s++) {
        minY = Math.min(minY, vis[i][s]);
        maxY = Math.max(maxY, vis[i][s]);
      }
    }
    const topY = halfH - sunRadius;
    const scale = maxY > minY ? (topY + halfH) / (maxY - minY) : 1;
    const toTable = (v) => (v - minY) * scale - halfH;

    // Height of the back range's silhouette at any x
    const backRidge = (x) => {
      const u = (x + halfW) / this.width;
      let v = -Infinity;
      for (const ridge of ridges) {
        v = Math.max(v, ridge(u));
      }
      return toTable(v);
    };

    // Sun: a closed loop that starts and ends on the back ridge, at the point
    // where the sun's visible arc begins. Wherever the circle dips below the
    // ridge it follows the ridge instead.
    const sunY = Math.min(backRidge(sunX) + 0.35 * sunRadius, halfH - sunRadius);
    const turn = 90;
    const circle = [];
    for (let k = 0; k < turn; k++) {
      const a = -Math.PI / 2 - (k / turn) * TAU;
      const x = sunX + sunRadius * Math.cos(a);
      const y = sunY + sunRadius * Math.sin(a);
      const ridgeY = backRidge(x);
      circle.push({ point: [x, Math.max(y, ridgeY)], hidden: y < ridgeY });
    }
    let start = -1;
    for (let k = 0; k < turn; k++) {
      const before = circle[(k + turn - 1) % turn];
      if (!circle[k].hidden && before.hidden
        && (start < 0 || before.point[0] < circle[(start + turn - 1) % turn].point[0])) {
        start = k;
      }
    }
    let sunLoop = [];
    if (start >= 0) {
      const s = (start + turn - 1) % turn;
      sunLoop = [...circle.slice(s), ...circle.slice(0, s), circle[s]].map((c) => c.point);
    }
    const sunStartU = sunLoop.length ? (sunLoop[0][0] + halfW) / this.width : 0;

    // Where two neighbouring ranges are hidden by the same nearer range at
    // the join between them, they would both run along it out to the edge and
    // back. trim[i] is how many samples to drop from the end of range i and
    // the start of range i+1 so that stretch is only drawn by the nearer range.
    // A range that is entirely hidden is left alone, so the path stays joined.
    const hidden = own.map((o, i) => !o.includes(i));
    const trim = new Array(layers).fill(0);
    for (let i = 0; i < layers - 1; i++) {
      if (hidden[i] || hidden[i + 1]) {
        continue;
      }
      const edge = i % 2 === 0 ? samples : 0;
      const dir = i % 2 === 0 ? -1 : 1;
      let m = 0;
      while (m <= samples && own[i][edge + dir * m] > i + 1) {
        m++;
      }
      trim[i] = m;
    }
    // Keep the whole sun on the path
    if (sunLoop.length) {
      const sunEnd = Math.ceil(((sunX + sunRadius + halfW) / this.width) * samples) + 1;
      trim[0] = Math.min(trim[0], Math.max(0, samples - sunEnd));
    }

    const path = [];
    for (let i = 0; i < layers; i++) {
      // Serpentine: every other range runs right to left
      const order = [];
      for (let s = 0; s <= samples; s++) {
        order.push(i % 2 === 0 ? s : samples - s);
      }
      const head = i > 0 ? trim[i - 1] : 0;
      const tail = i < layers - 1 ? trim[i] : 0;
      let sunDone = i !== 0 || sunLoop.length === 0;

      for (const s of order.slice(head, order.length - tail)) {
        if (!sunDone && s / samples >= sunStartU) {
          path.push(...sunLoop);
          sunDone = true;
        }
        path.push([-halfW + (s / samples) * this.width, toTable(vis[i][s])]);
      }
    }

    return path;
  }
}

export default MountainRanges;
