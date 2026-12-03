// Grid path-finding over the backrooms floor plan (A* + string pulling).
import { NAV } from './navgrid.js';

export class NavGrid {
  constructor(radius = 0.45) {
    const { n, cell, x0, z0, bits } = NAV;
    Object.assign(this, { n, cell, x0, z0 });
    const raw = atob(bits);
    const wall = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) wall[i] = (raw.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
    this.wall = wall;

    // Distance (in cells) from the nearest wall: used to inflate walls by the
    // walker's radius and to make paths prefer the middle of corridors.
    const dist = new Float32Array(n * n).fill(1e9);
    const q = new Int32Array(n * n);
    let h = 0, t = 0;
    for (let i = 0; i < n * n; i++) if (wall[i]) { dist[i] = 0; q[t++] = i; }
    while (h < t) {
      const i = q[h++], x = i % n, z = (i / n) | 0, d = dist[i] + 1;
      if (x > 0 && dist[i - 1] > d) { dist[i - 1] = d; q[t++] = i - 1; }
      if (x < n - 1 && dist[i + 1] > d) { dist[i + 1] = d; q[t++] = i + 1; }
      if (z > 0 && dist[i - n] > d) { dist[i - n] = d; q[t++] = i - n; }
      if (z < n - 1 && dist[i + n] > d) { dist[i + n] = d; q[t++] = i + n; }
    }
    this.dist = dist;
    this.setRadius(radius);
  }

  setRadius(r) {
    const rc = r / this.cell;
    this.blocked = new Uint8Array(this.n * this.n);
    for (let i = 0; i < this.blocked.length; i++) this.blocked[i] = this.dist[i] <= rc ? 1 : 0;
    // Outside the building is technically open floor — flood from a known
    // interior point so only the reachable inside counts as walkable.
    const inside = new Uint8Array(this.n * this.n);
    const start = this.idx(8, 17);
    const q = [start]; inside[start] = 1;
    while (q.length) {
      const i = q.pop(), x = i % this.n, z = (i / this.n) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < this.n - 1 ? i + 1 : -1, z > 0 ? i - this.n : -1, z < this.n - 1 ? i + this.n : -1]) {
        if (j >= 0 && !inside[j] && !this.blocked[j]) { inside[j] = 1; q.push(j); }
      }
    }
    for (let i = 0; i < inside.length; i++) if (!inside[i]) this.blocked[i] = 1;
  }

  idx(x, z) {
    const cx = Math.min(this.n - 1, Math.max(0, Math.floor((x - this.x0) / this.cell)));
    const cz = Math.min(this.n - 1, Math.max(0, Math.floor((z - this.z0) / this.cell)));
    return cz * this.n + cx;
  }
  center(i) { return { x: this.x0 + ((i % this.n) + 0.5) * this.cell, z: this.z0 + (((i / this.n) | 0) + 0.5) * this.cell }; }
  walkable(x, z) { return !this.blocked[this.idx(x, z)]; }

  nearestFree(x, z) {
    const s = this.idx(x, z);
    if (!this.blocked[s]) return s;
    const seen = new Set([s]); const q = [s];
    while (q.length) {
      const i = q.shift();
      if (!this.blocked[i]) return i;
      for (const j of [i - 1, i + 1, i - this.n, i + this.n]) if (j >= 0 && j < this.blocked.length && !seen.has(j)) { seen.add(j); q.push(j); }
    }
    return s;
  }

  lineOfSight(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
    const steps = Math.ceil(L / (this.cell * 0.5));
    for (let k = 1; k < steps; k++) if (!this.walkable(a.x + (dx * k) / steps, a.z + (dz * k) / steps)) return false;
    return true;
  }

  findPath(from, to) {
    const n = this.n, start = this.nearestFree(from.x, from.z), goal = this.nearestFree(to.x, to.z);
    const g = new Float32Array(n * n).fill(Infinity), came = new Int32Array(n * n).fill(-1), closed = new Uint8Array(n * n);
    const heap = new MinHeap();
    const gx = goal % n, gz = (goal / n) | 0;
    const hfn = (i) => { const dx = Math.abs((i % n) - gx), dz = Math.abs(((i / n) | 0) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    g[start] = 0; heap.push(start, hfn(start));
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (heap.size) {
      const i = heap.pop();
      if (i === goal) break;
      if (closed[i]) continue; closed[i] = 1;
      const x = i % n, z = (i / n) | 0;
      for (const [dx, dz, c] of dirs) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
        const j = nz * n + nx;
        if (this.blocked[j] || closed[j]) continue;
        if (dx && dz && (this.blocked[z * n + nx] || this.blocked[nz * n + x])) continue;
        const wallPenalty = Math.max(0, 6 - this.dist[j]) * 0.6; // hug corridor centres
        const ng = g[i] + c + wallPenalty;
        if (ng < g[j]) { g[j] = ng; came[j] = i; heap.push(j, ng + hfn(j)); }
      }
    }
    if (came[goal] === -1 && goal !== start) return [from, to];
    const cells = [];
    for (let i = goal; i !== -1; i = came[i]) cells.push(this.center(i));
    cells.reverse();
    cells[0] = { x: from.x, z: from.z };
    cells[cells.length - 1] = { x: to.x, z: to.z };
    // String pulling: keep only the corners that are needed.
    const out = [cells[0]];
    let anchor = 0;
    for (let k = 2; k < cells.length; k++) {
      if (!this.lineOfSight(cells[anchor], cells[k])) { anchor = k - 1; out.push(cells[anchor]); }
    }
    out.push(cells[cells.length - 1]);
    return out;
  }
}

class MinHeap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(k, p) {
    const K = this.k, P = this.p; let i = K.length; K.push(k); P.push(p);
    while (i > 0) { const j = (i - 1) >> 1; if (P[j] <= p) break; K[i] = K[j]; P[i] = P[j]; i = j; }
    K[i] = k; P[i] = p;
  }
  pop() {
    const K = this.k, P = this.p, top = K[0], lk = K.pop(), lp = P.pop();
    if (K.length) {
      let i = 0; const n = K.length;
      while (true) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && P[c + 1] < P[c]) c++;
        if (P[c] >= lp) break;
        K[i] = K[c]; P[i] = P[c]; i = c;
      }
      K[i] = lk; P[i] = lp;
    }
    return top;
  }
}

// Polyline helper: position and length along a path.
export class PathTrack {
  constructor(points) {
    this.pts = points; this.cum = [0];
    for (let i = 1; i < points.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
    this.length = this.cum[this.cum.length - 1];
  }
  at(s) {
    s = Math.max(0, Math.min(this.length, s));
    let i = 1; while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], seg = this.cum[i] - this.cum[i - 1] || 1, u = (s - this.cum[i - 1]) / seg;
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
  }
}
