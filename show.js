// Share it without coding: yoursite/?hue=340
const SHOW_CONFIG = window.SHOW_CONFIG || {};
const ASSET_BASE = new URL(".", document.currentScript.src).href;
const url = new URLSearchParams(location.search);
const CONFIG = {
  hue: +(url.get("hue") || SHOW_CONFIG.hue || 340), // main firework colour, 0–360 (340 rose, 45 gold, 200 ice)
  rise: 0.78,                                    // seconds a rocket climbs
  gravity: 150,                                  // spark gravity, px/s² (scaled to screen)
  drag: 2.8,                                     // air drag on sparks
  trail: 8.5                                     // trail fade speed (lower = longer trails)
};
const CAPTIONS = SHOW_CONFIG.captions || [
  "Happy New Year My Love",
  "Thank you for being a part of 2026",
  "I hope our love lasts onwards",
  "I love you so much!"
];
const FINALE = SHOW_CONFIG.finale || "heart";
const CAPTION_FADE = 600, CAPTION_HOLD = 2800;
const CAPTION_TIME = (CAPTION_HOLD + CAPTION_FADE * 2) / 1000;
const CAPTION_FADE_OUT_AT = (CAPTION_HOLD + CAPTION_FADE) / 1000;
const CAPTIONS_TOTAL = CAPTION_TIME * CAPTIONS.length;
const FIREWORK_AT = 5.14;                      // "Happy New Year!" starts in countdown audio
const COUNTDOWN_LEN = 9;                       // countdown audio length, seconds
const MIDNIGHT = new Date(2027, 0, 1, 0, 0, 0, 0).getTime(); // 12:00 AM January 1, 2027 in visitor's local time
const UNLOCK_AT = MIDNIGHT - FIREWORK_AT * 1000; // start countdown so "Happy New Year!" lands on midnight
const CAPTIONS_AT = COUNTDOWN_LEN - FIREWORK_AT; // seconds after midnight when the cheer ends
const COUNTDOWN_MARKS = [[.316, "5"], [1.328, "4"], [2.324, "3"], [3.324, "2"], [4.211, "1"]];

const $ = id => document.getElementById(id);
const cv = $("c"), g = cv.getContext("2d"), msgEl = $("msg"), countdownEl = $("countdown"), gateEl = $("gate"), gateCountEl = $("gateCount");
const fire = document.createElement("canvas"), f = fire.getContext("2d");
let W, H, D, S, base, sky = [], city, rockets = [], sparks = [], smoke = [], flashes = [];
let launches = 0, lastT = 0, t0 = 0, nextBurst = 0, nextMini = 0, captionIdx = -1, finaleStarted = false, heartFired = false;
let showStart = 0, captionsAt = null, unlocked = false, lateUnlock = false, countdownStarted = false, audioInit = false;
const R = Math.random;
const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const hueAt = k => ((CONFIG.hue + k) % 360 + 360) % 360;
const mutedNow = () => !!(window.fireworksMute && window.fireworksMute.isMuted());

// ---- glow sprites, one per hue (white-hot core, coloured halo) ----
const sprites = {};
function sprite(h, sat = 100){
  const key = (Math.round(h / 6) * 6) + "_" + sat;
  if (sprites[key]) return sprites[key];
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const s = c.getContext("2d"), r = s.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(.16, `hsla(${h},${sat}%,78%,.95)`);
  r.addColorStop(.42, `hsla(${h},${sat}%,56%,.28)`);
  r.addColorStop(1, `hsla(${h},${sat}%,50%,0)`);
  s.fillStyle = r; s.fillRect(0, 0, 32, 32);
  return sprites[key] = c;
}
const haze = (() => { const c = document.createElement("canvas"); c.width = c.height = 64;
  const s = c.getContext("2d"), r = s.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,.5)"); r.addColorStop(.5, "rgba(255,255,255,.18)"); r.addColorStop(1, "rgba(255,255,255,0)");
  s.fillStyle = r; s.fillRect(0, 0, 64, 64); return c; })();

// ---- the city: a fixed skyline (own seed, so it is the same every visit) ----
function skyline(){
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = document.createElement("canvas"); c.width = W * D; c.height = H * D;
  const k = c.getContext("2d"); k.scale(D, D);
  const layer = (col, hMin, hMax, wMin, wMax, lit) => {
    let x = -10;
    while (x < W + 10){
      const w = wMin + rnd() * (wMax - wMin), h = (hMin + rnd() ** 1.6 * (hMax - hMin)) * H, top = base - h;
      k.fillStyle = col; k.fillRect(x, top, w, h + 2);
      if (rnd() < .3) k.fillRect(x + w * .2, top - h * .08, w * .6, h * .08 + 1);            // stepped roof
      if (rnd() < .22) k.fillRect(x + w * .5 - .6, top - h * .28, 1.2, h * .28);            // antenna
      if (lit) for (let y = top + 5; y < base - 4; y += 6) for (let wx = x + 3; wx < x + w - 4; wx += 5)
        if (rnd() < .16){ k.fillStyle = `rgba(255,${190 + rnd()*40 | 0},${110 + rnd()*60 | 0},${.35 + rnd()*.5})`; k.fillRect(wx, y, 2, 2.6); k.fillStyle = col; }
      x += w + (rnd() < .3 ? rnd() * 6 : 0);
    }
  };
  layer("#0E1128", .07, .24, 16, 38, false);   // far, hazy
  layer("#090b17", .04, .17, 18, 54, true);    // near, with lit windows
  return c;
}

function resize(){
  D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; S = Math.min(1.4, Math.max(.6, H / 700));
  base = H * .865;
  cv.width = fire.width = W * D; cv.height = fire.height = H * D;
  sky = Array.from({length: REDUCED_MOTION ? 60 : 150}, () => ({ x: R() * W, y: R() * base * .9, r: R() ** 3 * 1.6 + .4, tw: R() * 6, sp: .5 + R() * 1.5 }));
  city = skyline();
}

// ---- sound ----
const SOUNDS = {
  launchShort: ASSET_BASE + "resources/sounds/far_launch_whistle_short.mp3",
  launchSoft: ASSET_BASE + "resources/sounds/far_launch_whistle_soft.mp3",
  burstBalloon: ASSET_BASE + "resources/sounds/far_burst_balloon.mp3",
  burstPopcorn: ASSET_BASE + "resources/sounds/far_burst_popcorn.mp3",
  burstSnap: ASSET_BASE + "resources/sounds/far_burst_snap.mp3"
};
const soundPools = {}, soundCursor = {};
const library = (window.SONG_LIBRARY && SONG_LIBRARY[SHOW_CONFIG.type]) || [];
const songNo = parseInt(url.get("song") || "1", 10) || 1;
const selectedSong = library[Math.max(0, Math.min(library.length - 1, songNo - 1))];
const musicSrc = selectedSong
  ? new URL("resources/" + (SHOW_CONFIG.type || "couples") + "/" + selectedSong.file, ASSET_BASE).href
  : ASSET_BASE + "resources/couples/YTSave.to_YouTube_Media_irksXZUwAb4_Blinding-Sights-Left-Me-Cold-in-the-Night_008_256k.m4a";
const musicStart = selectedSong ? (selectedSong.start || 0) : 0;
const music = new Audio(musicSrc);
music.loop = true;
music.preload = "auto";
music.volume = .3;
music.addEventListener("loadedmetadata", () => {
  if (!music.paused && musicStart && Math.abs(music.currentTime - musicStart) > 1) try { music.currentTime = musicStart; } catch (e) {}
});
const countdown = new Audio(ASSET_BASE + "resources/sounds/new_year_countdown_9s.mp3");
countdown.preload = "auto";
countdown.volume = .85;
let countdownAutoplayMuted = false;

function syncCountdownMute(){
  countdown.muted = mutedNow() || countdownAutoplayMuted;
}

function applyMute(){
  const m = mutedNow();
  music.muted = m;
  syncCountdownMute();
  for (const pool of Object.values(soundPools)) for (const a of pool) a.muted = m;
}
if (window.fireworksMute) window.fireworksMute.onChange(applyMute);

function startMusic(){
  if (music.paused && musicStart) {
    try { music.currentTime = musicStart; } catch (e) {}
  }
  const p = music.play();
  if (p && p.catch) p.catch(() => {});
}

function startCountdown(){
  if (lateUnlock || countdownStarted) return;
  countdownStarted = true;
  const off = Math.max(0, (Date.now() - UNLOCK_AT) / 1000);
  try { countdown.currentTime = Math.min(off, COUNTDOWN_LEN - .05); } catch (e) {}
  const p = countdown.play();
  if (p && p.then) p.then(() => {
    countdownAutoplayMuted = false;
    syncCountdownMute();
  }).catch(() => {
    countdownAutoplayMuted = true;
    syncCountdownMute();
    const q = countdown.play();
    if (q && q.catch) q.catch(() => {});
  });
}

function initAudio(){
  if (audioInit) return;
  audioInit = true;
  for (const file of Object.values(SOUNDS)){
    soundPools[file] = Array.from({length: 4}, () => {
      const a = new Audio(file);
      a.preload = "auto";
      a.muted = mutedNow();
      return a;
    });
  }
  const events = ["pointerdown", "keydown", "touchstart", "click"];
  const unlock = () => {
    for (const file of Object.values(SOUNDS)) for (const a of soundPools[file]){
      if (!a.paused) continue;
      a.muted = true;
      const p = a.play();
      if (p && p.then) p.then(() => { a.pause(); a.currentTime = 0; a.muted = mutedNow(); }).catch(() => { a.muted = mutedNow(); });
      else { a.pause(); a.currentTime = 0; a.muted = mutedNow(); }
    }
    if (countdownStarted){
      events.forEach(ev => removeEventListener(ev, unlock));
      countdownAutoplayMuted = false;
      syncCountdownMute();
      const p = countdown.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      countdown.muted = true;
      const p = countdown.play();
      if (p && p.then) p.then(() => { countdown.pause(); countdown.currentTime = 0; syncCountdownMute(); }).catch(() => { syncCountdownMute(); });
      else { countdown.pause(); countdown.currentTime = 0; syncCountdownMute(); }
    }
    if (showStart && music.paused) startMusic();
  };
  events.forEach(ev => addEventListener(ev, unlock, { passive: true }));
}

function playSound(file, vol){
  const pool = soundPools[file];
  if (!pool) return;
  const i = soundCursor[file] = ((soundCursor[file] ?? -1) + 1) % pool.length;
  const a = pool[i];
  try {
    a.pause(); a.currentTime = 0;
    a.volume = Math.max(0, Math.min(1, vol));
    a.playbackRate = .94 + R() * .12;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}

// ---- launching ----
function launch(x, y, kind, mini = false){
  const sx = Math.max(16, Math.min(W - 16, x + (R() - .5) * 40)), h = base - y, T = CONFIG.rise * (.85 + R() * .3);
  const gr = 2 * h / (T * T);                                   // climbs and slows to a stop right at the target point
  rockets.push({ x: sx, y: base, vx: (x - sx) / T, vy: -gr * T, gr, kind, age: 0, mini });
  playSound(mini ? SOUNDS.launchShort : (R() < .75 ? SOUNDS.launchSoft : SOUNDS.launchShort), mini ? .07 : .14);
}

const TYPES = ["peony", "ring", "willow", "crackle", "peony", "chrys"];
const MINI_TYPES = ["peony", "ring"];
const MINI_TIERS = [
  { max: .5, size: .42, sounds: [["burstBalloon", 1]] },                                   // small
  { max: .8, size: .6, sounds: [["burstSnap", 1]] },                                       // medium
  { max: .92, size: .8, sounds: [["burstPopcorn", 1]] },                                   // large
  { max: .97, size: .98, sounds: [["burstPopcorn", 1], ["burstSnap", .5]] },               // XL
  { max: 1, size: 1.15, sounds: [["burstPopcorn", 1], ["burstSnap", .6], ["burstBalloon", .5]] } // XL+
];
const BURST_SOUNDS = {
  peony: [["burstPopcorn", 1], ["burstBalloon", .4]],
  ring: [["burstSnap", 1], ["burstBalloon", .5]],
  willow: [["burstPopcorn", 1], ["burstSnap", .4]],
  crackle: [["burstSnap", 1], ["burstPopcorn", .6]],
  chrys: [["burstPopcorn", 1], ["burstSnap", .5], ["burstBalloon", .4]],
  heart: [["burstPopcorn", 1], ["burstSnap", .7], ["burstBalloon", .8]],
  bloom: [["burstPopcorn", 1], ["burstBalloon", .7], ["burstSnap", .4]]
};
function burst(r){
  const x = r.x, y = r.y, kind = r.kind, mini = r.mini;
  const mr = R();
  const tier = mini ? MINI_TIERS.find(t => mr < t.max) : null;
  const miniSize = tier ? tier.size : 0;
  const sz = S * (mini ? miniSize : (.85 + R() * .3)), h0 = kind === "willow" ? 38 : hueAt((R() - .5) * 80 + (R() < .3 ? 160 : 0));
  if (mini){
    const vol = .09 + (miniSize - .42) * .13;
    for (const [name, mul] of tier.sounds) playSound(SOUNDS[name], vol * mul);
  } else {
    for (const [name, mul] of (BURST_SOUNDS[kind] || BURST_SOUNDS.peony)) playSound(SOUNDS[name], .24 * mul);
  }
  if (!mini){
    if (!REDUCED_MOTION) flashes.push({ x, y, h: h0, age: 0 });
    for (let i = 0; i < 7; i++) smoke.push({ x: x + (R() - .5) * 120 * sz, y: y + (R() - .5) * 90 * sz, r: (40 + R() * 50) * sz, h: h0, age: 0, life: 6 + R() * 3, vx: 6 + R() * 6, vy: -2 - R() * 3 });
  }
  const add = (n, speed, o) => {
    if (REDUCED_MOTION) n = Math.max(16, Math.round(n * .35));
    for (let i = 0; i < n; i++){
    let a = R() * Math.PI * 2, sp = speed * sz;
    if (o.ring){ a = i / n * Math.PI * 2; sp *= .97 + R() * .06; }
    else { const u = R() * 2 - 1; sp *= Math.sqrt(1 - u * u) * .35 + .65 + R() * .05; }   // a 3D shell seen from the side
    const tilt = o.ring ? .55 : 1;
    sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * tilt, age: 0, life: o.life * (.75 + R() * .5),
      h: o.h ?? h0, sat: o.sat ?? 100, drag: o.drag ?? CONFIG.drag, g: (o.g ?? 1) * CONFIG.gravity * S, size: o.size ?? 7, tail: o.tail ?? 0, crackle: o.crackle });
  } };
  if (kind === "bloom"){
    add(190, 560, { life: 2.5, drag: 2.4, g: .75, size: 8, tail: .35 });
    add(110, 370, { life: 2.2, h: hueAt(18), sat: 95, drag: 2.5, g: .8, size: 7, tail: .2 });
    add(70, 210, { life: 1.8, h: hueAt(-12), sat: 90, drag: 2.6, g: .85, size: 6, tail: .15 });
    return;
  }
  if (kind === "heart"){
    const k = Math.min(W, H) * .02, drag = 2.6;
    const ring = (n, mul, off) => {
      for (let i = 0; i < n; i++){
        const a = i / n * Math.PI * 2, j = .96 + R() * .08;
        const hx = 16 * Math.sin(a) ** 3;
        const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        sparks.push({ x, y, px: x, py: y, vx: hx * k * mul * drag * j, vy: hy * k * mul * drag * j, age: 0, life: 2.7 * (.85 + R() * .3),
          h: 342 + off + (R() - .5) * 16, sat: 100, drag, g: CONFIG.gravity * S * .12, size: 9, tail: .18 });
      }
    };
    ring(170, 1, 0);
    ring(80, .55, 8);
    add(60, 170, { life: 1.2, h: 345, sat: 100, size: 5, drag: 2.4, g: .1 });
    return;
  }
  if (mini){
    const k = miniSize / .58;
    if (kind === "ring"){ add(Math.round(40 * k), 280, { life: 1.25, ring: true, size: 5, g: .6 }); add(Math.round(10 * k), 100, { life: 1.0, h: 45, sat: 70, size: 4, g: .6 }); }
    else { add(Math.round(45 * k), 300, { life: 1.3, size: 5, g: .6 }); add(Math.round(12 * k), 170, { life: 1.1, h: hueAt(180), size: 4, g: .6 }); }
    return;
  }
  if (kind === "peony"){ add(150, 420, { life: 1.9 }); add(40, 230, { life: 1.4, h: hueAt(180) }); }
  if (kind === "ring"){ add(90, 400, { life: 1.8, ring: true }); add(30, 120, { life: 1.2, h: 45, sat: 70 }); }
  if (kind === "willow") add(130, 330, { life: 3.2, h: 36, sat: 85, drag: 2.1, g: 1.5, size: 6, tail: .9 });
  if (kind === "crackle") add(120, 380, { life: 1.5, h: 48, sat: 60, crackle: true, tail: .4 });
  if (kind === "chrys"){ add(140, 450, { life: 2.1, tail: .5 }); add(50, 260, { life: 1.6, h: 48, sat: 70 }); }
}

// ---- the show: intro salvo, captions, then rapid finale ----
function rapidSalvo(t, slower){
  if (t >= nextBurst){
    nextBurst = t + (REDUCED_MOTION ? (slower ? 1.2 : .8) : (slower ? .45 + R() * .25 : .16 + R() * .08));
    launch(W * (.15 + R() * .7), H * (.12 + R() * .4), TYPES[launches++ % TYPES.length]);
  }
}

function updateShow(st){
  if (captionsAt === null){
    rapidSalvo(st);
    if (st >= CAPTIONS_AT){
      captionsAt = st;
      nextMini = st + (REDUCED_MOTION ? 1.2 : .7);
    }
    return;
  }
  const ct = st - captionsAt;
  if (ct < CAPTIONS_TOTAL){
    const i = Math.min(CAPTIONS.length - 1, Math.floor(ct / CAPTION_TIME));
    const slot = ct - i * CAPTION_TIME;
    if (i !== captionIdx){
      captionIdx = i;
      msgEl.textContent = CAPTIONS[i];
      msgEl.classList.add("show");
    }
    const lastCaption = i === CAPTIONS.length - 1;
    if (lastCaption && slot >= 3 && !heartFired){                 // one huge finale as the last words fade
      heartFired = true;
      launch(W / 2, H * .42, FINALE);
    }
    if (slot >= CAPTION_FADE_OUT_AT) msgEl.classList.remove("show");
    if (st >= nextMini && !(lastCaption && slot >= 2.8)){         // 3–4 gentle bursts per second during captions
      nextMini = st + (REDUCED_MOTION ? .8 : .25 + R() * .08);
      launch(W * (.18 + R() * .64), H * (.1 + R() * .22), MINI_TYPES[launches++ % MINI_TYPES.length], true);
    }
    return;
  }
  if (!finaleStarted){
    finaleStarted = true;
    msgEl.classList.remove("show");
  }
  rapidSalvo(st, true);
}

function updateCountdown(ct){
  let mark = "";
  if (!showStart && ct < FIREWORK_AT)
    for (const [at, txt] of COUNTDOWN_MARKS) if (ct >= at) mark = txt;
  if (mark){
    if (countdownEl.textContent !== mark) countdownEl.textContent = mark;
    countdownEl.classList.add("show");
  } else {
    countdownEl.classList.remove("show");
  }
}

function gateTick(now = Date.now()){
  if (unlocked) return;
  if (now >= UNLOCK_AT){
    unlocked = true;
    lateUnlock = now >= MIDNIGHT;
    document.body.classList.remove("locked");
    gateEl.classList.add("hide");
    initAudio();
    startCountdown();
    return;
  }
  const total = Math.ceil((MIDNIGHT - now) / 1000); // count down to midnight, not to countdown start
  const d = Math.floor(total / 86400), h = Math.floor(total / 3600) % 24, m = Math.floor(total / 60) % 60, s = total % 60;
  const pad = n => String(n).padStart(2, "0");
  gateCountEl.textContent = (d ? d + "d " : "") + pad(h) + ":" + pad(m) + ":" + pad(s);
}

function frame(ms){
  if (!t0) t0 = ms;
  const dt = Math.min(.05, (ms - (lastT || ms)) / 1000); lastT = ms;
  const t = (ms - t0) / 1000;
  const now = Date.now();
  gateTick(now);
  if (unlocked){
    updateCountdown(Math.max(0, (now - UNLOCK_AT) / 1000));
    if (!showStart){
      if (now >= MIDNIGHT){
        showStart = lateUnlock ? ms : ms - (now - MIDNIGHT);
        startMusic();
      }
    } else {
      updateShow((ms - showStart) / 1000);
    }
  }

  // fire layer: fade old light (= trails), then draw new light additively
  f.setTransform(D, 0, 0, D, 0, 0);
  f.globalCompositeOperation = "destination-out";
  f.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * CONFIG.trail)})`; f.fillRect(0, 0, W, H);
  f.globalCompositeOperation = "lighter";

  rockets = rockets.filter(r => {
    r.age += dt; const ox = r.x, oy = r.y;
    r.vy += r.gr * dt; r.x += r.vx * dt + Math.sin(r.age * 40) * .25; r.y += r.vy * dt;
    const s = (r.mini ? 4 : 7) * S;
    for (let k = 0; k < 3; k++){ const m = k / 3; f.globalAlpha = .9; f.drawImage(sprite(35, 90), ox + (r.x - ox) * m - s / 2, oy + (r.y - oy) * m - s / 2, s, s); }
    if (!r.mini && R() < .8) sparks.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: (R() - .5) * 40, vy: 30 + R() * 50, age: 0, life: .35 + R() * .3, h: 30, sat: 90, drag: 3, g: CONFIG.gravity * S, size: 4, tail: 0 });
    if (r.vy >= -12){ burst(r); return false; }
    return true;
  });

  const nextSparks = [];
  for (const p of sparks){
    p.age += dt; p.px = p.x; p.py = p.y;
    const d = Math.exp(-p.drag * dt);
    p.vx *= d; p.vy = p.vy * d + p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.age >= p.life){
      if (p.crackle && !REDUCED_MOTION) for (let k = 0; k < 2; k++) nextSparks.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: (R() - .5) * 90, vy: (R() - .5) * 90, age: 0, life: .12 + R() * .12, h: 50, sat: 0, drag: 4, g: 0, size: 9, tail: 0 });
      continue;
    }
    nextSparks.push(p);
    // colour: white-hot at first, then its own colour, then a dim red ember that flickers out
    const k = p.age / p.life;
    let a = k < .7 ? 1 : 1 - (k - .7) / .3;
    if (!REDUCED_MOTION && k > .55 && R() < (k - .5) * .9) a *= .15; // flicker
    const hue = p.h - k * 18 * (p.sat ? 1 : 0);
    const spr = sprite(hue < 0 ? hue + 360 : hue, p.sat), s = p.size * S * (1 - k * .45);
    const dist = Math.hypot(p.x - p.px, p.y - p.py), n = Math.min(4, 1 + dist / (s * .45) | 0);
    f.globalAlpha = a;
    for (let j = 0; j < n; j++){ const m = (j + 1) / n; f.drawImage(spr, p.px + (p.x - p.px) * m - s / 2, p.py + (p.y - p.py) * m - s / 2, s, s); }
    if (p.tail && R() < p.tail * .5) nextSparks.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 10, age: 0, life: .5 + R() * .5, h: 34, sat: 80, drag: 3, g: 30, size: 3.5, tail: 0 });
  }
  sparks = nextSparks;
  f.globalAlpha = 1;

  // sky
  g.setTransform(D, 0, 0, D, 0, 0);
  g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  const bg = g.createLinearGradient(0, 0, 0, base);
  bg.addColorStop(0, "#03040B"); bg.addColorStop(.55, "#0A0D24"); bg.addColorStop(.88, "#1C1530"); bg.addColorStop(1, "#3A2234");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (const s of sky){ g.globalAlpha = REDUCED_MOTION ? .4 : .25 + .3 * Math.sin(t * s.sp + s.tw); g.fillStyle = "#DDE4FF"; g.fillRect(s.x, s.y, s.r, s.r); }

  g.globalCompositeOperation = "lighter";
  flashes = flashes.filter(fl => {                                // each burst lights up the sky for a moment
    fl.age += dt; const a = Math.exp(-fl.age * 4.5) * .42;
    if (a < .01) return false;
    const r = g.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, W * .9);
    r.addColorStop(0, `hsla(${fl.h},90%,60%,${a * .5})`); r.addColorStop(.4, `hsla(${fl.h},80%,45%,${a * .14})`); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, W, H); return true;
  });
  smoke = smoke.filter(s => {                                     // smoke haze drifts and is lit by new bursts
    s.age += dt; if (s.age > s.life) return false;
    s.x += s.vx * dt; s.y += s.vy * dt; s.r += 7 * dt;
    let lit = 0; for (const fl of flashes) lit += Math.exp(-fl.age * 3) * Math.max(0, 1 - Math.hypot(fl.x - s.x, fl.y - s.y) / (W * .6));
    const a = Math.sin(Math.PI * s.age / s.life) * (.05 + lit * .2);
    g.globalAlpha = Math.min(.3, a); g.drawImage(sprite(s.h, 25), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    g.globalAlpha = Math.min(.2, a * .8); g.drawImage(haze, s.x - s.r * 1.3, s.y - s.r * 1.3, s.r * 2.6, s.r * 2.6);
    return true;
  });
  g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(fire, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.drawImage(city, 0, 0);

  // river: the sky reflected in slow ripples
  const wy = base * D, wh = (H - base) * D;
  for (let y = 0; y < wh; y += 2 * D){
    const src = wy - 2 - y * 1.25, off = REDUCED_MOTION ? 0 : Math.sin(y * .09 + t * 2.2) * (1.5 + y * .03) * D;
    g.drawImage(cv, 0, src, cv.width, 2 * D, off, wy + y, cv.width, 2 * D);
  }
  g.setTransform(D, 0, 0, D, 0, 0);
  const wg = g.createLinearGradient(0, base, 0, H);
  wg.addColorStop(0, "rgba(4,5,14,.45)"); wg.addColorStop(1, "rgba(4,5,14,.92)");
  g.fillStyle = wg; g.fillRect(0, base, W, H - base);
  g.fillStyle = "rgba(255,200,150,.10)"; g.fillRect(0, base, W, 1);

  requestAnimationFrame(frame);
}

initAudio();
gateTick();
addEventListener("resize", resize);
addEventListener("load", () => document.fonts.load('italic 500 32px "Cormorant Garamond"').finally(() => {
  resize();
  requestAnimationFrame(frame);
}));
