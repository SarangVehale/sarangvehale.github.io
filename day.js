'use strict';
// One clock drives the page: the sky, and which product is at work.
(() => {
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const range = $('#t');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 56.01rem)');
  const clamp = (v) => Math.min(1, Math.max(0, v));

  const GLYPHS = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111', ':': '000010000010000',
  };
  const write = (g, text, x, y, size, colour) => {
    g.fillStyle = colour;
    for (const ch of text) {
      for (let i = 0; i < 15; i++) if (GLYPHS[ch][i] === '1') g.fillRect(x + (i % 3) * size, y + Math.floor(i / 3) * size, size - 2, size - 2);
      x += size * 4;
    }
  };
  const two = (v) => String(v).padStart(2, '0');
  const hhmm = (m) => `${two(Math.floor(m / 60))}:${two(m % 60)}`;

  // Who has the room at each hour.
  const SHIFTS = [
    ['book', 0, 360, 'Night. The book is still open where you left it'],
    ['hermes', 360, 480, 'Morning. Hermes reads the feeds so you do not have to'],
    ['inbox', 480, 660, 'The mail is in. Inbox Agent puts what needs you on top'],
    ['still', 660, 1140, 'Time to work. Still closes everything you did not allow'],
    ['book', 1140, 1440, 'Evening. Stop on the big screen, pick up on the phone'],
  ];
  const owner = (m) => SHIFTS.find(([, from, to]) => m >= from && m < to);

  /* The sky is the page's index: a street drawn in blocks. Each product has its
     own building at its own hour, and someone walks between them all day. */
  const sky = $('#sky');
  const g = sky.getContext('2d');
  const back = document.createElement('canvas');
  const bg = back.getContext('2d');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const STOPS = [
    [0, '#0d1020', '#23244a'], [300, '#141833', '#4a3a68'], [390, '#f6c6a8', '#fff3e4'], [540, '#a9d4ff', '#ffffff'],
    [960, '#8fc6ff', '#ffffff'], [1110, '#ff9d6b', '#ffe3c4'], [1185, '#4a3a78', '#d9766a'], [1260, '#141833', '#2e2a58'], [1440, '#0d1020', '#23244a'],
  ];
  const tone = (m, k) => {
    const i = Math.max(1, STOPS.findIndex(([at]) => at >= m));
    const a = STOPS[i - 1];
    const b = STOPS[i];
    const p = clamp((m - a[0]) / (b[0] - a[0] || 1));
    const ca = hex(a[k]);
    const cb = hex(b[k]);
    return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * p)).join(',')})`;
  };
  const ROWS = 40;
  const GROUND = 36;
  let CELL = 8;
  let cols = 0;
  let painted = '';
  const isNight = (m) => m >= 1170 || m < 360;
  // A fixed but even spread for the stars, without stripes.
  const scatter = (i, k) => Math.floor(Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 * 100000);
  const cell = (x, y, colour, w = 1, h = 1) => { g.fillStyle = colour; g.fillRect(Math.round(x) * CELL, Math.round(y) * CELL, w * CELL - 1, h * CELL - 1); };
  // A sprite is a picture in text: one letter per block.
  const stamp = (rows, x, y, ink) => rows.forEach((row, j) => [...row].forEach((c, i) => { if (ink[c]) cell(x + i, y + j, ink[c]); }));

  const PAPER = ['##########..', '#wwwwwwww#..', '#w######w###', '#wwwwwwww#w#', '#w##w###w#w#', '#w##wwwww#w#', '#w##w###w#w#', '#wwwwwwww#w#', '#w######w#w#', '#wwwwwwww#w#', '############'];
  const BOX = ['..#######....', '.#########..o', '###########.o', '#####www###oo', '####wwwww##o.', '###########o.', '###########..', '###########..', '....###......', '....###......', '....###......', '....###......'];
  const LETTER = ['########', '#e####e#', '#we##ew#', '#wweeww#', '#wwwwww#', '########'];
  const LAMP = ['.#####.', '#######', '...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '..###..'];
  const WALK = [['.##.', '.##.', 'oooo', '.##.', '.##.', '#..#', '#..#'], ['.##.', '.##.', 'oooo', '.##.', '.##.', '.##.', '.##.']];
  const SIT = ['.##...', '.##...', 'oooo..', '.##...', '.####.', '....#.', '....#.'];

  const resize = () => {
    CELL = sky.clientWidth < 330 ? 4 : sky.clientWidth < 700 ? 5 : 8;
    cols = Math.ceil(sky.clientWidth / CELL);
    for (const c of [sky, back]) { c.width = cols * CELL; c.height = ROWS * CELL; }
    sky.style.height = `${ROWS * CELL}px`;
    painted = '';
  };
  // The dithered light is costly, so it is painted once per few minutes and reused.
  const paintLight = (m) => {
    const key = `${Math.floor(m / 6)}`;
    if (key === painted) return;
    painted = key;
    bg.fillStyle = tone(m, 2);
    bg.fillRect(0, 0, back.width, back.height);
    bg.fillStyle = tone(m, 1);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < cols; x++) {
      if (BAYER[(y % 4) * 4 + (x % 4)] / 16 >= y / ROWS) bg.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
    }
  };
  const at = (hour) => Math.round((hour / 24) * (cols - 13)) + 1;
  // Where each building stands, and the hour a click on it goes to.
  const PLACES = () => {
    const sizes = [12, 14, 8, 17];
    const hours = [440, 550, 672, 1340];
    // A wide street stands each building at its own hour. A narrow one spaces them evenly, so none collide.
    if (cols >= 110) return [at(5.5), at(10), at(15), at(21.5)].map((x, i) => [x, sizes[i], hours[i]]);
    const gap = (cols - sizes.reduce((a, b) => a + b)) / 5;
    let x = gap;
    return sizes.map((width, i) => { const place = [Math.round(x), width, hours[i]]; x += width + gap; return place; });
  };

  let walker = null;
  const drawSky = (m, t) => {
    paintLight(m);
    g.drawImage(back, 0, 0);
    const night = isNight(m);
    const ink = night ? '#8a8fc4' : '#0b0b0b';
    const paper = night ? '#141833' : '#ffffff';

    if (night) for (let i = 0; i < 70; i++) { if ((i + Math.floor(t / 600)) % 9) cell(scatter(i, 1) % cols, scatter(i, 2) % 24, '#f4f1e688'); }
    else {
      // Clouds drift; in the morning two birds cross.
      for (const [start, y, speed] of [[5, 5, 0.6], [60, 11, 0.35], [110, 3, 0.45]]) {
        const x = ((start + (t / 1000) * speed) % (cols + 14)) - 12;
        stamp(['...wwww.....', '.wwwwwwwww..', 'wwwwwwwwwwww'], x, y, { w: m > 1080 ? '#ffd9bd' : '#ffffff' });
      }
      if (m < 600) for (const [dx, dy] of [[0, 8], [7, 10]]) {
        const x = ((t / 180) % (cols + 20)) - 10 + dx;
        stamp(Math.floor(t / 280) % 2 ? ['#.#', '.#.'] : ['...', '###'], x, dy, { '#': '#5a4a66' });
      }
    }

    // Sun from 06:00 to 19:30, moon the rest of the time.
    const arc = night ? ((m + 1440 - 1170) % 1440) / 630 : (m - 360) / 810;
    const cx = (m / 1439) * (cols - 10) + 5;
    const cy = 24 - Math.sin(clamp(arc) * Math.PI) * 19;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      if (x * x + y * y > 10) continue;
      if (night && (x - 2) * (x - 2) + (y + 1) * (y + 1) <= 7) continue;
      cell(cx + x, cy + y, night ? '#f4f1e6' : '#ce5e32');
    }
    cell(0, GROUND, ink, cols, 4);
    for (let x = 1; x < cols; x += 5) cell(x, GROUND + 2, paper, 2, 1);

    // Hermes: the morning paper unfolds.
    const [[h], [e], [s], [b]] = PLACES();
    const open = Math.round(clamp((m - 340) / 90) * PAPER.length);
    stamp(PAPER.slice(PAPER.length - open), h, GROUND - open, { '#': ink, w: paper });

    // Inbox Agent: letters fly in and drop into the box, then the flag goes up.
    stamp(BOX.map((row) => (m >= 540 ? row : row.replaceAll('o', '.'))), e, GROUND - BOX.length, { '#': ink, w: paper, o: '#ce5e32' });
    for (let i = 0; i < 5; i++) {
      const p = clamp((m - (480 + i * 11)) / 14);
      if (p <= 0 || p >= 1) continue;
      const x = e + 2 + (1 - p) * Math.min(50, cols - e);
      const y = GROUND - BOX.length - 2 - Math.sin(p * Math.PI) * 10 - (1 - p) * 4;
      stamp(LETTER, x, y, { '#': ink, w: paper, e: '#3fae86' });
    }

    // Still: a tower, one block at a time, each falling into place.
    const floors = Math.min(9, Math.max(0, Math.ceil((m - 660) / 46)));
    for (let i = 0; i < floors; i++) {
      const p = clamp((m - (660 + i * 46)) / 20);
      const rest = GROUND - 3 - i * 3;
      const y = -3 + (rest + 3) * p * p;
      const last = i === floors - 1 && m < 1140;
      cell(s + (i % 2), y, last ? '#f4511e' : ink, 7, 3);
      if (night && !last) { cell(s + (i % 2) + 1, y + 1, '#ffd66b'); if (i % 3) cell(s + (i % 2) + 4, y + 1, '#ffd66b'); }
    }

    // BookCubby: a cubby shelf that fills through the day, and a lamp at dusk.
    const read = m < 360 ? 12 : Math.floor(clamp((m - 420) / 720) * 12);
    cell(b, GROUND - 13, ink, 10, 13);
    for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
      cell(b + 1 + col * 4.5, GROUND - 12 + row * 4, paper, 4, 3);
      for (let k = 0; k < 2; k++) if (row * 4 + col * 2 + k < read) cell(b + 1.5 + col * 4.5 + k * 2, GROUND - 12 + row * 4 + (k % 2), ['#1f6f68', '#8d642e', '#486780', '#a15543'][(row + col + k) % 4], 1, 3 - (k % 2));
    }
    const lit = m >= 1140 || m < 360;
    if (lit) for (let row = 1; row < 12; row++) for (let x = -row / 2; x <= row / 2; x++) if ((Math.round(x) + row) % 2 === 0) cell(b + 13 + x, GROUND - 12 + row, '#ffd66b55');
    stamp(LAMP, b + 10, GROUND - 13, { '#': lit ? '#ffd66b' : ink });

    // The walker goes to whichever building has the hour.
    const places = PLACES();
    const goal = m < 360 || m >= 1140 ? b - 7 : m < 480 ? h + 13 : m < 660 ? e - 5 : s - 5;
    if (walker === null || calm) walker = goal;
    const gap = goal - walker;
    walker += Math.sign(gap) * Math.min(Math.abs(gap), trip ? 4 : playing ? 1.1 : 0.55);
    const skin = { '#': night ? '#f4f1e6' : '#0b0b0b', o: '#ce5e32' };
    if (Math.abs(gap) > 0.6) stamp(WALK[Math.floor(t / 160) % 2], walker, GROUND - 7, skin);
    else if (lit) stamp(SIT, walker, GROUND - 7, skin);
    else stamp(WALK[1], walker, GROUND - 7, skin);
  };

  // Clicking a building goes to its hour.
  const hit = (event) => {
    const x = (event.clientX - sky.getBoundingClientRect().left) / CELL;
    return PLACES().find(([left, width]) => x >= left - 1 && x <= left + width + 1);
  };
  sky.addEventListener('pointermove', (ev) => { sky.style.cursor = hit(ev) ? 'pointer' : 'default'; });
  sky.addEventListener('click', (ev) => { const place = hit(ev); if (place) { setPlaying(false); travel(place[2]); } });

  /* Tiles */
  const feed = all('.feed li');
  const MAIL = [['Weekly newsletter'], ['Your parcel has shipped', 3], ['Form due on Friday', 2], ['50% off everything'], ['Can you review this today?', 1]];
  const mails = MAIL.map(([subject, rank]) => {
    const li = document.createElement('li');
    li.append(document.createElement('b'), subject);
    $('.mail').append(li);
    return { li, rank };
  });

  const stillCanvas = $('#block canvas').getContext('2d');
  let practice = null; // seconds left in the visitor's own block
  const drawStill = (m) => {
    const f = stillCanvas;
    f.clearRect(0, 0, 600, 330);
    let text;
    let done;
    if (practice !== null) { text = `00:${two(Math.ceil(practice))}`; done = 1 - practice / 25; }
    else if (m >= 660 && m < 685) { text = `${two(685 - m)}:00`; done = (m - 660) / 25; }
    else if (m >= 685) { text = '25:00'; done = 1; }
    else { text = '25:00'; done = 0; }
    write(f, text, 130, 24, 18, '#4a4646');
    const later = practice === null && m >= 685;
    const floors = later ? Math.min(12, 1 + Math.floor((m - 685) / 40)) : Math.floor(done * 36);
    for (let i = 0; i < 36; i++) {
      f.fillStyle = i < floors ? (i === floors - 1 ? '#f4511e' : '#4a4646') : '#cfcfcf';
      f.beginPath();
      f.roundRect(114 + (i % 12) * 31, 250 - Math.floor(i / 12) * 31, 28, 28, 5);
      f.fill();
    }
    if (later) { f.fillStyle = '#4a4646'; f.font = '22px Mono, monospace'; f.textAlign = 'center'; f.fillText(`${floors} blocks done today`, 300, 312); }
  };
  let minute = 0;
  $('#block').addEventListener('click', () => {
    if (practice !== null) return;
    setPlaying(false);
    practice = 25;
    const end = performance.now() + 25000;
    const step = () => {
      practice = Math.max(0, (end - performance.now()) / 1000);
      drawStill(minute);
      if (practice > 0) setTimeout(step, 250);
      else setTimeout(() => { practice = null; drawStill(minute); }, 1500);
    };
    step();
  });

  const TEXT = [
    'Call me Ishmael. Some years ago, never mind how long precisely, having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.',
    'It is a way I have of driving off the spleen and regulating the circulation. Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; I account it high time to get to sea as soon as I can.',
    'There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs. Commerce surrounds it with her surf. Right and left, the streets take you waterward.',
  ];
  const leaves = [$('.big'), $('.small')];
  const shown = [-1, -1];
  const setPage = (i, n) => {
    if (shown[i] === n) return;
    const animate = shown[i] !== -1 && !calm;
    shown[i] = n;
    const p = leaves[i].querySelector('p');
    p.textContent = TEXT[n];
    if (n === 0) {
      const mark = document.createElement('mark');
      mark.textContent = 'Call me Ishmael.';
      p.textContent = TEXT[0].slice(mark.textContent.length);
      p.prepend(mark);
    }
    if (animate) { leaves[i].classList.remove('turn'); void leaves[i].offsetWidth; leaves[i].classList.add('turn'); }
  };
  let manual = null; // page chosen by hand
  $('#turn').addEventListener('click', () => {
    setPlaying(false);
    manual = (shown[0] + 1) % TEXT.length;
    setPage(0, manual);
    setTimeout(() => setPage(1, manual), 700); // the phone catches up
  });

  const tiles = (m) => {
    feed.forEach((li, i) => li.classList.toggle('in', m >= 360 + i * 16));
    $('.stamp').textContent = m < 360 ? 'next run 06:00' : m < 480 ? 'writing' : 'ran at 06:00';

    const arrived = m < 480 ? 0 : Math.min(mails.length, 1 + Math.floor((m - 480) / 9));
    const sorted = m >= 540;
    const order = sorted ? [...mails].sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9)) : mails;
    order.forEach(({ li, rank }, i) => {
      li.style.top = `${0.8 + i * 3.2}rem`;
      li.classList.toggle('out', mails.findIndex((x) => x.li === li) >= arrived);
      li.classList.toggle('quiet', sorted && !rank);
      li.firstChild.textContent = sorted && rank ? String(rank) : '';
    });
    $('.idle').hidden = arrived > 0;
    $('.tally').textContent = sorted ? '3 need you' : '';

    drawStill(m);

    if (manual === null) {
      setPage(0, m >= 1320 || m < 360 ? (m >= 1380 || m < 360 ? 2 : 1) : 0);
      setPage(1, m >= 1345 || m < 360 ? (m >= 1405 || m < 360 ? 2 : 1) : 0);
    }
  };

  const digits = $('#digits').getContext('2d');
  let active = '';
  let seen = true;
  const render = () => {
    const m = Math.floor(minute);
    const night = m >= 1170 || m < 360;
    document.documentElement.classList.toggle('night', night);
    digits.clearRect(0, 0, 340, 90);
    write(digits, hhmm(m), 2, 0, 18, night ? '#f1ede4' : '#0b0b0b');
    $('#digits').setAttribute('aria-label', `Time of day ${hhmm(m)}`);
    range.value = String(m);
    if (seen) drawSky(minute, performance.now());
    const [who, , , line] = owner(m);
    $('#say').textContent = line;
    for (const b of all('.hours [data-go]')) b.toggleAttribute('aria-current', owner(Number(b.dataset.go))[0] === who);
    tiles(m);
    $('#mine').toggleAttribute('aria-current', Math.abs(m - mine()) < 2);
    buttons(performance.now());
    // While the clock is sweeping, leave the tiles alone until it arrives.
    if (who !== active && !trip) {
      const swap = () => { for (const el of all('main article')) el.classList.toggle('on', el.id === who); };
      // Tiles glide to their new places where the browser can do it.
      if (active && !calm && wide.matches && document.startViewTransition) document.startViewTransition(swap);
      else swap();
      active = who;
    }
  };
  for (const el of all('main article')) el.style.viewTransitionName = `tile-${el.id}`;

  let playing = false;
  let trip = null; // a sweep towards a chosen time
  let looping = false;
  let last = 0;
  let drawn = -1;
  const play = $('#play');
  // Scenery runs at about 20 frames a second, and not at all when out of sight.
  const running = () => seen && !document.hidden && (playing || trip || !calm);
  function wake() {
    if (looping || !running()) return;
    looping = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!running()) { looping = false; return; }
    if (now - last >= 48) {
      // A whole day takes about 50 seconds.
      if (trip) {
        const p = clamp((now - trip.start) / 1100);
        minute = (trip.from + trip.by * p * p * (3 - 2 * p) + 1440) % 1440;
        if (p === 1) { minute = trip.to; trip = null; drawn = -1; }
      } else if (playing) minute = (minute + Math.min(now - last, 100) * 0.028) % 1440;
      last = now;
      buttons(now);
      if (Math.floor(minute) !== drawn) { drawn = Math.floor(minute); render(); }
      else drawSky(minute, now);
    }
    requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    if (on === playing) return;
    playing = on;
    play.lastElementChild.textContent = on ? 'pause the day' : 'play the day';
    play.setAttribute('aria-pressed', String(on));
    if (on) { manual = null; trip = null; wake(); }
    else buttons(performance.now());
  }
  document.addEventListener('visibilitychange', wake);
  // Sweep the clock to a time, the short way round, so every jump looks the same.
  function travel(to) {
    if (calm || !seen) { go(to); return; }
    const by = ((to - minute + 2160) % 1440) - 720;
    trip = { from: minute, to, by, start: performance.now() };
    manual = null;
    wake();
  }
  // The two buttons that are not places get pictures of their own.
  const clockFace = $('#mine canvas').getContext('2d');
  const dayStrip = play.querySelector('canvas').getContext('2d');
  function buttons(t) {
    const night = isNight(Math.floor(minute));
    const lit = $('#mine').hasAttribute('aria-current');
    const ink = getComputedStyle($('#mine')).color;
    clockFace.clearRect(0, 0, 24, 24);
    clockFace.fillStyle = ink;
    for (let i = 0; i < 12; i++) clockFace.fillRect(10.5 + Math.sin((i / 12) * 6.283) * 9, 10.5 - Math.cos((i / 12) * 6.283) * 9, 3, 3);
    const hand = (turns, length, colour) => { clockFace.fillStyle = colour; for (let r = 0; r <= length; r += 2) clockFace.fillRect(11 + Math.sin(turns * 6.283) * r, 11 - Math.cos(turns * 6.283) * r, 2, 2); };
    hand((minute % 60) / 60, 7, ink);
    hand((minute % 720) / 720, 4, lit ? ink : '#ce5e32');
    dayStrip.clearRect(0, 0, 48, 24);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
      const m = (x / 16) * 1440;
      if ((x + y) % 2 === 0 || y < 3) { dayStrip.fillStyle = tone(m, 1); dayStrip.fillRect(x * 3, y * 3, 2, 2); }
    }
    const x = (minute / 1439) * 42;
    const y = 15 - Math.sin(clamp(night ? ((minute + 270) % 1440) / 630 : (minute - 360) / 810) * Math.PI) * 11;
    dayStrip.fillStyle = night ? '#f4f1e6' : '#ce5e32';
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dayStrip.fillRect(Math.round(x) + i * 3, Math.round(y) + j * 3, 2, 2);
    dayStrip.fillStyle = ink;
    dayStrip.fillRect(0, 22, 48, 2);
    if (playing) { dayStrip.fillStyle = '#ce5e32'; for (let i = 0; i < 4; i++) dayStrip.fillRect((Math.floor(t / 90) + i * 12) % 48, 22, 4, 2); }
  }
  // A mark on the line at the visitor's own time.
  function markHere() {
    // Held just inside the ends, so the label never pushes the page sideways.
    $('#here').style.left = `clamp(1.1rem, calc(${(mine() / 1439).toFixed(4)} * (100% - 1.1rem) + 0.55rem), calc(100% - 1.1rem))`;
  }
  const go = (m) => { manual = null; minute = m; render(); };
  const mine = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  play.addEventListener('click', () => setPlaying(!playing));
  $('#mine').addEventListener('click', () => { setPlaying(false); markHere(); travel(mine()); });
  range.addEventListener('input', () => { setPlaying(false); trip = null; go(Number(range.value)); });
  for (const b of all('.hours [data-go]')) b.addEventListener('click', () => { setPlaying(false); travel(Number(b.dataset.go)); });
  addEventListener('resize', () => { resize(); render(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(sky);
  resize();

  // Start at the visitor's own time, from their browser's clock.
  go(mine());
  markHere();
  buttons(performance.now());
  wake();
  document.fonts.ready.then(() => drawStill(Math.floor(minute)));
})();
