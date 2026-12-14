'use strict';
// The machines under the street. Each runs when it comes into view, and again when pressed.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const INK = '#f4ead9';
  const DIM = '#6d5c52';
  const HOT = '#ff7a3d';
  const GO = '#7ee0b8';
  const SUN = '#ffd66b';

  // Each scene draws itself at progress p (0 to 1) and time t, on a 40 by 24 grid.
  const SCENES = {
    // Two brackets close in on each value until it is pinned between them.
    symveig(cell, p, t) {
      for (let x = 2; x < 38; x++) cell(x, 18, DIM);
      [8, 20, 31].forEach((at, i) => {
        const q = clamp(p * 1.5 - i * 0.2);
        const half = Math.round(1 + (1 - q) * 4);
        const colour = q === 1 ? GO : HOT;
        for (const side of [-1, 1]) { cell(at + side * half, 11, colour, 1, 8); cell(at + side * half - (side > 0 ? 1 : 0), 11, colour, 2, 1); cell(at + side * half - (side > 0 ? 1 : 0), 18, colour, 2, 1); }
        cell(at, 17, q === 1 && Math.floor(t / 500) % 2 ? SUN : INK, 1, 3);
      });
      cell(2, 4, DIM, 10, 1); cell(2, 6, DIM, 7, 1);
    },
    // Blocks fly from one disk to another, then the check passes.
    rdd(cell, p) {
      const disk = (x) => { cell(x, 6, DIM, 11, 14); cell(x + 1, 7, '#1d1714', 9, 12); cell(x + 4, 4, DIM, 3, 2); };
      disk(2); disk(27);
      const done = Math.floor(p * 24);
      for (let i = 0; i < 24; i++) {
        const col = i % 4;
        const row = 5 - Math.floor(i / 4);
        if (i >= done) cell(3 + col * 2, 8 + row * 2, HOT, 2, 2);
        else cell(28 + col * 2, 8 + row * 2, GO, 2, 2);
      }
      const f = (p * 24) % 1;
      if (p < 1) cell(12 + f * 15, 11 - Math.sin(f * Math.PI) * 6, SUN, 2, 2);
      else [[17, 12], [18, 13], [19, 14], [20, 13], [21, 12], [22, 11], [23, 10]].forEach(([x, y]) => cell(x, y, GO, 1, 2));
    },
    // Loose dotfiles get pulled into one folder, linked.
    dotman(cell, p) {
      cell(24, 8, SUN, 6, 2); cell(24, 10, SUN, 13, 10);
      [[4, 4], [10, 14], [3, 19], [14, 5]].forEach(([x, y], i) => {
        const q = clamp(p * 1.6 - i * 0.2);
        const tx = 26 + (i % 2) * 6;
        const ty = 12 + Math.floor(i / 2) * 4;
        if (q === 1) for (let k = x; k < 24; k += 3) cell(k, y + Math.round(((ty - y) * (k - x)) / (24 - x)), DIM);
        const cx = x + (tx - x) * q;
        const cy = y + (ty - y) * q;
        cell(cx, cy, INK, 3, 3); cell(cx, cy + 2, HOT);
      });
    },
    // A small screen talks to a server down a dotted line.
    'thin-client'(cell, p, t) {
      cell(2, 9, INK, 11, 9); cell(3, 10, '#1d1714', 9, 7);
      const typed = Math.floor(clamp(p * 1.4) * 14);
      for (let i = 0; i < typed; i++) cell(4 + (i % 7), 11 + Math.floor(i / 7) * 2, GO);
      if (Math.floor(t / 400) % 2) cell(4 + (typed % 7), 11 + Math.floor(typed / 7) * 2, INK);
      cell(29, 3, DIM, 9, 18);
      for (let r = 0; r < 4; r++) { cell(30, 5 + r * 4, '#1d1714', 7, 2); cell(31, 5 + r * 4, p === 1 && (Math.floor(t / 250) + r) % 3 ? GO : HOT); }
      for (let x = 14; x < 29; x += 2) cell(x, 13, DIM);
      if (p > 0.1) for (const off of [0, 0.5]) { const f = (t / 900 + off) % 1; cell(14 + f * 14, 12, SUN, 1, 3); }
    },
    // A lens sweeps across rows of profiles and settles on one.
    reconGram(cell, p) {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
        const x = 3 + c * 7;
        const y = 4 + r * 10;
        const found = p === 1 && r === 1 && c === 3;
        const colour = found ? HOT : DIM;
        cell(x, y, '#1d1714', 6, 8); cell(x + 2, y + 1, colour, 2, 2); cell(x + 1, y + 4, colour, 4, 3);
      }
      const lx = p < 0.75 ? 6 + Math.sin(p * 8) * 3 + p * 30 : 27;
      const ly = p < 0.75 ? 8 + Math.sin(p * 17) * 6 : 17;
      for (let a = 0; a < 6.283; a += 0.25) cell(lx + Math.cos(a) * 5, ly + Math.sin(a) * 5, INK);
      cell(lx + 4, ly + 4, INK, 2, 2); cell(lx + 6, ly + 6, INK, 2, 2);
    },
    // Districts warm up as the data comes in.
    'map-this'(cell, p, t) {
      const HEAT = ['#3d332d', '#6b4a34', '#a85a33', '#ff7a3d'];
      for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) {
        if ((r === 0 && (c < 2 || c > 8)) || (r === 5 && c < 4)) continue;
        const heat = Math.max(0, 3 - Math.round(Math.hypot(c - 6, (r - 2) * 1.3) / 1.6));
        cell(5 + c * 3, 3 + r * 3, HEAT[Math.min(heat, Math.floor(p * 4 - c * 0.08))] || HEAT[0], 3, 3);
      }
      const drop = clamp(p * 3 - 2);
      if (drop > 0) { const y = -4 + drop * 10 + (p === 1 ? Math.round(Math.sin(t / 300)) : 0); cell(22, y, INK, 3, 3); cell(23, y + 3, INK, 1, 2); cell(23, y + 1, HOT); }
    },
  };

  const machines = [...document.querySelectorAll('[data-scene]')].map((button) => {
    const g = button.querySelector('canvas').getContext('2d');
    const cell = (x, y, colour, w = 1, h = 1) => { g.fillStyle = colour; g.fillRect(Math.round(x) * 8, Math.round(y) * 8, w * 8 - 1, h * 8 - 1); };
    const m = { button, seen: false, start: null };
    m.draw = (now) => {
      const p = calm || m.start === null ? (calm ? 1 : 0) : clamp((now - m.start) / 2600);
      g.clearRect(0, 0, 320, 192);
      SCENES[button.dataset.scene](cell, p, calm ? 0 : now);
    };
    button.addEventListener('click', () => { m.start = performance.now(); wake(); });
    m.draw(0);
    return m;
  });

  // One loop for all of them, only while one is on screen.
  let looping = false;
  let last = 0;
  const running = () => !calm && !document.hidden && machines.some((m) => m.seen);
  function wake() {
    if (looping || !running()) return;
    looping = true;
    requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!running()) { looping = false; return; }
    if (now - last >= 50) {
      last = now;
      for (const m of machines) if (m.seen) m.draw(now);
    }
    requestAnimationFrame(tick);
  }
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const m = machines.find((x) => x.button === e.target);
      if (e.isIntersecting && !m.seen) m.start = performance.now();
      m.seen = e.isIntersecting;
    }
    wake();
  }, { threshold: 0.4 });
  for (const m of machines) watch.observe(m.button);
  document.addEventListener('visibilitychange', wake);

  /* The ground between the street and the workshop. */
  const soil = document.querySelector('.soil');
  const s = soil.getContext('2d');
  const ground = () => {
    const cols = Math.ceil(soil.clientWidth / 8);
    soil.width = cols * 8;
    const cell = (x, y, colour, w = 1, h = 1) => { s.fillStyle = colour; s.fillRect(x * 8, y * 8, w * 8 - 1, h * 8 - 1); };
    for (let y = 0; y < 12; y++) for (let x = 0; x < cols; x++) {
      const grain = (x * 7 + y * 13 + ((x * y) % 5)) % 11;
      // Turf, then thinning gravel into the dark.
      if (y === 0) cell(x, y, grain % 3 ? '#4f7d4a' : '#6a9c5a');
      else if (grain > y) cell(x, y, grain % 2 ? '#6b4a34' : '#4a342a');
    }
    for (let x = 6; x < cols; x += 31) for (let i = 0; i < 4; i++) cell(x + (i % 2), 1 + i, '#8d642e');
    for (let x = 0; x < cols; x++) cell(x, 8, x % 9 === 0 ? '#c9c2b2' : '#8b847a');
    // The ladder down.
    const l = Math.min(cols - 6, 6);
    cell(l, 0, '#e8b25c', 1, 12); cell(l + 4, 0, '#e8b25c', 1, 12);
    for (let y = 1; y < 12; y += 2) cell(l + 1, y, '#e8b25c', 3, 1);
  };
  ground();
  addEventListener('resize', ground);
})();
