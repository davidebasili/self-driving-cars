import { Track, WORLD } from './track.js';
import { Population, GEN_STEPS } from './sim.js';
import { renderTrackLayer, drawWorld, drawNetwork, drawChart, fitCanvas } from './render.js';

const $ = id => document.getElementById(id);
const fmt = (v, d = 2) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

const params = new URLSearchParams(location.search);
const state = {
  speed: 1,
  running: true,
  skipping: false,
  allSensors: false,
  trail: [],
  trailCar: null,
};

let track, layer, pop;
let worldCtx, netCtx, chartCtx;
let view = { scale: 1, ox: 0, oy: 0 };
let sizes = { net: [0, 0], chart: [0, 0] };

function readOpts() {
  return {
    size: +$('opt-size').value,
    hidden: +$('opt-hidden').value,
    mutation: +$('opt-mutation').value,
    spread: $('opt-spread').checked,
  };
}

function newSeed() { return (Math.random() * 2 ** 31) | 0; }

function setTrack(seed) {
  track = new Track(seed);
  layer = renderTrackLayer(track);
}

function resetAll() {
  setTrack(params.has('seed') ? +params.get('seed') : newSeed());
  pop = new Population(track, readOpts());
  state.trail = [];
  drawChart(chartCtx, ...sizes.chart, pop.history);
  updateStats();
}

function resize() {
  const wrap = $('canvas-wrap');
  const parent = wrap.parentElement;
  const cs = getComputedStyle(parent);
  const avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  // la pista non deve superare circa tre quarti dell'altezza della finestra
  const maxW = Math.max(320, window.innerHeight * 0.78) * (WORLD.w / WORLD.h);
  const w = Math.floor(Math.min(avail, maxW));
  wrap.style.width = w + 'px';
  const h = Math.round(w * (WORLD.h / WORLD.w));
  worldCtx = fitCanvas($('world'), w, h);
  $('world').style.height = h + 'px';
  view = { scale: w / WORLD.w, ox: 0, oy: 0 };

  let netH = 0;
  for (const [id, key, ratio] of [['net', 'net', 0.6], ['chart', 'chart', 0.62]]) {
    const cv = $(id);
    const cw = cv.parentElement.clientWidth;
    let ch = Math.round(cw * ratio);
    if (key === 'net') netH = ch;
    else if (window.innerWidth > 1020) ch = netH; // stessa altezza quando sono affiancati
    else ch = Math.min(ch, 300);
    cv.style.height = ch + 'px';
    const ctx = fitCanvas(cv, cw, ch);
    if (key === 'net') netCtx = ctx; else chartCtx = ctx;
    sizes[key] = [cw, ch];
  }
  if (pop) drawChart(chartCtx, ...sizes.chart, pop.history);
}

function endGeneration() {
  pop.evolve();
  state.trail = [];
  drawChart(chartCtx, ...sizes.chart, pop.history);
  $('mut-val').textContent = fmt(pop.opts.mutation);
}

function simulate(steps) {
  for (let i = 0; i < steps; i++) {
    if (pop.step()) { endGeneration(); break; }
    if (i % 2 === 0) trackLeader();
  }
}

function trackLeader() {
  const l = pop.leader();
  if (l !== state.trailCar) { state.trail = []; state.trailCar = l; }
  if (l.alive) {
    state.trail.push({ x: l.x, y: l.y });
    if (state.trail.length > 90) state.trail.shift();
  }
}

function updateStats() {
  const L = track.length;
  const leader = pop.leader();
  const laps = leader.progress / L;
  const record = Math.max(pop.record, laps);
  if (pop.firstLapGen === null && laps >= 1) pop.firstLapGen = pop.generation;
  $('gen').textContent = pop.generation;
  $('alive').textContent = `${pop.aliveCount} / ${pop.cars.length}`;
  $('leader-laps').textContent = fmt(Math.max(0, laps));
  $('record').textContent = fmt(record) + ' giri';
  $('first-lap').textContent = pop.firstLapGen ? `gen. ${pop.firstLapGen}` : 'non ancora';
  const t = pop.steps / GEN_STEPS;
  $('timer-bar').style.width = (t * 100).toFixed(1) + '%';
  $('timer-text').textContent = `${Math.floor(pop.steps / 60)} / ${GEN_STEPS / 60} s`;
}

function frame() {
  if (state.skipping) {
    // calcola il resto della generazione a blocchi, senza bloccare la pagina
    const start = performance.now();
    const gen = pop.generation;
    while (performance.now() - start < 28 && pop.generation === gen) simulate(1);
    if (pop.generation !== gen) { state.skipping = false; $('skip').disabled = false; }
  } else if (state.running) {
    simulate(state.speed);
  }

  const leader = pop.leader();
  drawWorld(worldCtx, view, layer, pop, leader, { allSensors: state.allSensors, trail: state.trail });
  drawNetwork(netCtx, ...sizes.net, leader.brain);
  updateStats();
  requestAnimationFrame(frame);
}

function bind() {
  $('play').addEventListener('click', () => {
    state.running = !state.running;
    $('play').textContent = state.running ? 'Pausa' : 'Riprendi';
  });
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('active', x === b));
    state.speed = +b.dataset.speed;
  }));
  $('skip').addEventListener('click', () => { state.skipping = true; $('skip').disabled = true; });
  $('new-track').addEventListener('click', () => {
    setTrack(newSeed());
    pop.setTrack(track);
    state.trail = [];
  });
  $('reset').addEventListener('click', resetAll);
  $('opt-mutation').addEventListener('input', e => {
    pop.opts.mutation = +e.target.value;
    $('mut-val').textContent = fmt(+e.target.value);
  });
  $('opt-sensors').addEventListener('change', e => { state.allSensors = e.target.checked; });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, select, button')) return;
    if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
  });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 80); });
}

resize();
bind();
resetAll();
requestAnimationFrame(frame);

// accesso per i test automatici
window.__sim = { get pop() { return pop; }, get track() { return track; }, simulate, endGeneration };
