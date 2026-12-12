// Section 1: the hero's transfer orbit. Apps circle KitFerry on two rings over a field of warm lamps; every few
// seconds one flies into the hub, a current runs through the lattice and a ring of light travels out to the others.
// A deferred classic script that leaves one function on window; app.js calls it with its own t() and reduced-motion
// query, so this file needs no strings of its own and app.js still runs where this file is absent. No dependencies.
(() => {
const TAU = Math.PI * 2;

// The flight: a gentle arc into the hub, 840 ms on the drawer curve.
const FLIGHT_MS = 840;
const ARC = 0.24;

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

  // The lamps cross-fade over half a second, so repainting them more than about 160 times a second shows nothing new.
  // On a 240 Hz or faster display every other frame is left to the flying app, which is the motion the eye follows.
  const MIN_PAINT_MS = 6;
  let lastPaint = 0;

  function tick(now) {
    if (!running) return;
    const dt = clamp(lastNow ? (now - lastNow) / 1000 : 1 / 120, 0.001, 0.05);
    lastNow = now;
    update(dt);
    if (now - lastPaint >= MIN_PAINT_MS) {
      lastPaint = now;
      render();
    }
    raf = requestAnimationFrame(tick);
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
    setFlight(sample) {
      if (!sample) return;
      // The app drags a short line of lit squares behind it, the signal arriving.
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
    },
    triggerArrival(dirX, dirY, onRingReach) {
      const len = Math.hypot(dirX, dirY) || 1;
      const ux = dirX / len;
      const uy = dirY / len;
      const exitDelay = signal(ux, uy);
      waves.push({ start: clock + exitDelay, exitAngle: Math.atan2(uy, ux), ringFired: [false, false], onRingReach });
      surge = Math.max(surge, 0.6);
    },
    clearEffects() {
      pulses = [];
      waves = [];
    },
    renderStill() {
      layout();
      render();
    }
  };
}

// ---------- The orbit ----------

/**
 * @param {HTMLElement} stage  #orbit-stage
 * @param {{ t: (key: string, vars?: Record<string, unknown>) => string, reducedMotionQuery: MediaQueryList }} deps
 */
function initHeroOrbit(stage, { t, reducedMotionQuery }) {
  const orbit = stage.querySelector(".orbit");
  const core = orbit?.querySelector(".orbit-core");
  const apps = orbit ? Array.from(orbit.querySelectorAll(".orbit-app")) : [];
  const tooltip = stage.querySelector("[data-orbit-tooltip]");
  const card = stage.querySelector(".orbit-card");
  if (!orbit || !core || !apps.length || !tooltip || !card) return;
  const cardHead = card.querySelector(".orbit-card-head");
  const icon = card.querySelector("[data-orbit-icon]");
  const name = card.querySelector("[data-orbit-name]");
  const size = card.querySelector("[data-orbit-size]");
  const step = card.querySelector("[data-orbit-step]");
  const total = card.querySelector("[data-orbit-total]");
  const meter = card.querySelector(".orbit-meter span");
  const pause = card.querySelector(".orbit-play");
  if (!cardHead || !icon || !name || !size || !step || !total || !meter || !pause) return;
  const count = Number(card.dataset.count) || apps.length;
  const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const lights = createOrbitLighting(orbit);
  const canAnimate = typeof core.animate === "function";

  let index = 0;
  // The example PC's count only ever climbs: each arrival is one more item moved, and a full run starts over at one.
  let moved = 1;
  let inView = !("IntersectionObserver" in window);
  let userPaused = false;
  let nextAppTimer = 0;
  let coreDockTimer = 0;
  let corePierceTimer = 0;
  let releaseTileTimer = 0;
  let cardKissTimer = 0;
  let flightRaf = 0;
  let activeFlyer = null;
  let coreImpulseAnim = null;
  let highlightedTile = null;
  let hovered = null;
  const kissTimers = new Set();

  function clearKissTimers() {
    for (const id of kissTimers) window.clearTimeout(id);
    kissTimers.clear();
    for (const el of orbit.querySelectorAll("[data-wave-kiss]")) delete el.dataset.waveKiss;
    delete card.dataset.waveKiss;
  }

  function showOnCard(app, animated = false) {
    const nextName = app.dataset.name ?? "";
    const changed = name.textContent !== nextName && name.textContent !== "";
    icon.src = app.querySelector("img").src;
    name.textContent = nextName;
    size.textContent = app.dataset.size ?? "";
    step.textContent = t("orbitStep", { step: moved, count });
    meter.style.transform = `scaleX(${moved / count})`;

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

  function hideTooltip() {
    hovered = null;
    delete tooltip.dataset.visible;
    tooltip.hidden = true;
    lights.setPointerFocus(null);
  }

  function placeTooltip() {
    if (!hovered) return;
    const box = hovered.getBoundingClientRect();
    const parent = stage.getBoundingClientRect();
    const x = Math.max(
      8,
      Math.min(parent.width - tooltip.offsetWidth - 8, box.left - parent.left + (box.width - tooltip.offsetWidth) / 2)
    );
    const above = box.top - parent.top - tooltip.offsetHeight - 8;
    const y = above >= 6 ? above : box.bottom - parent.top + 8;
    tooltip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  function cancelDock() {
    window.cancelAnimationFrame(flightRaf);
    flightRaf = 0;
    if (activeFlyer) {
      activeFlyer.remove();
      activeFlyer = null;
    }
    if (coreImpulseAnim) {
      coreImpulseAnim.cancel();
      coreImpulseAnim = null;
    }
    window.clearTimeout(coreDockTimer);
    window.clearTimeout(corePierceTimer);
    window.clearTimeout(releaseTileTimer);
    window.clearTimeout(cardKissTimer);
    clearKissTimers();
    if (highlightedTile) delete highlightedTile.dataset.docking;
    highlightedTile = null;
    core.classList.remove("is-docked", "is-piercing");
    lights.clearEffects();
  }

  // The ring of light reaches each orbit in turn: its apps lift a hair, nearest the exit first, then the card's edge warms.
  function pulseOrbitRing(ringIndex, exitAngle) {
    if (!canAnimate || reducedMotionQuery.matches) return;
    const box = orbit.getBoundingClientRect();
    const scale = box.width / (orbit.offsetWidth || 1) || 1;
    const cx = (orbit.offsetWidth || box.width / scale) / 2;
    const cy = (orbit.offsetHeight || box.height / scale) / 2;

    for (const app of apps) {
      const isFar = app.classList.contains("orbit-app-far");
      if ((ringIndex === 1) !== isFar) continue;
      const tile = app.querySelector(".orbit-tile");
      if (tile === highlightedTile) continue;

      const pt = tileCenterInOrbit(tile);
      const tileAngle = Math.atan2(pt.y - cy, pt.x - cx);
      const rawDiff = Math.abs(((tileAngle - exitAngle + Math.PI * 3) % TAU) - Math.PI);
      const staggerMs = Math.round((rawDiff / Math.PI) * 95);

      const startTimer = window.setTimeout(() => {
        kissTimers.delete(startTimer);
        tile.dataset.waveKiss = "true";
        tile.animate([{ scale: "1" }, { scale: "1.032", offset: 0.34 }, { scale: "1" }], {
          duration: 420,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)"
        });
        const endTimer = window.setTimeout(() => {
          kissTimers.delete(endTimer);
          delete tile.dataset.waveKiss;
        }, 380);
        kissTimers.add(endTimer);
      }, staggerMs);
      kissTimers.add(startTimer);
    }

    if (ringIndex === 1) {
      card.dataset.waveKiss = "true";
      window.clearTimeout(cardKissTimer);
      cardKissTimer = window.setTimeout(() => {
        delete card.dataset.waveKiss;
      }, 540);
    }
  }

  function triggerCoreImpact(dirX, dirY, app, tile) {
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
    moved = (moved % count) + 1;
    showOnCard(app, true);

    window.clearTimeout(corePierceTimer);
    corePierceTimer = window.setTimeout(() => core.classList.remove("is-piercing"), 440);
    window.clearTimeout(coreDockTimer);
    coreDockTimer = window.setTimeout(() => core.classList.remove("is-docked"), 620);
    window.clearTimeout(releaseTileTimer);
    releaseTileTimer = window.setTimeout(() => {
      delete tile.dataset.docking;
      if (highlightedTile === tile) highlightedTile = null;
    }, 1050);
  }

  function dock(nextIndex) {
    cancelDock();
    index = nextIndex;
    const app = apps[index];
    if (stage.dataset.playing !== "true") {
      showOnCard(app, false);
      return;
    }

    const tile = app.querySelector(".orbit-tile");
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

    const flyer = document.createElement("span");
    flyer.className = "orbit-flyer";
    flyer.setAttribute("aria-hidden", "true");
    flyer.style.width = `${tileW}px`;
    flyer.style.height = `${tileH}px`;
    flyer.append(app.querySelector("img").cloneNode(true));
    flyer.style.transform = `translate3d(${(p0.x - tileW / 2).toFixed(2)}px, ${(p0.y - tileH / 2).toFixed(2)}px, 0) scale(1)`;
    orbit.append(flyer);

    activeFlyer = flyer;
    highlightedTile = tile;
    tile.dataset.docking = "true";

    const startTime = performance.now();
    let impactTriggered = false;

    // The flight is stepped on the display's own frames: the lamps under the app have to light on the same frame it passes.
    const stepFlight = (now) => {
      if (activeFlyer !== flyer) return;
      const rawT = Math.min(1, Math.max(0, (now - startTime) / FLIGHT_MS));
      const s = drawerEase(rawT);
      const pos = quadPoint(p0, ctrl, p3, s);
      const tan = quadTangent(p0, ctrl, p3, s);

      // Full size to the middle of the arc, 0.92 there, 0.46 and gone at the hub.
      const flyerScale = s < 0.54 ? 1 - (s / 0.54) * 0.08 : 0.92 - ((s - 0.54) / 0.46) * 0.46;
      const flyerOpacity = s < 0.54 ? 1 : 1 - (s - 0.54) / 0.46;

      flyer.style.transform = `translate3d(${(pos.x - tileW / 2).toFixed(2)}px, ${(pos.y - tileH / 2).toFixed(2)}px, 0) scale(${flyerScale.toFixed(3)})`;
      flyer.style.opacity = flyerOpacity.toFixed(3);

      lights.setFlight({ x: pos.x, y: pos.y, vx: tan.x, vy: tan.y, progress: s });

      // The current fires as the app slips under the hub's rim, so it seems to run straight through.
      if (!impactTriggered && s >= 0.95) {
        impactTriggered = true;
        const endTan = quadTangent(p0, ctrl, p3, 0.97);
        const tLen = Math.hypot(endTan.x, endTan.y) || 1;
        triggerCoreImpact(endTan.x / tLen, endTan.y / tLen, app, tile);
      }

      if (rawT < 1) {
        flightRaf = window.requestAnimationFrame(stepFlight);
      } else {
        lights.setFlight(null);
        flyer.remove();
        if (activeFlyer === flyer) activeFlyer = null;
        flightRaf = 0;
      }
    };

    flightRaf = window.requestAnimationFrame(stepFlight);
  }

  // Arrivals come from anywhere on the orbit; only the last few are kept out so none repeats soon.
  const recent = [];
  function pickNext() {
    const pool = apps.map((_, i) => i).filter((i) => i !== index && !recent.includes(i));
    const next = pool[Math.floor(Math.random() * pool.length)] ?? (index + 1) % apps.length;
    recent.push(next);
    if (recent.length > 3) recent.shift();
    return next;
  }

  function schedule(delay = 4200) {
    window.clearTimeout(nextAppTimer);
    if (stage.dataset.playing === "true") {
      nextAppTimer = window.setTimeout(() => {
        dock(pickNext());
        schedule(3800 + Math.random() * 1000);
      }, delay);
    }
  }

  function syncPlayback() {
    const allowMotion = canAnimate && !reducedMotionQuery.matches;
    const playing = allowMotion && inView && !document.hidden && !userPaused;
    stage.dataset.playing = String(playing);
    stage.dataset.userPaused = String(userPaused);
    pause.hidden = !allowMotion;
    pause.setAttribute("aria-label", t(userPaused ? "orbitPlay" : "orbitPause"));
    lights.setRunning(playing);
    if (!playing) {
      cancelDock();
      hideTooltip();
      lights.renderStill();
      showOnCard(apps[index], false);
    } else {
      schedule(1800);
    }
  }

  for (const [i, app] of apps.entries()) {
    const tile = app.querySelector(".orbit-tile");
    tile.disabled = false;
    tile.setAttribute("aria-label", app.dataset.name ?? "");
    const showTooltip = () => {
      hovered = tile;
      tooltip.textContent = t("orbitTooltip", { name: app.dataset.name || "", size: app.dataset.size || "" });
      tooltip.hidden = false;
      placeTooltip();
      requestAnimationFrame(() => {
        if (hovered === tile) tooltip.dataset.visible = "true";
      });
      lights.setPointerFocus(tileCenterInOrbit(tile));
    };
    tile.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "touch" && finePointerQuery.matches) showTooltip();
    });
    tile.addEventListener("pointerleave", hideTooltip);
    tile.addEventListener("focus", () => {
      if (tile.matches(":focus-visible")) showTooltip();
    });
    tile.addEventListener("blur", hideTooltip);
    tile.addEventListener("click", () => {
      dock(i);
      schedule(5000);
    });
  }

  pause.addEventListener("click", () => {
    userPaused = !userPaused;
    syncPlayback();
  });

  stage.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideTooltip();
  });

  window.addEventListener("resize", placeTooltip);
  card.hidden = false;
  total.textContent = t("orbitTotal", { size: card.dataset.size || "" });
  showOnCard(apps[index], false);
  syncPlayback();

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        if (!entry || inView === entry.isIntersecting) return;
        inView = entry.isIntersecting;
        syncPlayback();
      },
      { threshold: 0.12 }
    ).observe(stage);
  }
  document.addEventListener("visibilitychange", syncPlayback);
  reducedMotionQuery.addEventListener?.("change", syncPlayback);
}

window.KITFERRY_HERO_ORBIT = initHeroOrbit;
})();
