(() => {
  const BASE = new URL(".", document.currentScript.src).href;
  const TARGET = 0.08;                          // quiet lobby background level
  const FADE_IN_MS = 1600;
  const FADE_OUT_MS = 2000;
  const audio = new Audio(BASE + "resources/bg_music.m4a");
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0;

  const gateMode = document.body.classList.contains("locked");
  const MIDNIGHT = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
  const COUNTDOWN_AT = MIDNIGHT - 5140;          // crowd countdown starts here
  const STOP_AT = COUNTDOWN_AT - 10000;          // fade ends 10s before crowd countdown
  const events = ["pointerdown", "keydown", "touchstart", "click"];

  let started = false, suspended = false, finished = false, muted = false, fadeTimer = null, gateTimer = null;
  const muteSubscribers = new Set();

  function syncMuteButton(){
    const btn = document.getElementById("muteBtn");
    if (!btn) return;
    btn.classList.toggle("muted", muted);
    btn.setAttribute("aria-pressed", String(muted));
    btn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
  }

  function setMuted(value){
    muted = !!value;
    try { audio.muted = muted; } catch (e) {}
    muteSubscribers.forEach(fn => { try { fn(muted); } catch (e) {} });
    syncMuteButton();
  }

  window.fireworksMute = {
    isMuted: () => muted,
    set: setMuted,
    toggle: () => setMuted(!muted),
    onChange(fn){ muteSubscribers.add(fn); }
  };

  document.addEventListener("click", e => {
    const btn = e.target.closest && e.target.closest("#muteBtn");
    if (!btn) return;
    e.preventDefault();
    setMuted(!muted);
  });
  syncMuteButton();

  function clearFade(){
    if (fadeTimer){ clearInterval(fadeTimer); fadeTimer = null; }
  }

  function fadeTo(target, ms, done){
    clearFade();
    const from = audio.volume;
    const t0 = performance.now();
    const dur = Math.max(50, ms);
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      try { audio.volume = Math.max(0, Math.min(1, from + (target - from) * k)); } catch (e) {}
      if (k >= 1){
        clearFade();
        if (done) done();
      }
    }, 30);
  }

  function onGesture(){ attemptPlay(); }
  function addGestures(){ events.forEach(ev => addEventListener(ev, onGesture, { passive: true })); }
  function removeGestures(){ events.forEach(ev => removeEventListener(ev, onGesture, { passive: true })); }

  function attemptPlay(){
    if (started || finished || suspended) return;
    if (gateMode && Date.now() >= STOP_AT){ finished = true; removeGestures(); return; }
    started = true;
    audio.volume = 0;
    const p = audio.play();
    if (p && p.then) p.then(() => {
      if (finished || suspended || (gateMode && Date.now() >= STOP_AT)){
        try { audio.pause(); } catch (e) {}
        if (finished || (gateMode && Date.now() >= STOP_AT)){
          started = false;
        }
        return;
      }
      removeGestures();
      fadeTo(TARGET, FADE_IN_MS);
    }).catch(() => {
      started = false;
      try { audio.pause(); } catch (e) {}
    });
    else {
      removeGestures();
      fadeTo(TARGET, FADE_IN_MS);
    }
  }

  function gateCheck(){
    if (finished){
      if (gateTimer){ clearInterval(gateTimer); gateTimer = null; }
      return;
    }
    const left = STOP_AT - Date.now();
    if (left <= 0){
      finished = true;
      clearFade();
      removeGestures();
      try { audio.pause(); } catch (e) {}
      audio.volume = 0;
      clearInterval(gateTimer); gateTimer = null;
      return;
    }
    if (started && left <= FADE_OUT_MS){
      finished = true;
      removeGestures();
      clearInterval(gateTimer); gateTimer = null;
      fadeTo(0, left, () => { try { audio.pause(); } catch (e) {} });
    }
  }

  if (gateMode){
    addGestures();
    attemptPlay();
    gateCheck();
    if (!finished) gateTimer = setInterval(gateCheck, 100);
    addEventListener("pagehide", () => {
      clearFade();
      try { audio.pause(); } catch (e) {}
    });
    return;
  }

  // Lobby and picker are one client-side app so the background audio never reloads.
  window.lobbyMusic = {
    pause(){
      suspended = true;
      if (started) try { audio.pause(); } catch (e) {}
    },
    resume(){
      if (!suspended) return;
      suspended = false;
      if (finished) return;
      if (!started){ attemptPlay(); return; }
      if (audio.volume < TARGET && !fadeTimer) fadeTo(TARGET, FADE_IN_MS);
      const p = audio.play();
      if (p && p.catch) p.catch(() => {});
    }
  };

  const rootUrl = new URL(BASE);
  const rootPath = rootUrl.pathname.endsWith("/") ? rootUrl.pathname : rootUrl.pathname + "/";
  const pickPath = rootPath + "pick.html";
  const isLobbyUrl = url => url.origin === rootUrl.origin && (url.pathname === rootPath || url.pathname === rootPath + "index.html");
  const isPickUrl = url => url.origin === rootUrl.origin && url.pathname === pickPath;
  let navId = 0;

  function applyPage(doc, url){
    document.title = doc.title;
    document.body.className = doc.body.className;
    const nodes = [];
    for (const child of Array.from(doc.body.children)){
      if (child.tagName === "SCRIPT") continue;
      nodes.push(document.importNode(child, true));
    }
    document.body.replaceChildren(...nodes);
    syncMuteButton();
    if (isPickUrl(url)){
      if (window.initPicker) window.initPicker();
      else location.reload();
    }
    window.scrollTo(0, 0);
  }

  async function render(url, push){
    const id = ++navId;
    try {
      const res = await fetch(url.href);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const html = await res.text();
      if (id !== navId) return;
      const doc = new DOMParser().parseFromString(html, "text/html");
      if (window.cleanupPicker) window.cleanupPicker();
      if (push) history.pushState({}, "", url.href);
      applyPage(doc, url);
    } catch (e) {
      if (id === navId) location.href = url.href;
    }
  }

  document.addEventListener("click", e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self")) return;
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    const url = new URL(a.href, location.href);
    if (!isLobbyUrl(url) && !isPickUrl(url)) return;
    e.preventDefault();
    if (url.href === location.href) return;
    render(url, true);
  });

  addEventListener("popstate", () => {
    render(new URL(location.href), false);
  });

  addGestures();
  attemptPlay();
})();
