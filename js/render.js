// Disegno: pista, auto, rete neurale del leader e grafico delle generazioni.

import { WORLD } from './track.js';
import { SENSOR_ANGLES, RAY } from './sim.js';

export const C = {
  paper: '#f2ede3',
  gridLine: '#e2dacb',
  ink: '#1e1c19',
  inkSoft: '#6f6a61',
  asphalt: '#2c2b29',
  asphaltEdge: '#3a3835',
  kerbRed: '#c8402a',
  kerbWhite: '#f6f1e7',
  car: '#e9dfcb',
  leader: '#ff6b1a',
  dead: '#9c968b',
  pos: '#e0561f',
  neg: '#2f6db5',
};

export function fitCanvas(canvas, cssW, cssH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// Sfondo statico della pista, ridisegnato solo quando cambia la pista.
export function renderTrackLayer(track) {
  const c = document.createElement('canvas');
  const S = 2; // doppia risoluzione per schermi retina
  c.width = WORLD.w * S; c.height = WORLD.h * S;
  const ctx = c.getContext('2d');
  ctx.scale(S, S);
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.strokeStyle = C.gridLine;
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD.w; x += 20) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, WORLD.h); ctx.stroke(); }
  for (let y = 0; y <= WORLD.h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(WORLD.w, y + 0.5); ctx.stroke(); }

  ctx.lineJoin = 'round';
  // cordoli bianchi e rossi
  track.tracePath(ctx);
  ctx.lineWidth = track.width + 8;
  ctx.strokeStyle = C.kerbWhite;
  ctx.stroke();
  ctx.setLineDash([12, 12]);
  ctx.strokeStyle = C.kerbRed;
  ctx.stroke();
  ctx.setLineDash([]);
  // asfalto
  ctx.lineWidth = track.width;
  ctx.strokeStyle = C.asphalt;
  ctx.stroke();
  // linea di mezzeria
  ctx.lineWidth = 1.2;
  ctx.setLineDash([10, 14]);
  ctx.strokeStyle = 'rgba(246,241,231,0.22)';
  ctx.stroke();
  ctx.setLineDash([]);
  return c;
}

function carShape(ctx, car, fill, stroke) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(-8, -4, 16, 8, 2.5);
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  // parabrezza
  ctx.fillStyle = 'rgba(30,28,25,0.55)';
  ctx.fillRect(1.5, -3, 3, 6);
  ctx.restore();
}

function deadShape(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.strokeStyle = C.dead;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-7.5, -3.5, 15, 7, 2);
  ctx.moveTo(-4, -3.5); ctx.lineTo(4, 3.5);
  ctx.moveTo(4, -3.5); ctx.lineTo(-4, 3.5);
  ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx, view, layer, pop, leader, opts) {
  const { scale, ox, oy } = view;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  ctx.drawImage(layer, 0, 0, WORLD.w, WORLD.h);

  // auto eliminate
  ctx.globalAlpha = 0.7;
  for (const c of pop.cars) if (!c.alive) deadShape(ctx, c);
  ctx.globalAlpha = 1;

  // sensori di tutte le auto (opzionale)
  if (opts.allSensors) {
    ctx.strokeStyle = 'rgba(255,190,120,0.18)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const c of pop.cars) {
      if (!c.alive || c === leader) continue;
      for (let i = 0; i < SENSOR_ANGLES.length; i++) {
        const a = c.angle + SENSOR_ANGLES[i];
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a) * c.sensors[i], c.y + Math.sin(a) * c.sensors[i]);
      }
    }
    ctx.stroke();
  }

  // auto vive
  ctx.globalAlpha = 0.8;
  for (const c of pop.cars) if (c.alive && c !== leader) carShape(ctx, c, C.car);
  ctx.globalAlpha = 1;

  // scia del leader
  if (opts.trail && opts.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,107,26,0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    opts.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }

  // sensori del leader: più il muro è vicino, più il raggio diventa rosso
  if (leader && leader.alive) {
    for (let i = 0; i < SENSOR_ANGLES.length; i++) {
      const a = leader.angle + SENSOR_ANGLES[i];
      const d = leader.sensors[i];
      const t = 1 - d / RAY;
      const hx = leader.x + Math.cos(a) * d, hy = leader.y + Math.sin(a) * d;
      ctx.strokeStyle = sensorColor(t, 0.9);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(leader.x, leader.y); ctx.lineTo(hx, hy); ctx.stroke();
      if (d < RAY) {
        ctx.fillStyle = sensorColor(t, 1);
        ctx.beginPath(); ctx.arc(hx, hy, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // alone
    ctx.fillStyle = 'rgba(255,107,26,0.18)';
    ctx.beginPath(); ctx.arc(leader.x, leader.y, 16, 0, Math.PI * 2); ctx.fill();
    carShape(ctx, leader, C.leader, '#fff4e8');
  }
  ctx.restore();
}

export function sensorColor(t, alpha) {
  // da giallo sabbia (lontano) a rosso (vicino)
  const r = Math.round(240 + 15 * t), g = Math.round(205 - 165 * t), b = Math.round(120 - 90 * t);
  return `rgba(${r},${g},${b},${alpha})`;
}

const IN_LABELS = ['S1 sx', 'S2', 'S3', 'S4 dritto', 'S5', 'S6', 'S7 dx', 'velocità'];
const OUT_LABELS = ['sterzo', 'gas'];

export function drawNetwork(ctx, w, h, brain) {
  ctx.clearRect(0, 0, w, h);
  if (!brain) return;
  const sizes = brain.sizes;
  const padL = 82, padR = 62, padY = 16;
  const colX = sizes.map((_, l) => padL + ((w - padL - padR) * l) / (sizes.length - 1));
  const nodeY = (l, i) => padY + ((h - padY * 2) * (i + 0.5)) / sizes[l];

  for (let l = 0; l < sizes.length - 1; l++) {
    for (let i = 0; i < sizes[l]; i++) {
      for (let j = 0; j < sizes[l + 1]; j++) {
        const wgt = brain.weight(l, i, j);
        const a = Math.min(1, Math.abs(wgt) / 2.2);
        ctx.strokeStyle = wgt > 0 ? `rgba(224,86,31,${0.08 + a * 0.7})` : `rgba(47,109,181,${0.08 + a * 0.7})`;
        ctx.lineWidth = 0.4 + a * 2;
        ctx.beginPath();
        ctx.moveTo(colX[l], nodeY(l, i));
        ctx.lineTo(colX[l + 1], nodeY(l + 1, j));
        ctx.stroke();
      }
    }
  }
  ctx.font = '11px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  for (let l = 0; l < sizes.length; l++) {
    for (let i = 0; i < sizes[l]; i++) {
      const v = brain.acts[l][i];
      const x = colX[l], y = nodeY(l, i);
      const r = l === 1 ? 6 : 7;
      ctx.fillStyle = activationColor(v);
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.ink;
      if (l === 0) { ctx.textAlign = 'right'; ctx.fillText(IN_LABELS[i] ?? '', x - 12, y + 4); }
      if (l === sizes.length - 1) {
        ctx.textAlign = 'left';
        ctx.fillText(OUT_LABELS[i], x + 12, y);
        ctx.fillStyle = C.inkSoft;
        ctx.fillText((v >= 0 ? '+' : '') + v.toFixed(2), x + 12, y + 13);
      }
    }
  }
}

function activationColor(v) {
  // -1 blu, 0 carta, +1 arancio
  const t = Math.max(-1, Math.min(1, v));
  const base = [242, 237, 227];
  const tgt = t >= 0 ? [224, 86, 31] : [47, 109, 181];
  const k = Math.abs(t);
  const c = base.map((b, i) => Math.round(b + (tgt[i] - b) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function drawChart(ctx, w, h, history) {
  ctx.clearRect(0, 0, w, h);
  const padL = 34, padR = 10, padT = 10, padB = 24;
  const iw = w - padL - padR, ih = h - padT - padB;
  const maxY = Math.max(1, Math.ceil(Math.max(0, ...history.map(p => p.best))));
  const n = Math.max(history.length, 10);
  const X = i => padL + (iw * i) / (n - 1 || 1);
  const Y = v => padT + ih - (ih * v) / maxY;

  ctx.font = '10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = C.inkSoft;
  ctx.strokeStyle = C.gridLine;
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  const stepY = maxY <= 4 ? 1 : Math.ceil(maxY / 4);
  for (let v = 0; v <= maxY; v += stepY) {
    const y = Math.round(Y(v)) + 0.5;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillText(String(v), padL - 6, y + 3);
  }
  ctx.textAlign = 'center';
  const stepX = Math.max(1, Math.ceil(n / 6));
  for (let i = 0; i < n; i += stepX) ctx.fillText(String(i + 1), X(i), h - 8);

  if (!history.length) {
    ctx.fillStyle = C.inkSoft;
    ctx.fillText('in attesa della prima generazione', padL + iw / 2, padT + ih / 2);
    return;
  }
  const line = (key, color, width) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
    ctx.beginPath();
    history.forEach((p, i) => (i ? ctx.lineTo(X(i), Y(p[key])) : ctx.moveTo(X(i), Y(p[key]))));
    ctx.stroke();
    if (history.length === 1) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(X(0), Y(history[0][key]), 3, 0, 7); ctx.fill(); }
  };
  line('avg', C.neg, 1.6);
  line('best', C.pos, 2.2);
}
