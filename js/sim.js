// Auto, sensori e ciclo evolutivo. Nessuna dipendenza dal DOM a parte la pista.

import { Brain } from './nn.js';

export const SENSOR_ANGLES = [-90, -50, -22, 0, 22, 50, 90].map(d => (d * Math.PI) / 180);
export const RAY = 150;
const MAX_SPEED = 4.2;
const ACCEL = 0.12;
const DRAG = 0.985;
const TURN = 0.075;
const HALF_L = 8, HALF_W = 4;
const STALL_STEPS = 180; // 3 secondi senza avanzare = eliminata
export const GEN_STEPS = 60 * 30; // durata massima di una generazione: 30 secondi simulati

export class Car {
  constructor(brain, pose, track) {
    this.brain = brain;
    this.x = pose.x; this.y = pose.y; this.angle = pose.angle;
    this.speed = 0;
    this.alive = true;
    this.sensors = new Float32Array(SENSOR_ANGLES.length);
    this.input = new Float32Array(SENSOR_ANGLES.length + 1);
    const p = track.project(this.x, this.y);
    this.idx = p.idx; this.prevS = p.s;
    this.progress = 0; this.best = 0; this.lastImprove = 0; this.age = 0;
    this.steer = 0; this.gas = 0;
  }

  get fitness() { return this.best; }

  step(track) {
    if (!this.alive) return;
    const n = SENSOR_ANGLES.length;
    for (let i = 0; i < n; i++) {
      const d = track.raycast(this.x, this.y, this.angle + SENSOR_ANGLES[i], RAY);
      this.sensors[i] = d;
      this.input[i] = 1 - d / RAY; // 0 = strada libera, 1 = muro attaccato
    }
    this.input[n] = this.speed / MAX_SPEED;
    const out = this.brain.forward(this.input);
    this.steer = out[0]; this.gas = out[1];

    this.speed = Math.min(MAX_SPEED, Math.max(0, (this.speed + this.gas * ACCEL) * DRAG));
    this.angle += this.steer * TURN * Math.min(1, this.speed / 1.2);
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;
    this.age++;

    if (this.#crashed(track)) { this.alive = false; return; }

    const p = track.project(this.x, this.y, this.idx);
    let ds = p.s - this.prevS;
    if (ds > track.length / 2) ds -= track.length;
    else if (ds < -track.length / 2) ds += track.length;
    this.progress += ds;
    this.idx = p.idx; this.prevS = p.s;
    if (this.progress > this.best + 0.5) { this.best = this.progress; this.lastImprove = this.age; }
    if (this.age - this.lastImprove > STALL_STEPS) this.alive = false;
  }

  #crashed(track) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    for (const [l, w] of [[HALF_L, HALF_W], [HALF_L, -HALF_W], [-HALF_L, HALF_W], [-HALF_L, -HALF_W]]) {
      if (!track.isRoad(this.x + c * l - s * w, this.y + s * l + c * w)) return true;
    }
    return false;
  }
}

export class Population {
  constructor(track, opts) {
    this.track = track;
    this.opts = { size: 120, hidden: 8, mutation: 0.25, spread: true, ...opts };
    this.generation = 1;
    this.history = []; // { best, avg } in giri
    this.record = 0;
    this.firstLapGen = null;
    this.champion = null;
    const sizes = [SENSOR_ANGLES.length + 1, this.opts.hidden, 2];
    this.#spawn(Array.from({ length: this.opts.size }, () => new Brain(sizes)));
  }

  #spawn(brains) {
    const offset = Math.random();
    this.cars = brains.map((b, i) => {
      const f = this.opts.spread ? offset + i / brains.length : 0.0;
      return new Car(b, this.track.startPose(f), this.track);
    });
    this.steps = 0;
  }

  get aliveCount() { return this.cars.reduce((n, c) => n + (c.alive ? 1 : 0), 0); }

  leader() {
    let best = null;
    for (const c of this.cars) {
      if (!c.alive) continue;
      if (!best || c.progress > best.progress) best = c;
    }
    return best || this.cars.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  }

  // Avanza di un passo. Ritorna true quando la generazione è finita.
  step() {
    for (const c of this.cars) c.step(this.track);
    this.steps++;
    return this.aliveCount === 0 || this.steps >= GEN_STEPS;
  }

  // Selezione: il 10% migliore passa invariato, il resto sono copie mutate dei migliori.
  evolve() {
    const L = this.track.length;
    const sorted = [...this.cars].sort((a, b) => b.fitness - a.fitness);
    const best = sorted[0].fitness / L;
    const avg = sorted.reduce((s, c) => s + c.fitness, 0) / sorted.length / L;
    this.history.push({ best, avg });
    if (best >= 1 && this.firstLapGen === null) this.firstLapGen = this.generation;
    if (best >= this.record) { this.record = best; this.champion = sorted[0].brain.clone(); }

    const size = this.opts.size;
    const eliteN = Math.max(2, Math.round(size * 0.1));
    const elites = sorted.slice(0, eliteN).map(c => c.brain);
    const next = elites.map(b => b.clone());
    while (next.length < size) {
      // i primi della classifica vengono scelti più spesso
      const r = Math.random();
      const parent = elites[Math.floor(r * r * eliteN)];
      next.push(parent.mutated(this.opts.mutation));
    }
    this.generation++;
    this.#spawn(next);
  }

  // Cambia pista tenendo i cervelli attuali: utile per vedere se hanno imparato a guidare o solo a memorizzare.
  setTrack(track) {
    this.track = track;
    this.#spawn(this.cars.map(c => c.brain));
  }
}
