/**
 * Round the corners of a polyline.
 *
 * Collinear points are dropped first, then every corner is cut back by a
 * fraction of its shorter neighbouring side and bridged with a quadratic curve.
 *
 * @param {Array} points [x, y] points
 * @param {number} amount 0 = sharp, 1 = each corner uses half of its shorter side
 * @param {boolean} closed true if the last point joins back to the first
 * @param {number} steps points per rounded corner
 * @returns {Array} new path (for a closed path, ending on its first point)
 */
export function roundCorners(points, amount, closed = false, steps = 8) {
  // Drop repeated points
  const pts = points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
  if (closed && pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) {
    pts.pop();
  }

  // Keep the corners (and the ends of an open path)
  const n = pts.length;
  const corners = pts.filter((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) {
      return true;
    }
    const a = pts[(i + n - 1) % n];
    const b = pts[(i + 1) % n];
    const cross = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
    return Math.abs(cross) > 1e-9;
  });

  const result = [];
  const m = corners.length;
  for (let k = 0; k < m; k++) {
    const p = corners[k];
    if (amount <= 0 || (!closed && (k === 0 || k === m - 1))) {
      result.push(p);
      continue;
    }
    const a = corners[(k + m - 1) % m];
    const b = corners[(k + 1) % m];
    const lenA = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lenB = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const cut = amount * 0.5 * Math.min(lenA, lenB);
    const from = [p[0] + (a[0] - p[0]) * (cut / lenA), p[1] + (a[1] - p[1]) * (cut / lenA)];
    const to = [p[0] + (b[0] - p[0]) * (cut / lenB), p[1] + (b[1] - p[1]) * (cut / lenB)];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      result.push([
        u * u * from[0] + 2 * u * t * p[0] + t * t * to[0],
        u * u * from[1] + 2 * u * t * p[1] + t * t * to[1]
      ]);
    }
  }

  if (closed && result.length) {
    result.push(result[0]);
  }
  return result;
}
