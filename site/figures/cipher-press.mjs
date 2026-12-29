// Fig 1: the cipher press. A bookmark card leaves the tray readable, the press
// stamps it with the key set on three dials, and it goes into the vault as
// ciphertext. Built with the anatomy kit (site/vendor/anatomy, MIT).
import fs from 'node:fs';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { icon } from '../icons.mjs';
import { rows } from './samples.mjs';
import * as k from '../vendor/anatomy/iso-kit.mjs';

const KIT = fs.readFileSync(new URL('../vendor/anatomy/iso-kit.mjs', import.meta.url), 'utf8').replace(/^export /gm, '');

const WIDTH = 680;
const HEIGHT = 400;

const PLATE = { x: -172, y: -54, w: 348, d: 108, r: 8 };
const PLATE_H = 10;
const FOOT_H = 5;

const RAILS = [-13, 9];
const RAIL_FROM = -112;
const RAIL_TO = 104;

const TRAY = { x: -162, y: -22, w: 46, d: 44, r: 3 };
const CARD = { x: -13, y: -10, w: 26, d: 20, r: 1.2 };
const CARD_T = 1;
const STACK = 6;
const CARRIAGE_Z = 3;
const CARRIAGE_TOP = 4 + STACK * 1.2 - 1; // the moving card leaves the stack at its own height
const STACK_X = -139;
const PARK = -97;
const PRESS = 0;
const INSIDE = 128;

const POSTS = [{ x: -9, y: -42, w: 18, d: 9, r: 1.5 }, { x: -9, y: 33, w: 18, d: 9, r: 1.5 }];
const BEAM = { x: -12, y: -45, w: 24, d: 90, r: 2 };
const BEAM_Z = 60;
const BEAM_H = 10;
const HEAD = { x: -14, y: -12, w: 28, d: 24, r: 2 };
const HEAD_H = 7;
const HEAD_REST = 32;
const HEAD_PRESSED = CARRIAGE_TOP + CARD_T;
const DIALS = [-26, 0, 26];
const DIAL_R = 7;

const VAULT = { x: 100, y: -42, w: 68, d: 84, r: 4 };
const PLINTH = { x: 96, y: -46, w: 76, d: 92, r: 4 };
const VAULT_Z = 5;
const VAULT_TOP = 66;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners(BEAM, BEAM_Z, BEAM_Z + BEAM_H + 5), ...k.boxCorners(VAULT, 0, VAULT_TOP + 2)],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: 45 }
);

const at = p => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const byDepth = pts => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: 'lo' }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: 'mid' }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: 'mid' }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: 'lo' }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // ruler strip along the near edge, under the card's path
  const strip = { x: -150, y: PLATE.y + PLATE.d - 15, w: 236, d: 7, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: 'lo', crease: 'none' }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
  out.push(L(ticks.minor, { tone: 'lo' }), L(ticks.major, { tone: 'mid' }));
  out.push(D([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }));
  return out.join('');
}

function rails() {
  const out = [];
  for (const y of RAILS) {
    out.push(S(k.slabOf({ x: RAIL_FROM, y, w: RAIL_TO - RAIL_FROM, d: 4, r: 1 }, 0, 3, P, 3, 0.4), { tone: 'mid' }));
    out.push(D([RAIL_FROM + 6, -40, 40].map(x => at([x, y + 2, 3])), { size: 0.4 }));
  }
  const stop = { x: RAIL_FROM - 5, y: -16, w: 5, d: 32, r: 1.2 };
  out.push(S(k.slabOf(stop, 0, 7, P, 3, 0.5), { tone: 'mid' }));
  out.push(D([at([stop.x + 2.5, -11, 7]), at([stop.x + 2.5, 11, 7])], { size: 0.45 }));
  return out.join('');
}

function tray() {
  const out = [];
  out.push(S(k.slabOf(TRAY, 0, 4, P, 4, 0.5), { tone: 'mid' }));
  // back stop and two side guides hold the stack square
  out.push(S(k.slabOf({ x: TRAY.x + 2, y: TRAY.y + 4, w: 3, d: TRAY.d - 8, r: 0.8 }, 4, 12, P, 2, 0.4), { tone: 'mid' }));
  out.push(S(k.slabOf({ x: TRAY.x + 7, y: TRAY.y + 2, w: 34, d: 3, r: 0.8 }, 4, 9, P, 2, 0.4), { tone: 'mid' }));
  for (let i = 0; i < STACK; i++) {
    const z = 4 + i * 1.2;
    const plan = { ...CARD, x: STACK_X + CARD.x + (i % 2 ? 0.6 : 0), y: CARD.y + (i % 3 ? 0.4 : 0) };
    out.push(S(k.slabOf(plan, z, CARD_T, P, 3), { tone: 'hi', crease: 'lo' }));
  }
  out.push(S(k.slabOf({ x: TRAY.x + 7, y: TRAY.y + TRAY.d - 5, w: 34, d: 3, r: 0.8 }, 4, 9, P, 2, 0.4), { tone: 'mid' }));
  out.push(D([at([TRAY.x + 4, TRAY.y + 3, 4]), at([TRAY.x + TRAY.w - 3, TRAY.y + 3, 4]), at([TRAY.x + TRAY.w - 3, TRAY.y + TRAY.d - 3, 4])], { size: 0.45 }));
  return out.join('');
}

function post(plan) {
  const out = [S(k.slabOf({ ...plan, x: plan.x - 3, y: plan.y - 2, w: plan.w + 6, d: plan.d + 4 }, 0, 4, P, 3, 0.5), { tone: 'mid' })];
  out.push(S(k.slabOf(plan, 4, BEAM_Z - 4, P, 3, 0.6), { tone: 'mid' }));
  out.push(L(k.sideSeam(plan, 30, P, 3), { tone: 'faint' }));
  out.push(D(k.corners({ ...plan, x: plan.x - 3, y: plan.y - 2, w: plan.w + 6, d: plan.d + 4 }, 1.6).map(([x, y]) => at([x, y, 4])), { size: 0.45 }));
  return out.join('');
}

function carriage() {
  const plan = { x: -17, y: -17, w: 34, d: 34, r: 3 };
  const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(plan, 3), CARRIAGE_Z, 0.1, P)}" style="filter:blur(4px)"/>`];
  out.push(S(k.slabOf(plan, CARRIAGE_Z, 5, P, 5, 0.6), { tone: 'mid' }));
  out.push(S(k.slabOf(k.insetPlan(plan, 3), CARRIAGE_Z + 5, CARRIAGE_TOP - CARRIAGE_Z - 5, P, 4, 0.4), { tone: 'mid' }));
  out.push(D([-12, -4, 4, 12].map(x => at([x, plan.y + plan.d - 2, CARRIAGE_Z + 5])), { size: 0.4, tone: 'lo' }));
  out.push(L(k.planOutline(k.insetPlan(plan, 5.5), CARRIAGE_TOP, P, 3), { tone: 'faint' }));
  return out.join('');
}

function card() {
  const top = CARD_T + 0.05;
  const plain = [
    L(k.planOutline({ x: -10, y: -7, w: 5, d: 5, r: 1 }, top, P, 3), { tone: 'mid' }),
    L(k.lineOnTop([-3, -5.8], [9, -5.8], top, P), { tone: 'hi' }),
    L(k.lineOnTop([-3, -3.4], [5, -3.4], top, P), { tone: 'mid' }),
    L(k.lineOnTop([-10, 1.5], [10, 1.5], top, P), { tone: 'lo' }),
    L(k.lineOnTop([-10, 4], [6, 4], top, P), { tone: 'lo' })
  ].join('');
  const rows = [-6.5, -3.5, -0.5, 2.5, 5.5].map((y, i) => k.lineOnTop([-10 + (i % 2) * 1.5, y], [10 - (i % 3), y], top, P)).join('');
  const cipher = L(rows, { tone: 'green', dotted: true });
  return `${S(k.slabOf(CARD, 0, CARD_T, P, 3), { tone: 'hi', lit: true, crease: 'lo' })}<g data-face="plain">${plain}</g><g data-face="cipher" style="display:none">${cipher}</g>`;
}

function head() {
  const out = [];
  // two guide rods and the screw rod, from the head up into the beam
  for (const y of [-8, 8]) out.push(S(k.cylinder(0, y, 1.3, HEAD_H, BEAM_Z - HEAD_REST - HEAD_H + 24, P, 14), { tone: 'mid', crease: 'none' }));
  out.push(S(k.cylinder(0, 0, 2.4, HEAD_H, BEAM_Z - HEAD_REST - HEAD_H + 24, P, 20), { tone: 'mid', crease: 'none' }));
  out.push(L([4, 8, 12, 16].map(z => k.sideArc(0, 0, 2.4, HEAD_H + z, P, 12)).join(''), { tone: 'lo' }));
  out.push(S(k.slabOf(HEAD, 0, HEAD_H, P, 4, 0.6), { tone: 'mid' }));
  out.push(S(k.slabOf(k.insetPlan(HEAD, 3), HEAD_H, 1.2, P, 3, 0.3), { tone: 'mid' }));
  out.push(D(k.corners(HEAD, 2.2).map(([x, y]) => at([x, y, HEAD_H])), { size: 0.45 }));
  out.push(L(k.sideSeam(HEAD, 2, P, 4), { tone: 'faint' }));
  return out.join('');
}

function beam() {
  const out = [S(k.slabOf(BEAM, BEAM_Z, BEAM_H, P, 3, 0.8), { tone: 'mid' })];
  out.push(L(k.planOutline(k.insetPlan(BEAM, 3), BEAM_Z + BEAM_H, P, 3), { tone: 'faint' }));
  out.push(D([BEAM.y + 4, BEAM.y + BEAM.d - 4].flatMap(y => [at([BEAM.x + 4, y, BEAM_Z + BEAM_H]), at([BEAM.x + BEAM.w - 4, y, BEAM_Z + BEAM_H])]), { size: 0.45 }));
  return out.join('');
}

const dialTicks = (y, turn) => k.radialTicks(0, y, DIAL_R - 1.6, 24, 6, BEAM_Z + BEAM_H + 4, [1.1, 2.2], P, turn * Math.PI * 2);
const pointer = (y, turn) => {
  const a = turn * Math.PI * 2;
  return k.lineOnTop([0, y], [Math.sin(a) * (DIAL_R - 3), y - Math.cos(a) * (DIAL_R - 3)], BEAM_Z + BEAM_H + 4.05, P);
};

function dials() {
  return DIALS.map((y, i) => {
    const z = BEAM_Z + BEAM_H;
    const t = dialTicks(y, 0);
    return [
      S(k.cylinder(0, y, DIAL_R + 1.4, z, 1, P, 36), { tone: 'mid' }),
      S(k.cylinder(0, y, DIAL_R, z + 1, 3, P, 48, 0.4), { tone: 'hi', crease: 'lo' }),
      L(k.knurl(0, y, DIAL_R, z + 1, z + 4, 40, P, 0.3), { tone: 'lo' }),
      `<g data-dial="${i}">${L(t.minor, { tone: 'lo' })}${L(t.major, { tone: 'mid' })}<path class="iso-line" data-tone="hi" data-free="end" d="${pointer(y, 0)}"/></g>`,
      D([at([0, y, z + 4])], { size: 0.5, tone: 'hi' })
    ].join('');
  }).join('');
}

function vault() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLINTH, 0, VAULT_TOP, P)}"/>`];
  out.push(S(k.slabOf(PLINTH, 0, VAULT_Z, P, 6, 0.8), { tone: 'mid' }));
  out.push(S(k.slabOf(VAULT, VAULT_Z, VAULT_TOP - VAULT_Z, P, 6, 1.4), { tone: 'mid', inner: k.sideSeam(VAULT, 18, P, 6) + k.sideSeam(VAULT, VAULT_TOP - 6, P, 6) }));
  // The vault's flat side is clear of the moving parts and visible at phone sizes.
  const label = k.sideMatrix([VAULT.x + VAULT.w / 2, VAULT.y + VAULT.d], 36, P, 'left');
  out.push(k.faceTextSvg(label, 'AES-256', { size: 10, tone: 'hi', anchor: 'middle' }));
  const fx = VAULT.x + VAULT.w;
  // door on the near face, proud of the body
  const door = { x: fx, y: VAULT.y + 12, w: 2, d: VAULT.d - 24, r: 0.6 };
  out.push(S(k.slabOf(door, 22, 36, P, 2, 0.3), { tone: 'mid' }));
  for (const z of [26, 48]) out.push(S(k.cylinder(fx + 1.2, VAULT.y + VAULT.d - 11, 1.6, z, 6, P, 14), { tone: 'mid' }));
  const wheel = [fx + 2.2, 6, 40];
  out.push(L(k.sideRing(wheel, 8, 'x', P, 32), { tone: 'hi' }));
  out.push(L(k.sideRing(wheel, 6.6, 'x', P, 32), { tone: 'lo' }));
  const spokes = [0, 1, 2].map(i => {
    const a = (i / 3) * Math.PI;
    return k.segment([wheel[0], wheel[1] + Math.cos(a) * 8, wheel[2] + Math.sin(a) * 8], [wheel[0], wheel[1] - Math.cos(a) * 8, wheel[2] - Math.sin(a) * 8], P);
  }).join('');
  out.push(L(spokes, { tone: 'mid' }));
  out.push(D([at(wheel)], { size: 0.9, tone: 'hi' }));
  const lock = [fx + 2.2, -16, 44];
  out.push(L(k.sideRing(lock, 4.2, 'x', P, 28), { tone: 'mid' }));
  out.push(D([at(lock)], { size: 0.5, tone: 'mid' }));
  // vents and screws on top, plus the stored-cards counter window
  const vents = { x: VAULT.x + 8, y: VAULT.y + 8, w: 22, d: VAULT.d - 16, r: 2 };
  out.push(L(k.planOutline(vents, VAULT_TOP, P, 3), { tone: 'lo' }));
  for (let y = vents.y + 6; y < vents.y + vents.d - 4; y += 6) out.push(L(k.lineOnTop([vents.x + 4, y], [vents.x + vents.w - 4, y], VAULT_TOP, P), { tone: 'lo' }));
  const counter = { x: VAULT.x + 40, y: -9, w: 20, d: 18, r: 1.5 };
  out.push(S(k.slabOf(counter, VAULT_TOP, 1.2, P, 3, 0.3), { tone: 'lo', crease: 'none' }));
  out.push(`<g data-part="count">${k.faceTextSvg(k.topMatrix([counter.x + counter.w / 2, 1.5], VAULT_TOP + 1.25, P, 'y'), '000', { size: 5, tone: 'hi', anchor: 'middle' })}</g>`);
  out.push(D(k.corners(VAULT, 4).map(([x, y]) => at([x, y, VAULT_TOP])), { size: 0.5 }));
  return out.join('');
}

const tr = by => k.translateAlong(P, by);

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    'A small press on a bench. A card printed with a bookmark slides from a tray onto a carriage, rides along two rails under a press head set by three dials, comes out covered in dense green marks instead of text, and goes into a steel vault whose counter goes up by one.',
  body: [
    plate(),
    rails(),
    tray(),
    post(POSTS[0]),
    `<g data-part="carriage" transform="${tr([PARK, 0, 0])}">${carriage()}</g>`,
    `<g data-part="card" transform="${tr([STACK_X, 0, CARRIAGE_TOP])}">${card()}</g>`,
    `<g data-part="head" transform="${tr([PRESS, 0, HEAD_REST])}">${head()}</g>`,
    post(POSTS[1]),
    beam(),
    dials(),
    vault()
  ]
});

const live = `
(() => {
const P = ${JSON.stringify(P)};
const C = ${JSON.stringify({ STACK_X, PARK, PRESS, INSIDE, TOP: CARRIAGE_TOP, HEAD_REST, HEAD_PRESSED, DIALS, DIAL_R, DZ: BEAM_Z + BEAM_H + 4 })};
const stage = document.querySelector('[data-figure="cipher-press"]');
if (!stage) return;
const svg = stage.querySelector('svg');
const q = s => svg.querySelector(s);
const carriage = q('[data-part="carriage"]'), card = q('[data-part="card"]'), head = q('[data-part="head"]');
const plain = card.querySelector('[data-face="plain"]'), cipher = card.querySelector('[data-face="cipher"]');
const count = q('[data-part="count"] text');
const dials = [...svg.querySelectorAll('[data-dial]')];
const plate = stage.closest('.iso-plate');
const readout = plate.querySelector('[data-readout]');
const control = plate.querySelector('.press-control');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const CARDS = ${JSON.stringify(rows.map(([, title, , cipher]) => [title, cipher.slice(0, 24)]))};
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const span = (t, a, b) => ease((t - a) / (b - a));
const CYCLE = 7.4;
const end = CYCLE * CARDS.length;
let clock = 0, last = 0, frame = 0, visible = false, paused = still.matches;
let lastSpin = -1, lastCycle = -1;
function pose(t) {
  // carriage: wait, to press, to vault, back
  let cx = C.PARK;
  if (t < 1.0) cx = C.PARK;
  else if (t < 2.2) cx = C.PARK + (C.PRESS - C.PARK) * span(t, 1.0, 2.2);
  else if (t < 3.6) cx = C.PRESS;
  else if (t < 4.9) cx = C.PRESS + (C.INSIDE - C.PRESS) * span(t, 3.6, 4.9);
  else cx = C.INSIDE + (C.PARK - C.INSIDE) * span(t, 5.2, 6.8);
  // card: slides off the stack, then rides the carriage until it is inside the vault
  const kx = t < 1.0 ? C.STACK_X + (C.PARK - C.STACK_X) * span(t, 0.15, 0.95) : t < 4.9 ? cx : C.INSIDE;
  const shown = t < 5.0;
  const hz = C.HEAD_REST + (C.HEAD_PRESSED - C.HEAD_REST) * (span(t, 2.25, 2.6) - span(t, 3.1, 3.45));
  const spin = span(t, 2.35, 3.1);
  return { cx, kx, shown, hz, spin, sealed: t > 2.75 && t < 7.0 };
}
function draw(t, cycleIndex) {
  const p = pose(t);
  carriage.setAttribute('transform', translateAlong(P, [p.cx, 0, 0]));
  card.setAttribute('transform', translateAlong(P, [p.kx, 0, C.TOP]));
  card.style.visibility = p.shown ? '' : 'hidden';
  plain.style.display = p.sealed ? 'none' : '';
  cipher.style.display = p.sealed ? '' : 'none';
  head.setAttribute('transform', translateAlong(P, [C.PRESS, 0, p.hz]));
  if (p.spin !== lastSpin || cycleIndex !== lastCycle) {
    turnDials(p.spin, cycleIndex);
    lastSpin = p.spin;
    lastCycle = cycleIndex;
  }
  const [title, sealed] = CARDS[cycleIndex];
  const n = cycleIndex + (t > 4.6 ? 1 : 0);
  const number = String(n).padStart(3, '0');
  if (count.textContent !== number) count.textContent = number;
  const text = t > 2.75 ? 'stored · ' + sealed + '…' : 'you see · ' + title;
  if (readout.textContent !== text) readout.textContent = text;
}
function turnDials(spin, cycleIndex) {
  dials.forEach((g, i) => {
    const turn = (cycleIndex * 0.37 + spin * (0.55 + i * 0.21)) * (i % 2 ? -1 : 1);
    const ticks = radialTicks(0, C.DIALS[i], C.DIAL_R - 1.6, 24, 6, C.DZ, [1.1, 2.2], P, turn * Math.PI * 2);
    const a = turn * Math.PI * 2;
    const paths = g.querySelectorAll('path');
    paths[0].setAttribute('d', ticks.minor);
    paths[1].setAttribute('d', ticks.major);
    paths[2].setAttribute('d', lineOnTop([0, C.DIALS[i]], [Math.sin(a) * (C.DIAL_R - 3), C.DIALS[i] - Math.cos(a) * (C.DIAL_R - 3)], C.DZ + 0.05, P));
  });
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 0;
  clock = Math.min(end, clock + dt);
  last = now;
  const cycleIndex = Math.min(CARDS.length - 1, Math.floor(clock / CYCLE));
  draw(clock - cycleIndex * CYCLE, cycleIndex);
  frame = 0;
  if (clock < end) frame = requestAnimationFrame(tick);
  else update();
}
function update() {
  const action = clock === end ? 'Replay' : paused ? 'Play' : 'Pause';
  control.dataset.action = action;
  control.title = action + ' encryption animation';
  control.setAttribute('aria-label', control.title);
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (visible && !document.hidden && !paused && clock < end) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}
control.addEventListener('click', () => {
  if (clock === end) {
    clock = 0;
    paused = false;
  } else {
    paused = !paused;
  }
  update();
});
still.addEventListener('change', () => {
  if (still.matches) paused = true;
  update();
});
document.addEventListener('visibilitychange', update);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= 0.3;
    update();
  }, { threshold: [0, 0.3] }).observe(stage);
} else {
  visible = true;
  paused = true;
}
if (still.matches) clock = 3.8;
draw(clock, 0);
update();
control.hidden = false;
})();
`;

export const figure = {
  html: k.plateHtml({
    fig: 'Fig 1',
    title: 'Encrypted on the way out',
    hint: 'Every card is sealed before it leaves the bench',
    readout: 'you see · Pull requests · zenmark',
    keys: [
      { mark: 'lit', label: 'Your bookmark, readable on your device' },
      { mark: 'raised', label: 'Three dials: the key made from your passphrase' }
    ],
    caption:
      'Each bookmark is sealed with AES-256-GCM on your own device, with a key that comes from your passphrase. Only the sealed card goes into the vault, so the vault never holds anything readable.',
    body: `<div class="iso-stage" data-figure="cipher-press" role="img" aria-label="Animated drawing: a bookmark card is sealed by a press and stored in a vault">${svg}</div>
    <button class="press-control t-press t-press--icon" type="button" aria-label="Play encryption animation" hidden>
      ${icon(Pause, 17)}${icon(Play, 17)}${icon(RotateCcw, 17)}
    </button>`
  }),
  script: `(() => {
${KIT}
${live}
})();
`
};
