// Section 1: the hero's transfer orbit. Apps circle KitFerry on two rings over a field of warm lamps; every few
// seconds one flies into the hub, a current runs through the lattice and a ring of light travels out to the others.
// A classic script placed right after the stage, so the lamps are lit and the apps moving on the first paint. It
// leaves one function on window; app.js calls it with its own t() to bring in the card, the tooltips and the
// arrivals, so this file needs no strings of its own and app.js still runs where this file is absent. No dependencies.
(() => {
const TAU = Math.PI * 2;

// The flight: a gentle arc into the hub, 840 ms on the drawer curve.
const FLIGHT_MS = 840;
const ARC = 0.24;
// Sampled positions along the arc become compositor keyframes; 24 keeps the path round at 240 Hz.
const FLIGHT_SAMPLES = 24;
// The first arrival, measured from the first paint, then one every 3.8 to 4.8 seconds.
const FIRST_ARRIVAL_MS = 1800;

function cubicBezierEase(x1, y1, x2, y2) {
  const bx = (t) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  const dx = (t) => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
  return (x) => {
    let t = x;
    for (let k = 0; k < 6; k++) {
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - (bx(t) - x) / d));
    }
    return by(t);
  };
}
const drawerEase = cubicBezierEase(0.32, 0.72, 0, 1);

function quadPoint(a, c, b, t) {
  const m = 1 - t;
  return { x: m * m * a.x + 2 * m * t * c.x + t * t * b.x, y: m * m * a.y + 2 * m * t * c.y + t * t * b.y };
}

function quadTangent(a, c, b, t) {
  return { x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x), y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y) };
}

// ---------- The lamp field ----------

// Three mineral tones share the field on paper, each lamp keeping its own for life: bronze, amber and pale gold.
// Within a tone, colour moves with brightness the way a dimmed lamp sinks warmer, and it never reaches white.
const LIGHT = {
  ramps: [
    [[0, [238, 214, 186]], [0.5, [214, 162, 108]], [1, [188, 126, 72]], [1.3, [172, 108, 56]]],
    [[0, [250, 224, 192]], [0.5, [244, 184, 116]], [1, [232, 150, 74]], [1.3, [222, 132, 54]]],
    [[0, [250, 238, 202]], [0.5, [246, 220, 150]], [1, [240, 200, 106]], [1.3, [234, 186, 80]]]
  ],
  alpha: (v) => clamp(v * 1.05, 0, 0.85),
  // The spill a bright square throws onto the paper around it, the way a wall washer warms the wall it hides behind.
  reverb: [244, 204, 128],
  reverbMode: "source-over"
};
// At night there is one dim-to-warm lamp colour; the three tones are for paper.
const DARK_RAMP = [
  [0, [168, 78, 18]],
  [0.35, [226, 124, 40]],
  [0.7, [255, 178, 88]],
  [1, [255, 216, 154]],
  [1.3, [255, 232, 186]]
];
const DARK = {
  ramps: [DARK_RAMP, DARK_RAMP, DARK_RAMP],
  alpha: (v) => clamp(v * 1.3, 0, 1),
  reverb: [255, 176, 92],
  reverbMode: "lighter"
};
// Bronze, amber, pale gold in roughly equal parts, gold a little more so the field reads as light.
const TONE_SHARE = [0.3, 0.64];

// Squares are sized from the hub: six to its width, so the lattice lines meet KitFerry's edges.
const SQUARES_PER_HUB = 6;
const GAP_RATIO = 0.22;
const SIGNAL_PX_PER_SECOND = 470;
const WAVE_SECONDS = 1.25;
const LEVELS = 24;
const TOP = 1.3;
// Only squares above this brightness ring into their neighbours.
const REVERB_FROM = 0.72;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
const rgba = (c, a) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a.toFixed(3)})`;

function warm(theme, tone, v) {
  const r = theme.ramps[tone];
  if (v <= r[0][0]) return r[0][1];
  for (let k = 1; k < r.length; k++) {
    if (v <= r[k][0]) {
      const [a, ca] = r[k - 1];
      const [b, cb] = r[k];
      const f = (v - a) / (b - a);
      return [ca[0] + (cb[0] - ca[0]) * f, ca[1] + (cb[1] - ca[1]) * f, ca[2] + (cb[2] - ca[2]) * f];
    }
  }
  return r[r.length - 1][1];
}

function createOrbitLighting(orbit) {
  const core = orbit.querySelector(".orbit-core");
  const ringNear = orbit.querySelector(".orbit-ring-near");
  const ringFar = orbit.querySelector(".orbit-ring-far");

  const canvas = document.createElement("canvas");
  canvas.className = "orbit-lights";
  canvas.setAttribute("aria-hidden", "true");
  orbit.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const glowCanvas = document.createElement("canvas");
  const glowCtx = glowCanvas.getContext("2d");
  const haloCanvas = document.createElement("canvas");
  const haloCtx = haloCanvas.getContext("2d");
  // Without canvas, or without rounded rects, the orbit stands on plain paper and nothing else changes.
  if (!ctx || !glowCtx || !haloCtx || typeof glowCtx.roundRect !== "function") {
    canvas.remove();
    return { setRunning() {}, setPointerFocus() {}, setFlight() {}, triggerArrival() {}, clearEffects() {}, renderStill() {} };
  }
  // Safari has no canvas filter: there the spill is stamped from one soft sprite instead of blurred in place.
  const canFilter = typeof ctx.filter === "string";
  const haloSprite = canFilter ? null : document.createElement("canvas");
  let haloSpriteSize = 0;

  let width = 0;
  let height = 0;
  let PITCH = 13;
  let GAP = 3;
  let SQUARE = 10;
  let dpr = 1;
  let cols = 0;
  let rows = 0;
  let ox = 0;
  let oy = 0;
  let cx = 0;
  let cy = 0;
  let coreHalf = 52;
  let maxR = 220;
  let ringR = [138, 200];

  let px = new Float32Array(0);
  let py = new Float32Array(0);
  let dist = new Float32Array(0);
  let mask = new Float32Array(0);
  let level = new Float32Array(0);
  let target = new Float32Array(0);
  let charge = new Float32Array(0);
  let spark = new Float32Array(0);
  let energy = new Float32Array(0);
  let spill = new Float32Array(0);
  let accentLevel = new Float32Array(0);
  let accents = [];
  let underCore = new Uint8Array(0);
  let tone = new Uint8Array(0);

  // Drawn every frame, so the lists that sort squares by brightness are kept and emptied, never rebuilt.
  const buckets = Array.from({ length: LEVELS * 3 }, () => []);
  const washes = Array.from({ length: 8 }, () => []);
  const sources = [];

  let clock = 0;
  let surge = 0;
  let nextAccentAt = 0;
  let running = false;
  let raf = 0;
  let lastNow = 0;
  let pointer = null;
  let pulses = [];
  let waves = [];

  const theme = () => (document.documentElement.getAttribute("data-theme") === "dark" ? DARK : LIGHT);

  function layout() {
    const w = orbit.offsetWidth || 560;
    const h = orbit.offsetHeight || 500;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === width && h === height && nextDpr === dpr && px.length) return;
    width = w;
    height = h;
    dpr = nextDpr;
    for (const c of [canvas, glowCanvas, haloCanvas]) {
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
    }
    cx = width / 2;
    cy = height / 2;
    coreHalf = (core.offsetWidth || 104) / 2;
    PITCH = (coreHalf * 2) / SQUARES_PER_HUB;
    GAP = Math.max(2, Math.round(PITCH * GAP_RATIO));
    SQUARE = PITCH - GAP;
    ringR = [ringNear ? ringNear.offsetWidth / 2 : 138, ringFar ? ringFar.offsetWidth / 2 : 200];
    maxR = Math.min(ringR[1] + 26, Math.min(width, height) / 2 - 4);

    // Centre the lattice on the hub so the light is symmetric about KitFerry.
    cols = 2 * Math.ceil(width / PITCH / 2) + 2;
    rows = 2 * Math.ceil(height / PITCH / 2) + 2;
    ox = cx - (cols * PITCH) / 2 + GAP / 2;
    oy = cy - (rows * PITCH) / 2 + GAP / 2;
    const count = cols * rows;
    px = new Float32Array(count);
    py = new Float32Array(count);
    dist = new Float32Array(count);
    mask = new Float32Array(count);
    level = new Float32Array(count);
    target = new Float32Array(count);
    charge = new Float32Array(count);
    spark = new Float32Array(count);
    energy = new Float32Array(count);
    spill = new Float32Array(count);
    accentLevel = new Float32Array(count);
    accents = [];
    underCore = new Uint8Array(count);
    tone = new Uint8Array(count);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = ox + c * PITCH;
        const y = oy + r * PITCH;
        const dx = x + SQUARE / 2 - cx;
        const dy = y + SQUARE / 2 - cy;
        px[i] = x;
        py[i] = y;
        dist[i] = Math.hypot(dx, dy);
        underCore[i] = Math.abs(dx) < coreHalf + 2 && Math.abs(dy) < coreHalf + 2 ? 1 : 0;
        const roll = Math.abs(Math.sin(r * 127.1 + c * 311.7) * 43758.5453) % 1;
        tone[i] = roll < TONE_SHARE[0] ? 0 : roll < TONE_SHARE[1] ? 1 : 2;
        // Light gathers at the hub and thins toward the outer orbit, as from one warm source.
        mask[i] = smoothstep(maxR, coreHalf * 1.1, dist[i]) ** 1.35;
        level[i] = target[i] = Math.random() ** 2;
      }
    }
    pulses = [];
    waves = [];

    if (haloSprite) {
      // One spilled square, already soft: a square of light with the falloff the blur would have given it.
      const pad = PITCH * 0.5;
      const blur = PITCH * 1.1;
      haloSpriteSize = SQUARE + pad * 2 + blur * 4;
      haloSprite.width = haloSprite.height = Math.ceil(haloSpriteSize * dpr);
      const sprite = haloSprite.getContext("2d");
      if (sprite) {
        sprite.setTransform(dpr, 0, 0, dpr, 0, 0);
        sprite.clearRect(0, 0, haloSpriteSize, haloSpriteSize);
        const mid = haloSpriteSize / 2;
        const glow = sprite.createRadialGradient(mid, mid, 0, mid, mid, mid);
        glow.addColorStop(0, "rgba(255, 255, 255, 0.62)");
        glow.addColorStop(0.32, "rgba(255, 255, 255, 0.4)");
        glow.addColorStop(0.62, "rgba(255, 255, 255, 0.13)");
        glow.addColorStop(1, "rgba(255, 255, 255, 0)");
        sprite.fillStyle = glow;
        sprite.fillRect(0, 0, haloSpriteSize, haloSpriteSize);
      }
    }
  }

  const at = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c);
  const cellOf = (x, y) => at(Math.floor((x - ox + GAP / 2) / PITCH), Math.floor((y - oy + GAP / 2) / PITCH));

  function schedulePulse(cell, delay, peak) {
    if (cell >= 0) pulses.push({ cell, at: clock + delay, peak });
  }

  // A line of current: straight runs joined by right angles, following the app's real heading through the hub and beyond.
  function route(c0, r0, dirX, dirY, limit, runMin, runMax) {
    const cells = [];
    const horizontal = Math.abs(dirX) >= Math.abs(dirY);
    const major = horizontal ? [Math.sign(dirX) || 1, 0] : [0, Math.sign(dirY) || 1];
    const slope = horizontal ? Math.abs(dirY / (dirX || 1)) : Math.abs(dirX / (dirY || 1));
    const minor = horizontal ? [0, Math.sign(dirY) || 1] : [Math.sign(dirX) || 1, 0];
    let c = c0;
    let r = r0;
    let owed = 0;
    for (let guard = 0; guard < 400; guard++) {
      const run = runMin + Math.floor(Math.random() * (runMax - runMin + 1));
      for (let k = 0; k < run; k++) {
        c += major[0];
        r += major[1];
        cells.push(at(c, r));
      }
      owed += run * slope;
      const side = Math.floor(owed);
      owed -= side;
      for (let k = 0; k < side; k++) {
        c += minor[0];
        r += minor[1];
        cells.push(at(c, r));
      }
      const d = Math.hypot(ox + c * PITCH - cx, oy + r * PITCH - cy);
      const ahead = (ox + c * PITCH - cx) * dirX + (oy + r * PITCH - cy) * dirY > 0;
      if (ahead && d > limit) break;
    }
    return cells;
  }

  function signal(dirX, dirY) {
    const startD = coreHalf + 44;
    const c0 = Math.round((cx - dirX * startD - ox) / PITCH);
    const r0 = Math.round((cy - dirY * startD - oy) / PITCH);
    const trunk = route(c0, r0, dirX, dirY, maxR - 6, 2, 4);
    const step = PITCH / SIGNAL_PX_PER_SECOND;
    let exitIndex = -1;
    let inside = false;
    trunk.forEach((cell, i) => {
      if (cell < 0) return;
      if (underCore[cell]) inside = true;
      else if (inside && exitIndex < 0) exitIndex = i;
      schedulePulse(cell, i * step, 1);
    });

    // Two branches split off where the trunk leaves the hub, bending outward like wiring fanning to its loads.
    const base = exitIndex < 0 ? Math.floor(trunk.length / 2) : exitIndex;
    const exitAngle = Math.atan2(dirY, dirX);
    [base + 3, base + 7].forEach((forkAt, b) => {
      const fork = trunk[forkAt];
      if (fork === undefined || fork < 0) return;
      const turn = exitAngle + (b === 0 ? 0.95 : -0.95) * (Math.random() < 0.5 ? 1 : -1);
      const branch = route(fork % cols, Math.floor(fork / cols), Math.cos(turn), Math.sin(turn), maxR - 18, 1, 3);
      branch.forEach((cell, k) => schedulePulse(cell, (forkAt + k) * step, 0.85 - (k / branch.length) * 0.35));
    });
    return (exitIndex < 0 ? trunk.length / 2 : exitIndex) * step;
  }

  function update(dt) {
    clock += dt;
    surge *= Math.exp(-dt * 1.4);
    // Slow crossfades: each square eases to its new brightness over about half a second.
    const fade = Math.min(1, dt * 8.8);
    // A powered line holds its light a moment after the signal passes.
    const chargeDecay = Math.exp(-dt * 2.7);
    const sparkDecay = Math.exp(-dt * 3.2);

    let waveR = -1;
    let waveFade = 0;
    waves = waves.filter((w) => {
      const t = clock - w.start;
      if (t < 0) return true;
      const p = t / WAVE_SECONDS;
      if (p >= 1) return false;
      waveR = coreHalf + (maxR - coreHalf) * (1 - (1 - p) ** 2.2);
      waveFade = (1 - p) ** 0.8;
      for (const ring of [0, 1]) {
        if (!w.ringFired[ring] && waveR >= ringR[ring]) {
          w.ringFired[ring] = true;
          w.onRingReach?.(ring, w.exitAngle);
        }
      }
      return true;
    });

    pulses = pulses.filter((p) => {
      if (clock < p.at) return true;
      if (charge[p.cell] < p.peak) charge[p.cell] = p.peak;
      return false;
    });

    // A few squares near the hub swell slowly like lamps being turned up, and warm the paper around them.
    if (clock >= nextAccentAt) {
      nextAccentAt = clock + 0.42 + Math.random() * 0.5;
      for (let tries = 0; tries < 12; tries++) {
        const i = Math.floor(Math.random() * level.length);
        if (underCore[i] || mask[i] < 0.42 || accents.some((a) => a.cell === i)) continue;
        accents.push({ cell: i, start: clock, duration: 0.8 + Math.random() * 0.5, peak: 0.88 + Math.random() * 0.16 });
        break;
      }
    }
    accentLevel.fill(0);
    accents = accents.filter((a) => {
      const p = (clock - a.start) / a.duration;
      if (p >= 1) return false;
      const e = Math.sin(p * Math.PI) ** 2;
      accentLevel[a.cell] = Math.max(accentLevel[a.cell], e * a.peak);
      return true;
    });

    for (let i = 0; i < level.length; i++) {
      let rate = 1.37;
      if (waveR > 0) {
        const band = Math.abs(dist[i] - waveR);
        if (band < 28) {
          const lift = (1 - band / 28) * waveFade * mask[i] ** 0.5;
          if (spark[i] < lift) spark[i] = lift;
          rate = 14;
        }
      }
      // Each square picks a new brightness now and then and crossfades to it.
      if (Math.random() < rate * dt) target[i] = Math.random() ** 2.2;
      level[i] += (target[i] - level[i]) * fade;
      charge[i] *= chargeDecay;
      spark[i] *= sparkDecay;
    }
  }

  function render() {
    const t = theme();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // No separate glow: the field of squares is the light, brightest beside KitFerry and dimming outward.
    const breath = 0.94 + 0.06 * Math.sin(clock * 0.7);
    const focusR = 46;
    for (let i = 0; i < level.length; i++) {
      if (mask[i] < 0.01 || underCore[i]) {
        energy[i] = 0;
        continue;
      }
      let v = mask[i] ** 1.5 * (0.24 + 0.76 * level[i]) * 0.95 * breath * (1 + surge * 0.15) + spark[i] * 0.32;
      if (pointer) {
        const d = Math.hypot(px[i] - pointer.x, py[i] - pointer.y);
        if (d < focusR) v += (1 - d / focusR) * 0.35 * mask[i] ** 0.4;
      }
      energy[i] = Math.max(v, charge[i] * mask[i] ** 0.2 * TOP, accentLevel[i] * mask[i] ** 0.2 * TOP);
    }

    // Reverb: a bright square lifts the squares around it, the straight neighbours more than the diagonal ones.
    spill.fill(0);
    sources.length = 0;
    for (let i = 0; i < energy.length; i++) {
      const v = energy[i];
      if (v <= REVERB_FROM) continue;
      sources.push(i);
      const s = (v - REVERB_FROM) / (TOP - REVERB_FROM);
      const c = i % cols;
      const r = (i - c) / cols;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const n = at(c + dc, r + dr);
          if (n >= 0 && !underCore[n]) spill[n] += s * (dr && dc ? 0.26 : 0.6);
        }
      }
    }

    for (const list of buckets) list.length = 0;
    for (let i = 0; i < energy.length; i++) {
      const v = energy[i] + spill[i] * 0.35;
      const b = Math.min(LEVELS - 1, Math.floor((v / TOP) * LEVELS));
      if (b > 0) buckets[tone[i] * LEVELS + b].push(i);
    }
    glowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    glowCtx.clearRect(0, 0, width, height);
    const corner = Math.min(2.5, SQUARE * 0.16);
    buckets.forEach((list, k) => {
      if (!list.length) return;
      const v = (((k % LEVELS) + 0.5) / LEVELS) * TOP;
      glowCtx.fillStyle = rgba(warm(t, Math.floor(k / LEVELS), v), t.alpha(v));
      glowCtx.beginPath();
      for (const i of list) glowCtx.roundRect(px[i], py[i], SQUARE, SQUARE, corner);
      glowCtx.fill();
    });
    // The spilled light warms the neighbours a little.
    for (const list of washes) list.length = 0;
    for (let i = 0; i < spill.length; i++) {
      if (spill[i] > 0.04 && mask[i] > 0.01) washes[Math.min(7, Math.floor(spill[i] * 8))].push(i);
    }
    washes.forEach((list, b) => {
      if (!list.length) return;
      glowCtx.fillStyle = rgba(t.reverb, ((b + 0.5) / 8) * 0.3);
      glowCtx.beginPath();
      for (const i of list) glowCtx.roundRect(px[i], py[i], SQUARE, SQUARE, corner);
      glowCtx.fill();
    });

    // The warmth falls on the paper around a bright square and fades off gradually, as from a hidden lamp.
    if (sources.length) {
      const pad = PITCH * 0.5;
      if (canFilter) {
        haloCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        haloCtx.clearRect(0, 0, width, height);
        for (const i of sources) {
          const s = (energy[i] - REVERB_FROM) / (TOP - REVERB_FROM);
          haloCtx.fillStyle = rgba(t.reverb, clamp(s, 0, 1) * 0.7);
          haloCtx.fillRect(px[i] - pad, py[i] - pad, SQUARE + pad * 2, SQUARE + pad * 2);
        }
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = t.reverbMode;
        ctx.filter = `blur(${(PITCH * 1.1 * dpr).toFixed(1)}px)`;
        ctx.globalAlpha = 0.8;
        ctx.drawImage(haloCanvas, 0, 0);
        ctx.restore();
      } else if (haloSprite && haloSpriteSize) {
        // Tint the stamps once per frame: the sprite carries the falloff, the theme carries the colour.
        haloCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        haloCtx.clearRect(0, 0, width, height);
        haloCtx.globalCompositeOperation = "lighter";
        for (const i of sources) {
          const s = clamp((energy[i] - REVERB_FROM) / (TOP - REVERB_FROM), 0, 1);
          haloCtx.globalAlpha = s * 0.7;
          haloCtx.drawImage(haloSprite, px[i] + SQUARE / 2 - haloSpriteSize / 2, py[i] + SQUARE / 2 - haloSpriteSize / 2, haloSpriteSize, haloSpriteSize);
        }
        haloCtx.globalAlpha = 1;
        haloCtx.globalCompositeOperation = "source-in";
        haloCtx.fillStyle = rgba(t.reverb, 1);
        haloCtx.fillRect(0, 0, width, height);
        haloCtx.globalCompositeOperation = "source-over";
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = t.reverbMode;
        ctx.globalAlpha = 0.8;
        ctx.drawImage(haloCanvas, 0, 0);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(glowCanvas, 0, 0);
    ctx.restore();
  }

  // Paint the lamp field at 120 fps on 240 Hz displays (60/120/144 fps native on 60/120/144 Hz displays), with zero
  // setTimeout jitter. Frame hooks (orbit steering and floating tooltip physics) run on every rAF tick so apps and tags
  // stay native-refresh silky while canvas paints stay well under a third of the main thread.
  const MIN_PAINT_MS = 6.2;
  let lastPaint = 0;
  let flightAt = null;
  const frameHooks = new Set();

  function tick(now) {
    raf = 0;
    if (!running) return;
    const dt = clamp(lastNow ? (now - lastNow) / 1000 : 1 / 120, 0.001, 0.05);
    lastNow = now;
    for (const hook of frameHooks) hook(dt, now);
    if (flightAt) trail(flightAt());
    update(dt);
    if (!lastPaint || now - lastPaint >= MIN_PAINT_MS) {
      lastPaint = now;
      render();
    }
    raf = requestAnimationFrame(tick);
  }

  // The app drags a short line of lit squares behind it, the signal arriving.
  function trail(sample) {
    if (!sample) return;
    const centre = cellOf(sample.x, sample.y);
    if (centre < 0) return;
    const c0 = centre % cols;
    const r0 = Math.floor(centre / cols);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const i = at(c0 + dc, r0 + dr);
        if (i < 0) continue;
        const v = dc === 0 && dr === 0 ? 0.85 : dc === 0 || dr === 0 ? 0.35 : 0.14;
        if (charge[i] < v) charge[i] = v;
      }
    }
  }

  layout();
  render();

  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      layout();
      if (!running) render();
    }).observe(orbit);
  }
  new MutationObserver(() => {
    if (!running) render();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  return {
    setRunning(next) {
      if (next === running) return;
      running = next;
      cancelAnimationFrame(raf);
      raf = 0;
      if (next) {
        lastNow = 0;
        lastPaint = 0;
        layout();
        raf = requestAnimationFrame(tick);
      }
    },
    setPointerFocus(point) {
      pointer = point;
    },
    // The flight runs on the compositor; the lamps read where it is from the same clock when they paint.
    setFlight(sampleAt) {
      flightAt = sampleAt;
    },
    triggerArrival(dirX, dirY, onRingReach) {
      const len = Math.hypot(dirX, dirY) || 1;
      const ux = dirX / len;
      const uy = dirY / len;
      const exitDelay = signal(ux, uy);
      waves.push({ start: clock + exitDelay, exitAngle: Math.atan2(uy, ux), ringFired: [false, false], onRingReach });
      surge = Math.max(surge, 0.6);
    },
    triggerShuffleWave(onRingReach) {
      waves.push({ start: clock, exitAngle: Math.random() * TAU - Math.PI, ringFired: [false, false], onRingReach });
      surge = Math.max(surge, 0.35);
    },
    clearEffects() {
      pulses = [];
      waves = [];
    },
    renderStill() {
      layout();
      render();
    },
    addFrameHook(fn) {
      frameHooks.add(fn);
      return () => frameHooks.delete(fn);
    }
  };
}

// ---------- The apps' own motion ----------

// Each app circles at its own pace: the near ring clockwise around 34 s a turn, the far ring against it around 50 s,
// and every app between 0.6x and 1.55x of that, drifting to a fresh pace every 5 to 10 seconds. When a faster app
// catches a slower one — or passes one the visitor is hovering — it curves smoothly into a latched radial lane using
// a critically-damped spring evaluated every rAF frame, so clustered and hovered apps stay 100% silky with zero
// timer stepping or lane sign-flipping.
const RING_TURN_S = [34, 50];
const RING_DIR = [1, -1];
const PACE = [0.6, 1.55];
const HOVER_RATE = 0.45;
const SLINGSHOT_RATE = 1.48;

function createOrbitMotion(orbit, apps, lights) {
  const core = orbit.querySelector(".orbit-core");
  const riders = apps.map((app, id) => {
    const ring = app.classList.contains("orbit-app-far") ? 1 : 0;
    const tile = app.querySelector(".orbit-tile");
    return {
      id,
      app,
      tile,
      ring,
      a0: parseFloat(app.style.getPropertyValue("--a")) || 0,
      r: 0,
      tileSize: 48,
      anim: null,
      pace: 1,
      rate: 1,
      lastRate: 1,
      nextPaceAt: 0,
      held: false,
      boostUntil: 0,
      dodge: 0,
      dodgeVel: 0,
      offsetX: 0,
      offsetY: 0,
      hasTranslate: false,
      lastWakeAt: 0
    };
  });
  const pairLanes = new Map();
  const wakeListeners = new Set();
  let coreHalf = 52;
  let halfW = 250;
  let halfH = 250;
  let compact = false;
  let running = false;
  const now = () => performance.now();

  function newPace(rider, t) {
    rider.pace = PACE[0] + Math.random() * (PACE[1] - PACE[0]);
    rider.nextPaceAt = t + 5000 + Math.random() * 5000;
  }

  const turn = (rider, a) => `rotate(${a.toFixed(3)}deg) translateX(${rider.r}px) rotate(${(-a).toFixed(3)}deg)`;

  // Where each app is now, in degrees along its ring's direction of travel.
  function along(rider) {
    const duration = RING_TURN_S[rider.ring] * 1000;
    const progress = (((rider.anim?.currentTime ?? 0) % duration) + duration) % duration / duration;
    return (((RING_DIR[rider.ring] * rider.a0) % 360) + 360 + progress * 360) % 360;
  }

  function build() {
    coreHalf = (core?.offsetWidth || 104) / 2;
    halfW = (orbit.offsetWidth || 500) / 2;
    halfH = (orbit.offsetHeight || 500) / 2;
    const wasCompact = compact;
    compact = halfW < 200 || window.matchMedia("(max-height: 520px) and (pointer: coarse)").matches;
    const t = now();
    for (const rider of riders) {
      const r = parseFloat(getComputedStyle(rider.app).getPropertyValue("--r")) || (rider.ring ? 200 : 138);
      const tileSize = rider.tile?.offsetWidth || (rider.ring ? 44 : 50);
      if (rider.anim && r === rider.r && tileSize === rider.tileSize && wasCompact === compact) continue;
      // A phone has no passing lane. Keep each ring evenly spaced and let the two rings counter-rotate.
      const from = compact && !wasCompact && rider.anim
        ? parseFloat(rider.app.style.getPropertyValue("--a"))
        : rider.anim ? RING_DIR[rider.ring] * along(rider) : rider.a0;
      if (compact) clearDodge(rider);
      rider.anim?.cancel();
      rider.r = r;
      rider.tileSize = tileSize;
      rider.a0 = from;
      const dir = RING_DIR[rider.ring];
      rider.anim = rider.app.animate([{ transform: turn(rider, from) }, { transform: turn(rider, from + dir * 360) }], {
        duration: RING_TURN_S[rider.ring] * 1000,
        iterations: Infinity,
        easing: "linear"
      });
      if (!rider.nextPaceAt) newPace(rider, t);
      rider.rate = compact ? 1 : rider.pace;
      rider.lastRate = rider.rate;
      rider.anim.playbackRate = rider.rate;
      if (!running) rider.anim.pause();
    }
  }

  function clearDodge(rider) {
    rider.dodge = 0;
    rider.dodgeVel = 0;
    rider.offsetX = 0;
    rider.offsetY = 0;
    if (rider.hasTranslate && rider.tile) {
      rider.tile.style.translate = "";
      rider.hasTranslate = false;
    }
  }

  function emitWake(dir) {
    for (const fn of wakeListeners) fn(dir);
  }

  // A passing lane can run into an app travelling the other way on the next ring.
  // Project the eight proposed positions together, then ease the displacement away.
  function separateTiles(dt) {
    const release = Math.exp(-7 * dt);
    for (const r of riders) {
      const angle = RING_DIR[r.ring] * along(r) * Math.PI / 180;
      r.baseX = Math.cos(angle) * r.r;
      r.baseY = Math.sin(angle) * r.r;
      r.laneX = Math.cos(angle) * r.dodge;
      r.laneY = Math.sin(angle) * r.dodge;
      r.x = r.baseX + r.laneX + r.offsetX * release;
      r.y = r.baseY + r.laneY + r.offsetY * release;
    }
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let i = 0; i < riders.length; i++) {
        const a = riders[i];
        for (let j = i + 1; j < riders.length; j++) {
          const b = riders[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          // Rounded squares need a little more clearance when their corners meet.
          const gap = (a.tileSize + b.tileSize) * 0.6;
          const squared = dx * dx + dy * dy;
          if (squared >= gap * gap) continue;
          const distance = Math.sqrt(squared);
          const split = a.held ? 0.1 : b.held ? 0.9 : 0.5;
          const shiftX = distance ? dx * (gap / distance - 1) : gap;
          const shiftY = distance ? dy * (gap / distance - 1) : 0;
          a.x -= shiftX * split;
          a.y -= shiftY * split;
          b.x += shiftX * (1 - split);
          b.y += shiftY * (1 - split);
          if (gap - distance > 0.1) moved = true;
        }
      }
      for (const r of riders) {
        const distance = Math.hypot(r.x, r.y);
        const minRadius = 1.18 * (coreHalf + r.tileSize / 2);
        const factor = distance < minRadius ? minRadius / Math.max(distance, 1) : 1;
        const limitX = halfW - r.tileSize / 2 - 3;
        const limitY = halfH - r.tileSize / 2 - 3;
        const x = clamp(r.x * factor, -limitX, limitX);
        const y = clamp(r.y * factor, -limitY, limitY);
        if (Math.abs(x - r.x) + Math.abs(y - r.y) > 0.1) moved = true;
        r.x = x;
        r.y = y;
      }
      if (!moved) break;
    }
    for (const r of riders) {
      const dx = r.x - r.baseX;
      const dy = r.y - r.baseY;
      r.offsetX = dx - r.laneX;
      r.offsetY = dy - r.laneY;
      if (Math.abs(dx) + Math.abs(dy) > 0.05) {
        r.tile.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
        r.hasTranslate = true;
      } else if (r.hasTranslate) {
        r.tile.style.translate = "";
        r.hasTranslate = false;
      }
    }
  }

  // Every rAF frame: continuous critically-damped radial overtaking and smooth rate easing.
  function step(dt, t) {
    if (!running || compact) return;
    const omega = 10.5;
    const f = omega * dt;
    const expSpring = Math.exp(-f);

    for (const ring of [0, 1]) {
      const active = riders
        .filter((r) => r.ring === ring)
        .map((r) => {
          if (t >= r.nextPaceAt) newPace(r, t);
          let targetRate = r.pace;
          let rateK = 1.65;
          if (r.held) {
            targetRate = HOVER_RATE;
            rateK = 7.8;
          } else if (t < r.boostUntil) {
            targetRate = Math.max(r.pace, SLINGSHOT_RATE);
            rateK = 5.6;
          }
          return { r, at: along(r), hidden: r.tile?.dataset.docking === "true", targetRate, rateK, wantDodge: 0 };
        });

      const sample = active[0]?.r;
      const clear = (sample?.tileSize || 48) + 8;
      const rRing = sample?.r || (ring ? 200 : 138);
      const minIn = Math.min(0, coreHalf + (sample?.tileSize || 48) / 2 + 5 - rRing);
      const maxOut = Math.min(ring === 0 ? 30 : 24, Math.max(0, halfH - (sample?.tileSize || 48) / 2 - 5 - rRing));
      const spanDeg = (2 * Math.asin(Math.min(1, (clear * 1.95) / (2 * rRing))) * 180) / Math.PI;
      const outCap = Math.min(clear * 0.48, maxOut);
      const innerBase = clamp(-(clear - outCap), minIn, 0);

      // 1. Pairwise latched radial lane-change overtaking (additive & clamped so 3-way clusters never flip signs).
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (a.hidden) continue;
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          if (b.hidden) continue;
          const diff = ((b.at - a.at + 540) % 360) - 180;
          const absDiff = Math.abs(diff);
          const key = `${a.r.id}:${b.r.id}`;
          if (absDiff >= spanDeg) {
            if (absDiff >= spanDeg * 1.12) pairLanes.delete(key);
            continue;
          }

          const w = smoothstep(spanDeg, spanDeg * 0.44, absDiff);
          if (a.r.held && !b.r.held) {
            b.wantDodge += clamp(-clear, minIn, 0) * w;
            if (absDiff < spanDeg * 0.48 && t - b.r.lastWakeAt > 950) {
              b.r.lastWakeAt = t;
              emitWake(RING_DIR[ring]);
            }
          } else if (b.r.held && !a.r.held) {
            a.wantDodge += clamp(-clear, minIn, 0) * w;
            if (absDiff < spanDeg * 0.48 && t - a.r.lastWakeAt > 950) {
              a.r.lastWakeAt = t;
              emitWake(RING_DIR[ring]);
            }
          } else {
            let lane = pairLanes.get(key);
            if (lane === undefined) {
              lane = Math.abs(a.r.pace - b.r.pace) > 0.06 ? (a.r.pace > b.r.pace ? -1 : 1) : a.r.id < b.r.id ? -1 : 1;
              pairLanes.set(key, lane);
            }
            if (lane < 0) {
              a.wantDodge += innerBase * w;
              b.wantDodge += outCap * w;
            } else {
              b.wantDodge += innerBase * w;
              a.wantDodge += outCap * w;
            }
          }
        }
      }

      for (const item of active) {
        item.wantDodge = item.r.held ? 0 : clamp(item.wantDodge, minIn, maxOut);
      }

      // 2. Smooth 3-way pinch cushion: ease trailing target rate down gently only when three apps genuinely sandwich.
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (a.hidden) continue;
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          if (b.hidden) continue;
          const diff = ((b.at - a.at + 540) % 360) - 180;
          if (Math.abs(diff) < spanDeg * 0.55 && Math.abs(a.wantDodge - b.wantDodge) < clear * 0.72) {
            const trailing = diff > 0 ? a : b;
            const leading = diff > 0 ? b : a;
            if (!trailing.r.held && trailing.targetRate > leading.r.rate * 0.9) {
              trailing.targetRate = leading.r.rate * 0.88;
              trailing.rateK = Math.max(trailing.rateK, 4.5);
            }
          }
        }
      }

      // 3. Apply frame-rate-independent rate smoothing and exact critically-damped radial spring.
      for (const item of active) {
        const rider = item.r;
        const rateAlpha = 1 - Math.exp(-item.rateK * dt);
        rider.rate += (item.targetRate - rider.rate) * rateAlpha;
        if (rider.anim && Math.abs(rider.rate - rider.lastRate) > 0.0015) {
          rider.anim.playbackRate = rider.rate;
          rider.lastRate = rider.rate;
        }
        const delta = rider.dodge - item.wantDodge;
        const v = rider.dodgeVel;
        rider.dodge = item.wantDodge + (delta + (v + omega * delta) * dt) * expSpring;
        rider.dodgeVel = (v - (v + omega * delta) * f) * expSpring;
      }
    }
    separateTiles(dt);
  }

  build();
  lights.addFrameHook(step);
  window.addEventListener("resize", () => build());

  return {
    setRunning(next) {
      if (next === running) return;
      running = next;
      for (const rider of riders) next ? rider.anim?.play() : rider.anim?.pause();
    },
    hold(app, on) {
      const rider = riders.find((r) => r.app === app);
      if (!rider) return;
      if (rider.held && !on) rider.boostUntil = now() + 380;
      rider.held = on;
      app.classList.toggle("is-hovered", on);
    },
    release() {
      // The paused frame still needs the displacement separating two overtaking apps.
      for (const rider of riders) {
        rider.held = false;
        rider.boostUntil = 0;
        rider.app.classList.remove("is-hovered");
      }
    },
    onWake(fn) {
      wakeListeners.add(fn);
      return () => wakeListeners.delete(fn);
    },
    tilePoint(app) {
      const rider = riders.find((r) => r.app === app);
      if (!rider) return null;
      const rad = (RING_DIR[rider.ring] * along(rider) * Math.PI) / 180;
      const dist = rider.r + rider.dodge;
      return {
        x: halfW + Math.cos(rad) * dist + rider.offsetX,
        y: halfH + Math.sin(rad) * dist + rider.offsetY,
        half: rider.tileSize / 2
      };
    }
  };
}

const NO_MOTION = { setRunning() {}, hold() {}, release() {}, onWake() { return () => {}; }, tilePoint() { return null; } };

// ---------- The orbit ----------

// The scene starts as soon as this script runs: lamps lit and apps moving. Off-screen, in a hidden tab, or under
// reduced motion, everything holds still.
function bootOrbit(stage) {
  if (stage.kfOrbit) return stage.kfOrbit;
  const orbit = stage.querySelector(".orbit");
  const apps = orbit ? Array.from(orbit.querySelectorAll(".orbit-app")) : [];
  if (!orbit || !apps.length) return null;
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canAnimate = typeof orbit.animate === "function";
  const box = stage.getBoundingClientRect();
  const boot = {
    orbit,
    apps,
    reducedMotionQuery,
    lights: createOrbitLighting(orbit),
    motion: NO_MOTION,
    startedAt: performance.now(),
    // Read once now; the observer's first report arrives a frame later and the first paint should already move.
    inView: box.width > 0 && box.bottom > 0 && box.top < window.innerHeight,
    allowMotion: false,
    playing: false,
    listeners: new Set(),
    sync
  };

  function sync() {
    boot.allowMotion = canAnimate && !reducedMotionQuery.matches;
    if (boot.allowMotion && boot.motion === NO_MOTION) boot.motion = createOrbitMotion(orbit, apps, boot.lights);
    boot.playing = boot.allowMotion && boot.inView && !document.hidden && !stage.hasAttribute("data-at-rest");
    stage.dataset.playing = String(boot.playing);
    boot.motion.setRunning(boot.playing);
    boot.lights.setRunning(boot.playing);
    if (!boot.playing) boot.lights.renderStill();
    for (const listener of boot.listeners) listener(boot.playing);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        if (!entry || boot.inView === entry.isIntersecting) return;
        boot.inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.12 }
    ).observe(stage);
  } else {
    boot.inView = true;
  }
  document.addEventListener("visibilitychange", sync);
  reducedMotionQuery.addEventListener?.("change", sync);
  stage.kfOrbit = boot;
  sync();
  return boot;
}

// ---------- App catalog & dynamic slot pool ----------

function makeIconElements(icons, sizePx) {
  return icons.map(({ src, className }) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.width = sizePx;
    img.height = sizePx;
    if (className) img.className = className;
    return img;
  });
}

function readOrbitCatalog(apps, t) {
  const seen = new Set();
  const catalog = [];
  const readyBadge = String(t("adapters.status.auto") || "").split(" · ")[0].trim();
  const scanBadge = String(t("adapters.status.catalog") || "").split(" · ")[0].trim();

  const initialEntries = apps.map((app) => {
    const imgs = Array.from(app.querySelectorAll(".orbit-tile img")).map((img) => ({
      src: img.getAttribute("src") || img.src,
      className: img.className || ""
    }));
    const key = imgs[0]?.src || app.dataset.name || "";
    if (key) seen.add(key);
    const entry = { key, name: app.dataset.name || "", size: app.dataset.size || "", badge: readyBadge, icons: imgs };
    catalog.push(entry);
    return entry;
  });

  // Pull the rest of the 40+ real apps directly from the localized #adapters wall already on the page.
  const cards = document.querySelectorAll('#adapters .marquee-group:not([aria-hidden="true"]) .marquee-app-card');
  const sourceCards = cards.length ? cards : document.querySelectorAll("#adapters .marquee-app-card");
  for (const card of sourceCards) {
    const allImgs = Array.from(card.querySelectorAll(".app-icons img"));
    if (!allImgs.length) continue;
    const lightImg = allImgs.find((img) => img.classList.contains("icon-on-light"));
    const darkImg = allImgs.find((img) => img.classList.contains("icon-on-dark"));
    const chosen = lightImg && darkImg ? [lightImg, darkImg] : [allImgs[0]];
    const icons = chosen.map((img) => ({
      src: img.getAttribute("src") || img.src,
      className: img.className || ""
    }));
    const key = icons[0].src;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const name = card.querySelector(".marquee-app-text strong")?.textContent?.trim() || card.dataset.appName || "";
    if (!name) continue;
    const rule = card.dataset.rule || "";
    const badge = rule === "catalog" || rule === "scan" ? scanBadge : readyBadge;
    catalog.push({ key, name, size: "", badge, icons });
  }

  return { catalog, initialEntries };
}

/**
 * @param {HTMLElement} stage  #orbit-stage
 * @param {{ t: (key: string, vars?: Record<string, unknown>) => string }} deps
 */
function initHeroOrbit(stage, { t }) {
  const boot = bootOrbit(stage);
  if (!boot || boot.joined) return;
  const { orbit, apps, lights, reducedMotionQuery } = boot;
  const core = orbit.querySelector(".orbit-core");
  const tooltip = stage.querySelector("[data-orbit-tooltip]");
  const card = stage.querySelector(".orbit-card");
  if (!core || !tooltip || !card) return;
  const cardHead = card.querySelector(".orbit-card-head");
  const iconBox = card.querySelector("[data-orbit-icon]");
  const name = card.querySelector("[data-orbit-name]");
  const size = card.querySelector("[data-orbit-size]");
  const trailBox = card.querySelector("[data-orbit-trail]");
  const step = card.querySelector("[data-orbit-step]");
  const total = card.querySelector("[data-orbit-total]");
  const meter = card.querySelector(".orbit-meter span");
  const shuffleBtn = card.querySelector(".orbit-shuffle");
  if (!cardHead || !iconBox || !name || !size || !trailBox || !step || !total || !meter || !shuffleBtn) return;
  boot.joined = true;

  const { catalog, initialEntries } = readOrbitCatalog(apps, t);
  const slotEntries = initialEntries.slice();
  let bag = [];

  function drawNext(excludeKeys) {
    if (catalog.length <= apps.length) return catalog[Math.floor(Math.random() * catalog.length)];
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!bag.length) {
        bag = catalog.slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
      }
      const pickIdx = bag.findIndex((entry) => !excludeKeys.has(entry.key));
      if (pickIdx >= 0) return bag.splice(pickIdx, 1)[0];
      bag = [];
    }
    return catalog.find((entry) => !excludeKeys.has(entry.key)) || catalog[0];
  }

  function activeKeys(extraKey) {
    const keys = new Set(slotEntries.map((e) => e.key));
    if (extraKey) keys.add(extraKey);
    return keys;
  }

  const MAX_TRAIL = 4;
  const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const canAnimate = typeof core.animate === "function";

  let index = 0;
  // Live endless arrival tally: every docked app stays visible in the recent mini-icon trail and climbs without a cap.
  let moved = 1;
  let nextAppTimer = 0;
  let coreDockTimer = 0;
  let corePierceTimer = 0;
  let cardKissTimer = 0;
  let impactTimer = 0;
  let activeFlyer = null;
  let flight = null;
  let coreImpulseAnim = null;
  let meterAnim = null;
  let hovered = null;
  let hoveredApp = null;
  let firstArrival = true;
  const kissTimers = new Set();
  const respawnTimers = new Map();

  // Arrival, replacement and shuffle events must stop on the same frame as their animations.
  const events = new Set();
  const frozen = new Set();
  function arm(event) {
    event.due = performance.now() + event.remaining;
    event.timer = window.setTimeout(() => {
      events.delete(event);
      event.callback();
    }, event.remaining);
  }

  function defer(callback, delay) {
    const event = { callback, remaining: delay };
    events.add(event);
    if (boot.playing) arm(event);
    return event;
  }

  function unschedule(event) {
    if (events.delete(event)) window.clearTimeout(event.timer);
  }

  function freeze() {
    const now = performance.now();
    for (const event of events) {
      window.clearTimeout(event.timer);
      event.remaining = Math.max(0, event.due - now);
    }
    for (const animation of stage.getAnimations({ subtree: true })) {
      // The orbit driver owns the infinite turns. Hover transitions stay interactive.
      if (animation.playState !== "running" || "transitionProperty" in animation || "animationName" in animation) continue;
      animation.pause();
      frozen.add(animation);
    }
  }

  // Spring-tethered floating tooltip physics: smooth native-rAF sub-pixel tracking + gentle sway + wake/periodic flutter.
  let tipX = 0;
  let tipY = 0;
  let tipVx = 0;
  let tipVy = 0;
  let tipClock = 0;
  let tipReady = false;
  let tipMetrics = null;
  let flutterElapsed = 1;
  let flutterDur = 0.46;
  let flutterDir = 1;
  let flutterStrength = 0;
  let nextFlutterAt = 2.6;

  function triggerTooltipFlutter(dir, strength = 1) {
    if (!hovered || reducedMotionQuery.matches) return;
    flutterElapsed = 0;
    flutterDir = dir || (Math.random() < 0.5 ? 1 : -1);
    flutterStrength = strength;
    nextFlutterAt = tipClock + 2.6 + Math.random() * 1.5;
  }

  let wakeUnsub = () => {};
  function bindWake() {
    wakeUnsub();
    wakeUnsub = boot.motion.onWake((dir) => triggerTooltipFlutter(dir, 1.15));
  }
  bindWake();

  function clearKissTimers() {
    for (const id of kissTimers) unschedule(id);
    kissTimers.clear();
    for (const el of orbit.querySelectorAll("[data-wave-kiss]")) delete el.dataset.waveKiss;
    delete card.dataset.waveKiss;
  }

  function applyEntryToSlot(slotIndex, entry, animate) {
    slotEntries[slotIndex] = entry;
    const app = apps[slotIndex];
    const tile = app.querySelector(".orbit-tile");
    app.dataset.name = entry.name;
    app.dataset.size = entry.size;
    tile.setAttribute("aria-label", entry.name);
    tile.replaceChildren(...makeIconElements(entry.icons, 22));
    delete tile.dataset.docking;
    if (hovered === tile) updateTooltip(entry);

    if (animate && canAnimate && !reducedMotionQuery.matches) {
      tile.animate(
        [
          { opacity: 0, scale: "0.45" },
          { opacity: 1, scale: "1.08", offset: 0.62 },
          { opacity: 1, scale: "1" }
        ],
        { duration: 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      tile.dataset.waveKiss = "true";
      const endTimer = defer(() => {
        kissTimers.delete(endTimer);
        delete tile.dataset.waveKiss;
      }, 380);
      kissTimers.add(endTimer);
    }
  }

  function respawnSlot(slotIndex, animate) {
    const timerId = respawnTimers.get(slotIndex);
    if (timerId !== undefined) {
      unschedule(timerId);
      respawnTimers.delete(slotIndex);
    }
    const previous = slotEntries[slotIndex];
    const fresh = drawNext(activeKeys(previous?.key));
    if (fresh) applyEntryToSlot(slotIndex, fresh, animate);
  }

  function flushPendingRespawns(animate) {
    for (const slotIndex of Array.from(respawnTimers.keys())) {
      respawnSlot(slotIndex, animate);
    }
  }

  function pushDockedTrail(entry, animated) {
    const chip = document.createElement("span");
    chip.className = "orbit-trail-chip";
    chip.append(...makeIconElements(entry.icons, 11));
    trailBox.prepend(chip);
    while (trailBox.children.length > MAX_TRAIL) {
      trailBox.lastElementChild?.remove();
    }
    if (animated && canAnimate && !reducedMotionQuery.matches) {
      chip.animate(
        [
          { opacity: 0, transform: "scale(0.35)" },
          { opacity: 1, transform: "scale(1.12)", offset: 0.6 },
          { opacity: 1, transform: "scale(1)" }
        ],
        { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }
  }

  function runMeterBeam(durationMs, holdMs = 260) {
    if (!canAnimate || reducedMotionQuery.matches) return;
    meterAnim?.cancel();
    const totalMs = durationMs + holdMs + 420;
    const fillAt = durationMs / totalMs;
    const holdEnd = (durationMs + holdMs) / totalMs;
    meterAnim = meter.animate(
      [
        { transformOrigin: "left", transform: "scaleX(0)", opacity: 0.35, offset: 0 },
        { transformOrigin: "left", transform: "scaleX(1)", opacity: 1, offset: fillAt },
        { transformOrigin: "right", transform: "scaleX(1)", opacity: 0.92, offset: holdEnd },
        { transformOrigin: "right", transform: "scaleX(0)", opacity: 0, offset: 1 }
      ],
      { duration: totalMs, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "none" }
    );
  }

  function showOnCard(entry, animated = false) {
    const nextName = entry.name ?? "";
    const changed = name.textContent !== nextName && name.textContent !== "";
    iconBox.replaceChildren(...makeIconElements(entry.icons, 18));
    name.textContent = nextName;
    size.textContent = entry.size || entry.badge || "";
    step.textContent = t("orbitMoved", { count: moved });

    if (animated && changed && canAnimate && !reducedMotionQuery.matches) {
      cardHead.animate(
        [
          { opacity: 0.45, transform: "translateY(2px)" },
          { opacity: 1, transform: "translateY(0)" }
        ],
        { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }
  }

  function tileCenterInOrbit(tile) {
    const rect = tile.getBoundingClientRect();
    const box = orbit.getBoundingClientRect();
    const scale = box.width / (orbit.offsetWidth || 1) || 1;
    return {
      x: (rect.left + rect.width / 2 - box.left) / scale,
      y: (rect.top + rect.height / 2 - box.top) / scale
    };
  }

  function measureTooltipMetrics() {
    const parent = stage.getBoundingClientRect();
    const box = orbit.getBoundingClientRect();
    const scale = box.width / (orbit.offsetWidth || 1) || 1;
    tipMetrics = {
      offX: box.left - parent.left,
      offY: box.top - parent.top,
      scale,
      stageW: parent.width,
      tipW: tooltip.offsetWidth,
      tipH: tooltip.offsetHeight
    };
  }

  function tooltipTarget() {
    if (!hovered) return null;
    if (tipMetrics && hoveredApp) {
      const pt = boot.motion.tilePoint(hoveredApp);
      if (pt) {
        const cx = tipMetrics.offX + pt.x * tipMetrics.scale;
        const cy = tipMetrics.offY + pt.y * tipMetrics.scale;
        const half = pt.half * tipMetrics.scale;
        const x = clamp(cx - tipMetrics.tipW / 2, 8, Math.max(8, tipMetrics.stageW - tipMetrics.tipW - 8));
        const above = cy - half - tipMetrics.tipH - 10;
        const y = above >= 6 ? above : cy + half + 10;
        return { x, y, maxW: tipMetrics.stageW, tipW: tipMetrics.tipW, focus: pt };
      }
    }
    const box = hovered.getBoundingClientRect();
    const parent = stage.getBoundingClientRect();
    const w = tooltip.offsetWidth;
    const h = tooltip.offsetHeight;
    const x = clamp(box.left - parent.left + (box.width - w) / 2, 8, Math.max(8, parent.width - w - 8));
    const above = box.top - parent.top - h - 10;
    const y = above >= 6 ? above : box.bottom - parent.top + 10;
    return { x, y, maxW: parent.width, tipW: w, focus: tileCenterInOrbit(hovered) };
  }

  function placeTooltipStatic() {
    if (!hovered) return;
    measureTooltipMetrics();
    const target = tooltipTarget();
    if (!target) return;
    tipX = target.x;
    tipY = target.y;
    tooltip.style.transform = `translate3d(${target.x.toFixed(2)}px, ${target.y.toFixed(2)}px, 0)`;
  }

  function stepTooltip(dt) {
    if (!hovered) return;
    const target = tooltipTarget();
    if (!target) return;
    lights.setPointerFocus(target.focus);

    if (reducedMotionQuery.matches) {
      tooltip.style.transform = `translate3d(${target.x.toFixed(2)}px, ${target.y.toFixed(2)}px, 0)`;
      return;
    }

    const sdt = Math.min(dt, 0.033);
    tipClock += sdt;
    if (!tipReady) {
      tipX = target.x;
      tipY = target.y + 5;
      tipVx = 0;
      tipVy = -45;
      tipReady = true;
    }

    // Soft underdamped 2D spring tether so the tag floats elastically above the gliding app.
    const stiff = 210;
    const damp = 18.5;
    const ax = (target.x - tipX) * stiff - tipVx * damp;
    const ay = (target.y - tipY) * stiff - tipVy * damp;
    tipVx += ax * sdt;
    tipVy += ay * sdt;
    tipX += tipVx * sdt;
    tipY += tipVy * sdt;

    // Continuous buoyant floating sway + periodic/wake micro-shiver on the dark tag (while the app tile stays smooth).
    const swayX = Math.sin(tipClock * 2.15) * 1.55;
    const swayY = Math.cos(tipClock * 2.75) * 1.35;
    const swayRot = Math.sin(tipClock * 1.85 + 0.5) * 1.25;
    const bankRot = clamp(tipVx * 0.032, -2.5, 2.5);

    if (tipClock >= nextFlutterAt) {
      triggerTooltipFlutter(0, 0.85);
    }
    let shiverX = 0;
    let shiverRot = 0;
    if (flutterElapsed < flutterDur) {
      flutterElapsed += sdt;
      const decay = Math.exp(-7.2 * flutterElapsed);
      shiverX = flutterDir * decay * Math.sin(flutterElapsed * 35) * 2.3 * flutterStrength;
      shiverRot = flutterDir * decay * Math.sin(flutterElapsed * 35 - 0.45) * 2.7 * flutterStrength;
    }

    const drawX = clamp(tipX + swayX + shiverX, 6, Math.max(6, target.maxW - target.tipW - 6));
    const drawY = tipY + swayY;
    const rot = bankRot + swayRot + shiverRot;
    tooltip.style.transform = `translate3d(${drawX.toFixed(2)}px, ${drawY.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
  }

  lights.addFrameHook(stepTooltip);

  function updateTooltip(entry) {
    tooltip.textContent = entry.size ? t("orbitTooltip", { name: entry.name, size: entry.size }) : entry.name;
    tooltip.hidden = false;
    placeTooltipStatic();
  }

  function hideTooltip() {
    hovered = null;
    hoveredApp = null;
    tipReady = false;
    tipMetrics = null;
    delete tooltip.dataset.visible;
    tooltip.hidden = true;
    lights.setPointerFocus(null);
  }

  function cancelDock(animateRespawns = false) {
    for (const animation of frozen) animation.cancel();
    frozen.clear();
    if (events.has(impactTimer)) {
      // An interrupted flight never reached the boat. Put the original icon back in its slot.
      unschedule(respawnTimers.get(index));
      respawnTimers.delete(index);
      delete apps[index].querySelector(".orbit-tile").dataset.docking;
    }
    unschedule(impactTimer);
    if (flight) {
      flight.cancel();
      flight = null;
    }
    if (activeFlyer) {
      activeFlyer.remove();
      activeFlyer = null;
    }
    lights.setFlight(null);
    if (coreImpulseAnim) {
      coreImpulseAnim.cancel();
      coreImpulseAnim = null;
    }
    if (meterAnim) {
      meterAnim.cancel();
      meterAnim = null;
    }
    unschedule(coreDockTimer);
    unschedule(corePierceTimer);
    unschedule(cardKissTimer);
    clearKissTimers();
    flushPendingRespawns(animateRespawns);
    core.classList.remove("is-docked", "is-piercing");
    lights.clearEffects();
  }

  // The ring of light reaches each orbit in turn: departed slots bloom into a brand-new app while the other tiles lift
  // a hair, nearest the exit first, and the card's edge warms.
  function pulseOrbitRing(ringIndex, exitAngle) {
    if (!canAnimate || reducedMotionQuery.matches) return;
    const box = orbit.getBoundingClientRect();
    const scale = box.width / (orbit.offsetWidth || 1) || 1;
    const cx = (orbit.offsetWidth || box.width / scale) / 2;
    const cy = (orbit.offsetHeight || box.height / scale) / 2;

    apps.forEach((app, slotIndex) => {
      const isFar = app.classList.contains("orbit-app-far");
      if ((ringIndex === 1) !== isFar) return;
      const tile = app.querySelector(".orbit-tile");
      const pt = tileCenterInOrbit(tile);
      const tileAngle = Math.atan2(pt.y - cy, pt.x - cx);
      const rawDiff = Math.abs(((tileAngle - exitAngle + Math.PI * 3) % TAU) - Math.PI);
      const staggerMs = Math.round((rawDiff / Math.PI) * 95);

      if (respawnTimers.has(slotIndex)) {
        const spawnTimer = defer(() => {
          kissTimers.delete(spawnTimer);
          if (respawnTimers.has(slotIndex)) respawnSlot(slotIndex, true);
        }, staggerMs);
        kissTimers.add(spawnTimer);
        return;
      }

      const startTimer = defer(() => {
        kissTimers.delete(startTimer);
        tile.dataset.waveKiss = "true";
        tile.animate([{ scale: "1" }, { scale: "1.032", offset: 0.34 }, { scale: "1" }], {
          duration: 420,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)"
        });
        const endTimer = defer(() => {
          kissTimers.delete(endTimer);
          delete tile.dataset.waveKiss;
        }, 380);
        kissTimers.add(endTimer);
      }, staggerMs);
      kissTimers.add(startTimer);
    });

    if (ringIndex === 1) {
      card.dataset.waveKiss = "true";
      unschedule(cardKissTimer);
      cardKissTimer = defer(() => {
        delete card.dataset.waveKiss;
      }, 540);
    }
  }

  function triggerCoreImpact(dirX, dirY, entry) {
    const angle = Math.atan2(dirY, dirX);
    core.style.setProperty("--gleam-angle", `${angle.toFixed(3)}rad`);
    core.classList.remove("is-piercing");
    // Restart the sweep cleanly when clicks re-trigger it in quick succession.
    void core.offsetWidth;
    core.classList.add("is-docked", "is-piercing");

    if (canAnimate && !reducedMotionQuery.matches) {
      coreImpulseAnim?.cancel();
      const nudgeX = (dirX * 1.8).toFixed(2);
      const nudgeY = (dirY * 1.8).toFixed(2);
      coreImpulseAnim = core.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(1)" },
          { transform: `translate3d(${nudgeX}px, ${nudgeY}px, 0) scale(0.982)`, offset: 0.16 },
          { transform: "translate3d(0, 0, 0) scale(1.034)", offset: 0.46 },
          { transform: "translate3d(0, 0, 0) scale(1)" }
        ],
        { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }

    lights.triggerArrival(dirX, dirY, pulseOrbitRing);
    moved += 1;
    pushDockedTrail(entry, true);
    showOnCard(entry, true);

    unschedule(corePierceTimer);
    corePierceTimer = defer(() => core.classList.remove("is-piercing"), 440);
    unschedule(coreDockTimer);
    coreDockTimer = defer(() => core.classList.remove("is-docked"), 620);
  }

  function dock(nextIndex) {
    cancelDock(true);
    index = nextIndex;
    const app = apps[index];
    const entry = slotEntries[index];
    if (!boot.playing) {
      showOnCard(entry, false);
      return;
    }

    const tile = app.querySelector(".orbit-tile");
    if (hovered === tile) hideTooltip();
    boot.motion.hold(app, false);

    const fromRect = tile.getBoundingClientRect();
    const coreRect = core.getBoundingClientRect();
    const box = orbit.getBoundingClientRect();
    const scale = box.width / (orbit.offsetWidth || 1) || 1;
    const tileW = fromRect.width / scale;
    const tileH = fromRect.height / scale;

    const p0 = {
      x: (fromRect.left + fromRect.width / 2 - box.left) / scale,
      y: (fromRect.top + fromRect.height / 2 - box.top) / scale
    };
    const p3 = {
      x: (coreRect.left + coreRect.width / 2 - box.left) / scale,
      y: (coreRect.top + coreRect.height / 2 - box.top) / scale
    };

    const rx = p3.x - p0.x;
    const ry = p3.y - p0.y;
    // The arc bends to either side at random, so arrivals never settle into one sweep.
    const side = Math.random() < 0.5 ? 1 : -1;
    const mid = { x: (p0.x + p3.x) / 2 + ry * ARC * side, y: (p0.y + p3.y) / 2 - rx * ARC * side };
    const ctrl = { x: 2 * mid.x - (p0.x + p3.x) / 2, y: 2 * mid.y - (p0.y + p3.y) / 2 };

    // Full size to the middle of the arc, 0.92 there, 0.46 and gone at the hub; sampled into compositor keyframes
    // so the flight keeps the display's own rate.
    const keyframes = [];
    for (let k = 0; k <= FLIGHT_SAMPLES; k++) {
      const rawT = k / FLIGHT_SAMPLES;
      const s = drawerEase(rawT);
      const pos = quadPoint(p0, ctrl, p3, s);
      const flyerScale = s < 0.54 ? 1 - (s / 0.54) * 0.08 : 0.92 - ((s - 0.54) / 0.46) * 0.46;
      keyframes.push({
        offset: rawT,
        transform: `translate3d(${(pos.x - tileW / 2).toFixed(2)}px, ${(pos.y - tileH / 2).toFixed(2)}px, 0) scale(${flyerScale.toFixed(3)})`,
        opacity: s < 0.54 ? 1 : Math.max(0, 1 - (s - 0.54) / 0.46)
      });
    }
    // The current fires as the app slips under the hub's rim (eased progress 0.95), so it seems to run straight through.
    let impactT = 1;
    for (let k = 0; k <= 400; k++) {
      if (drawerEase(k / 400) >= 0.95) {
        impactT = k / 400;
        break;
      }
    }

    const flyer = document.createElement("span");
    flyer.className = "orbit-flyer";
    flyer.setAttribute("aria-hidden", "true");
    flyer.style.width = `${tileW}px`;
    flyer.style.height = `${tileH}px`;
    flyer.append(...makeIconElements(entry.icons, 22));
    flyer.style.transform = keyframes[0].transform;
    orbit.append(flyer);

    activeFlyer = flyer;
    tile.dataset.docking = "true";
    // Fallback respawn in case the wave is skipped or interrupted.
    respawnTimers.set(
      index,
      defer(() => respawnSlot(index, true), 1850)
    );

    const anim = flyer.animate(keyframes, { duration: FLIGHT_MS, easing: "linear", fill: "forwards" });
    flight = anim;
    runMeterBeam(impactT * FLIGHT_MS, 280);
    lights.setFlight(() => (flight === anim ? quadPoint(p0, ctrl, p3, drawerEase(clamp((anim.currentTime ?? 0) / FLIGHT_MS, 0, 1))) : null));
    anim.onfinish = () => {
      if (flight !== anim) return;
      flight = null;
      lights.setFlight(null);
      flyer.remove();
      if (activeFlyer === flyer) activeFlyer = null;
    };
    impactTimer = defer(() => {
      const endTan = quadTangent(p0, ctrl, p3, 0.97);
      const tLen = Math.hypot(endTan.x, endTan.y) || 1;
      triggerCoreImpact(endTan.x / tLen, endTan.y / tLen, entry);
    }, impactT * FLIGHT_MS);
  }

  function shuffleOrbit() {
    cancelDock(false);
    hideTooltip();
    if (boot.playing) {
      shuffleBtn.animate(
        [{ transform: "scale(1)" }, { transform: "scale(0.84)", offset: 0.3 }, { transform: "scale(1.08)", offset: 0.7 }, { transform: "scale(1)" }],
        { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      runMeterBeam(320, 140);
    }

    // Reserve 8 distinct fresh entries from the 48-app catalog.
    const used = new Set(slotEntries.map((e) => e.key));
    const nextBatch = apps.map(() => {
      const entry = drawNext(used);
      if (entry) used.add(entry.key);
      return entry;
    });

    if (!boot.playing) {
      nextBatch.forEach((entry, slotIndex) => {
        if (entry) applyEntryToSlot(slotIndex, entry, false);
      });
      if (nextBatch[0]) showOnCard(nextBatch[0], false);
      return;
    }

    lights.triggerShuffleWave((ringIndex, exitAngle) => {
      const box = orbit.getBoundingClientRect();
      const scale = box.width / (orbit.offsetWidth || 1) || 1;
      const cx = (orbit.offsetWidth || box.width / scale) / 2;
      const cy = (orbit.offsetHeight || box.height / scale) / 2;

      apps.forEach((app, slotIndex) => {
        const isFar = app.classList.contains("orbit-app-far");
        if ((ringIndex === 1) !== isFar) return;
        const entry = nextBatch[slotIndex];
        if (!entry) return;
        const tile = app.querySelector(".orbit-tile");
        const pt = tileCenterInOrbit(tile);
        const tileAngle = Math.atan2(pt.y - cy, pt.x - cx);
        const rawDiff = Math.abs(((tileAngle - exitAngle + Math.PI * 3) % TAU) - Math.PI);
        const staggerMs = Math.round((rawDiff / Math.PI) * 90);
        const swapTimer = defer(() => {
          kissTimers.delete(swapTimer);
          applyEntryToSlot(slotIndex, entry, true);
        }, staggerMs);
        kissTimers.add(swapTimer);
      });
    });

    schedule(2600);
  }

  // Arrivals come from anywhere on the orbit; only the last few slots and hovered tiles are skipped so nothing vanishes
  // right under the visitor's pointer.
  const recent = [];
  function pickNext() {
    const pool = apps
      .map((app, i) => ({ i, tile: app.querySelector(".orbit-tile") }))
      .filter(({ i, tile }) => i !== index && !recent.includes(i) && tile !== hovered && tile.dataset.docking !== "true")
      .map(({ i }) => i);
    const next = pool[Math.floor(Math.random() * pool.length)] ?? (index + 1) % apps.length;
    recent.push(next);
    if (recent.length > 3) recent.shift();
    return next;
  }

  function schedule(delay = 4200) {
    unschedule(nextAppTimer);
    if (boot.playing) {
      nextAppTimer = defer(() => {
        dock(pickNext());
        schedule(3800 + Math.random() * 1000);
      }, delay);
    }
  }

  let wasPlaying = null;
  function onPlayback(playing) {
    bindWake();
    shuffleBtn.hidden = catalog.length <= apps.length;
    shuffleBtn.setAttribute("aria-label", t("orbitShuffle"));
    if (playing === wasPlaying && boot.allowMotion) return;
    wasPlaying = playing;
    if (!playing) {
      if (boot.allowMotion) {
        freeze();
      } else {
        unschedule(nextAppTimer);
        cancelDock(false);
      }
      hideTooltip();
      boot.motion.release();
      return;
    }
    for (const animation of frozen) animation.play();
    frozen.clear();
    for (const event of events) arm(event);
    if (events.has(nextAppTimer)) return;
    // The first arrival keeps its time from the first paint, however late the page's strings arrived.
    schedule(firstArrival ? Math.max(300, FIRST_ARRIVAL_MS - (performance.now() - boot.startedAt)) : FIRST_ARRIVAL_MS);
    firstArrival = false;
  }

  for (const [i, app] of apps.entries()) {
    const tile = app.querySelector(".orbit-tile");
    tile.disabled = false;
    tile.setAttribute("aria-label", app.dataset.name ?? "");
    const showTooltip = () => {
      if (tile.dataset.docking === "true") return;
      hovered = tile;
      hoveredApp = app;
      tipReady = false;
      tipClock = 0;
      updateTooltip(slotEntries[i]);
      triggerTooltipFlutter(0, 0.65);
      requestAnimationFrame(() => {
        if (hovered === tile) tooltip.dataset.visible = "true";
      });
      lights.setPointerFocus(boot.motion.tilePoint(app) || tileCenterInOrbit(tile));
    };
    tile.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || !finePointerQuery.matches) return;
      boot.motion.hold(app, true);
      showTooltip();
    });
    tile.addEventListener("pointerleave", () => {
      boot.motion.hold(app, false);
      hideTooltip();
    });
    tile.addEventListener("focus", () => {
      if (!tile.matches(":focus-visible")) return;
      boot.motion.hold(app, true);
      showTooltip();
    });
    tile.addEventListener("blur", () => {
      boot.motion.hold(app, false);
      hideTooltip();
    });
    tile.addEventListener("click", () => {
      dock(i);
      schedule(4600);
    });
  }

  shuffleBtn.addEventListener("click", shuffleOrbit);

  stage.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideTooltip();
  });

  window.addEventListener("resize", placeTooltipStatic);
  card.hidden = false;
  total.textContent = t("orbitAnyApp");
  pushDockedTrail(slotEntries[index], false);
  showOnCard(slotEntries[index], false);
  boot.listeners.add(onPlayback);
  onPlayback(boot.playing);
}

window.KITFERRY_HERO_ORBIT = initHeroOrbit;
const stageNow = document.getElementById("orbit-stage");
if (stageNow) bootOrbit(stageNow);
})();
