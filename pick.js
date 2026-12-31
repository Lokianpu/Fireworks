(() => {
  let cleanup = null;

  function cleanupPicker(){
    if (cleanup){ cleanup(); cleanup = null; }
  }

  function initPicker(){
    cleanupPicker();
    const listEl = document.getElementById("songList");
    if (!listEl) return;

    const params = new URLSearchParams(location.search);
    const type = params.get("type") === "relatives" ? "relatives" : "couples";
    const labels = { couples: "Your couple", relatives: "Your family & loved ones" };
    const songs = (window.SONG_LIBRARY && SONG_LIBRARY[type]) || [];
    document.title = "Choose a song — " + labels[type];
    document.getElementById("pickTitle").textContent = "Choose a song for " + labels[type];
    const shareEl = document.getElementById("share");
    const shareLink = document.getElementById("shareLink");
    const openLink = document.getElementById("openLink");
    const copyBtn = document.getElementById("copyBtn");
    const audio = new Audio();
    let playing = -1, selected = -1, playToken = 0, copyTimer = null;
    const cards = [];

    const pauseBg = () => { if (window.lobbyMusic) window.lobbyMusic.pause(); };
    const resumeBg = () => { if (window.lobbyMusic) window.lobbyMusic.resume(); };

    function stop(){
      playToken++;
      audio.pause(); audio.currentTime = 0;
      if (playing >= 0) cards[playing].playBtn.textContent = "Play";
      playing = -1;
      resumeBg();
    }
    const onEnded = () => {
      if (playing >= 0) cards[playing].playBtn.textContent = "Play";
      playing = -1;
      resumeBg();
    };
    audio.addEventListener("ended", onEnded);

    songs.forEach((song, i) => {
      const card = document.createElement("article");
      card.className = "song-card";
      card.innerHTML = `
        <p class="song-title"></p>
        <div class="song-actions">
          <button class="btn" type="button" data-act="play">Play</button>
          <button class="btn" type="button" data-act="select">Select</button>
        </div>`;
      card.querySelector(".song-title").textContent = song.title;
      const playBtn = card.querySelector('[data-act="play"]');
      const selectBtn = card.querySelector('[data-act="select"]');
      cards[i] = { card, playBtn, selectBtn };

      playBtn.addEventListener("click", () => {
        if (playing === i){ stop(); return; }
        if (playing >= 0) cards[playing].playBtn.textContent = "Play";
        const token = ++playToken;
        const startAt = song.start || 0;
        audio.src = new URL(type + "/" + song.file, location.href).href;
        try { audio.currentTime = startAt; } catch (e) {}
        audio.addEventListener("loadedmetadata", () => {
          if (token !== playToken) return;
          if (Math.abs(audio.currentTime - startAt) > .5) try { audio.currentTime = startAt; } catch (e) {}
        }, { once: true });
        playing = i;
        playBtn.textContent = "Pause";
        pauseBg();
        const p = audio.play();
        if (p && p.catch) p.catch(() => {
          if (token === playToken){
            playBtn.textContent = "Play";
            playing = -1;
            resumeBg();
          }
        });
      });

      selectBtn.addEventListener("click", () => {
        stop();
        selected = i;
        cards.forEach((c, j) => {
          c.card.classList.toggle("selected", j === i);
          c.selectBtn.textContent = j === i ? "Selected" : "Select";
        });
        const link = new URL(type + "/?song=" + (i + 1), location.href).href;
        shareLink.value = link;
        openLink.href = link;
        shareEl.hidden = false;
        shareEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      listEl.appendChild(card);
    });

    const onCopy = async () => {
      try {
        await navigator.clipboard.writeText(shareLink.value);
      } catch (e) {
        shareLink.select();
        document.execCommand("copy");
      }
      copyBtn.textContent = "Copied";
      copyTimer = setTimeout(() => { copyBtn.textContent = "Copy link"; copyTimer = null; }, 1600);
    };
    copyBtn.addEventListener("click", onCopy);

    cleanup = () => {
      stop();
      audio.removeEventListener("ended", onEnded);
      copyBtn.removeEventListener("click", onCopy);
      if (copyTimer){ clearTimeout(copyTimer); copyTimer = null; }
      try { audio.removeAttribute("src"); audio.load(); } catch (e) {}
    };
  }

  window.initPicker = initPicker;
  window.cleanupPicker = cleanupPicker;
  if (document.getElementById("songList")) initPicker();
})();
