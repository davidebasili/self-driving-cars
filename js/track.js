// Pista chiusa generata da un seed: linea centrale, griglia di collisione e proiezione per misurare i progressi.

export const WORLD = { w: 1000, h: 640 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = 360; // punti della linea centrale

export class Track {
  constructor(seed, width = 58) {
    this.seed = seed;
    this.width = width;
    this.points = this.#generate(seed);
    this.#measure();
    this.#rasterize();
  }

  // Cerchio "ondulato": raggio modulato da alcune armoniche con fase casuale.
  // Scarta le forme con curve troppo strette o tratti che si avvicinano troppo.
  #generate(seed) {
    const rnd = mulberry32(seed);
    const cx = WORLD.w / 2, cy = WORLD.h / 2;
    for (let attempt = 0; attempt < 600; attempt++) {
      const harm = [
        { k: 2, a: 0.06 + rnd() * 0.14 },
        { k: 3, a: 0.06 + rnd() * 0.12 },
        { k: 4, a: 0.04 + rnd() * 0.08 },
        { k: 5, a: 0.02 + rnd() * 0.06 },
        { k: 6, a: rnd() * 0.04 },
      ].map(h => ({ ...h, p: rnd() * Math.PI * 2 }));
      const rx = 390 + rnd() * 30, ry = 225 + rnd() * 25;
      const pts = [];
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        let r = 1;
        for (const h of harm) r += h.a * Math.sin(h.k * t + h.p);
        pts.push({ x: cx + Math.cos(t) * rx * r, y: cy + Math.sin(t) * ry * r });
      }
      if (this.#valid(pts)) return pts;
    }
    // ripiego sicuro: ellisse semplice
    return Array.from({ length: N }, (_, i) => {
      const t = (i / N) * Math.PI * 2;
      return { x: cx + Math.cos(t) * 380, y: cy + Math.sin(t) * 220 };
    });
  }

  #valid(pts) {
    const m = this.width / 2 + 18;
    for (const p of pts) {
      if (p.x < m || p.y < m || p.x > WORLD.w - m || p.y > WORLD.h - m) return false;
    }
    // raggio di curvatura minimo
    for (let i = 0; i < N; i++) {
      const a = pts[(i - 3 + N) % N], b = pts[i], c = pts[(i + 3) % N];
      const ab = Math.hypot(b.x - a.x, b.y - a.y);
      const bc = Math.hypot(c.x - b.x, c.y - b.y);
      const ca = Math.hypot(a.x - c.x, a.y - c.y);
      const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
      if (area2 < 1e-6) continue;
      const R = (ab * bc * ca) / (2 * area2);
      if (R < 50) return false;
    }
    // tratti non adiacenti troppo vicini
    const minD = this.width * 1.6;
    for (let i = 0; i < N; i += 2) {
      for (let j = i + 40; j < N; j += 2) {
        if (N - (j - i) < 40) continue;
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < minD) return false;
      }
    }
    return true;
  }

  #measure() {
    this.cum = new Float64Array(N + 1);
    for (let i = 0; i < N; i++) {
      const a = this.points[i], b = this.points[(i + 1) % N];
      this.cum[i + 1] = this.cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
    }
    this.length = this.cum[N];
  }

  tracePath(ctx) {
    ctx.beginPath();
    this.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }

  // Disegna la strada su un canvas nascosto e la legge come mappa: 1 = asfalto, 0 = muro.
  #rasterize() {
    const c = document.createElement('canvas');
    c.width = WORLD.w; c.height = WORLD.h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = this.width;
    ctx.lineJoin = 'round';
    this.tracePath(ctx);
    ctx.stroke();
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    this.road = new Uint8Array(WORLD.w * WORLD.h);
    for (let i = 0; i < this.road.length; i++) this.road[i] = data[i * 4] > 127 ? 1 : 0;
  }

  isRoad(x, y) {
    if (x < 0 || y < 0 || x >= WORLD.w || y >= WORLD.h) return false;
    return this.road[(y | 0) * WORLD.w + (x | 0)] === 1;
  }

  // Distanza dal muro lungo un raggio, a passi di 2 unità.
  raycast(x, y, ang, maxLen) {
    const dx = Math.cos(ang) * 2, dy = Math.sin(ang) * 2;
    let px = x, py = y;
    for (let d = 0; d < maxLen; d += 2) {
      px += dx; py += dy;
      if (!this.isRoad(px, py)) return d;
    }
    return maxLen;
  }

  // Proietta un punto sulla linea centrale. Con un indice di partenza cerca solo lì intorno.
  project(x, y, hint = -1) {
    let from = 0, to = N;
    if (hint >= 0) { from = hint - 12; to = hint + 13; }
    let best = Infinity, bestIdx = 0, bestS = 0;
    for (let k = from; k < to; k++) {
      const i = ((k % N) + N) % N;
      const a = this.points[i], b = this.points[(i + 1) % N];
      const vx = b.x - a.x, vy = b.y - a.y;
      const len2 = vx * vx + vy * vy;
      let t = ((x - a.x) * vx + (y - a.y) * vy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = a.x + vx * t - x, qy = a.y + vy * t - y;
      const d = qx * qx + qy * qy;
      if (d < best) { best = d; bestIdx = i; bestS = this.cum[i] + t * Math.sqrt(len2); }
    }
    return { idx: bestIdx, s: bestS };
  }

  // Posizione e direzione di partenza a una frazione f del giro.
  startPose(f) {
    const i = Math.floor((((f % 1) + 1) % 1) * N);
    const a = this.points[i], b = this.points[(i + 2) % N];
    return { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
}
