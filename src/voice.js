/* Mode suara Azura: rekam (deteksi diam otomatis) -> Gemini memahami audio -> Gemini TTS bersuara.
   Berbagi lingkup global dengan main.js (settings, riwayat, generate, dll). */
(() => {
  const TTS_MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"];
  const VOICE_GROUPS = [
    { g: "Perempuan", v: [["Kore", "Tegas"], ["Aoede", "Santai"], ["Zephyr", "Ceria"], ["Leda", "Muda"], ["Sulafat", "Hangat"]] },
    { g: "Laki-laki", v: [["Puck", "Ceria"], ["Charon", "Tenang"], ["Fenrir", "Semangat"], ["Orus", "Tegas"], ["Achird", "Ramah"]] },
  ];
  const TONE = {
    tawa: "ceria sambil tertawa kecil", senang: "riang", semangat: "penuh semangat", peduli: "lembut dan hangat",
    sedih: "pelan dan penuh empati", kaget: "terkejut", mikir: "tenang dan berpikir", bangga: "bangga dan hangat", santai: "santai dan akrab",
  };
  const VOICE_RULE =
    "\n\nMODE SUARA: pengguna berbicara lewat audio dan jawabanmu akan DIUCAPKAN. Format wajib: baris pertama " +
    "[[heard: transkrip persis ucapan pengguna]], lalu jawabanmu. Jawab ringkas (1-4 kalimat) dan natural seperti " +
    "berbicara, tanpa markdown, daftar, tabel, kode, URL, atau emoji. Jika audio hening atau tidak jelas, isi heard " +
    "dengan kosong dan minta pengguna mengulang dengan ramah. Bicara seperti teman yang sedang ngobrol: kalimat pendek, " +
    "boleh pakai kata sambung natural (\"nah\", \"hmm\", \"eh\", \"wah\") dan tawa kecil (\"hehe\"), tanpa terdengar membaca naskah. " +
    "Tag mood tetap di akhir.";

  const V = {
    on: false, state: "idle", token: 0, speakId: 0, muted: false,
    stream: null, ctx: null, src: null, proc: null, mute0: null, inAn: null, outAn: null, playSrc: null,
    chunks: [], pre: [], speech: false, voicedMs: 0, t0: 0, lastVoice: 0, floor: 0.01, cal: null,
    level: 0, lvl: 0, raf: 0, ttsIdx: 0,
  };

  /* ---------- fungsi murni ---------- */
  function toSpeech(t) {
    return String(t)
      .replace(/```[\s\S]*?```/g, " ").replace(/`([^`]+)`/g, "$1").replace(/\[\[[^\]]*\]\]/g, "")
      .replace(/https?:\/\/\S+/g, "").replace(/[*_#>~|]/g, "").replace(/^\s*[-•]\s+/gm, "")
      .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "").replace(/\s+/g, " ").trim();
  }
  function splitSentences(t, max = 240) {
    const parts = t.match(/[^.!?…\n]+[.!?…]*\s*/g) || [t];
    const out = [];
    let cur = "";
    for (const p of parts) {
      if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = p; } else cur += p;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function encodeWav(float32, srcRate, dstRate = 16000) {
    const ratio = srcRate / dstRate, n = Math.floor(float32.length / ratio);
    const pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
      let s = 0;
      for (let j = a; j < b && j < float32.length; j++) s += float32[j];
      const v = Math.max(-1, Math.min(1, s / (b - a)));
      pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    const buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf);
    const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, dstRate, true); dv.setUint32(28, dstRate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    w(36, "data"); dv.setUint32(40, pcm.length * 2, true);
    new Int16Array(buf, 44).set(pcm);
    return new Blob([buf], { type: "audio/wav" });
  }
  window.AzuraVoice = { toSpeech, splitSentences, encodeWav };

  /* ---------- UI ---------- */
  const el = (id) => document.getElementById(id);
  const LABEL = {
    listening: "Aku dengerin… ketuk bulatan untuk langsung kirim",
    hearing: "Dengerin kamu…",
    thinking: "Lagi mikir…",
    speaking: "Azura ngomong… ketuk untuk menyela",
    muted: "Mikrofon dibisukan",
    idle: "",
  };
  function setState(s) {
    V.state = s;
    const o = el("voice");
    o.className = "voice show st-" + s;
    el("voice-status").textContent = LABEL[s] || "";
    el("voice-orb").setAttribute("aria-label", LABEL[s] || "Mode suara");
    if (window.AzuraAvatar) AzuraAvatar.setState(s);
  }
  function syncMood(k) { setMood(k); el("voice-mood").innerHTML = el("mood-chip").innerHTML; if (window.AzuraAvatar) AzuraAvatar.setMood(k); }
  function renderPicks() {
    const cur = settings.voice || "Kore";
    el("voice-picks").innerHTML = VOICE_GROUPS.map(({ g, v }) => `<div class="vp-group"><span class="vp-label">${g}</span>${
      v.map(([n, d]) => `<button type="button" class="opt${n === cur ? " on" : ""}" data-v="${n}">${n} <small>${d}</small></button>`).join("")}</div>`).join("");
  }
  el("voice-picks").addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]");
    if (!b) return;
    settings.voice = b.dataset.v; saveSettings(); renderPicks(); toast("Suara: " + b.dataset.v);
    previewVoice();
  });
  async function previewVoice() {
    if (!V.on || V.state === "thinking") return;
    const tk = V.token;
    stopSpeaking(); V.chunks = []; V.pre = []; V.speech = false;
    await speakOut("Hai, aku Azura. Gini ya suaraku, cocok nggak buat ngobrol?", "senang", tk);
    if (tk === V.token && V.on && V.state === "speaking") startListening();
  }

  function loop() {
    let target = 0;
    if (V.state === "listening" || V.state === "hearing") target = Math.min(1, V.level * 9);
    else if (V.state === "speaking" && V.outAn) {
      const d = new Uint8Array(V.outAn.fftSize);
      V.outAn.getByteTimeDomainData(d);
      let s = 0;
      for (const x of d) { const c = (x - 128) / 128; s += c * c; }
      target = Math.min(1, Math.sqrt(s / d.length) * 5);
    }
    V.lvl += (target - V.lvl) * 0.25;
    el("voice-orb").style.setProperty("--lvl", V.lvl.toFixed(3));
    if (window.AzuraAvatar) AzuraAvatar.setLevel(V.lvl);
    V.raf = requestAnimationFrame(loop);
  }

  /* ---------- mendengar ---------- */
  function startListening() {
    if (!V.on) return;
    V.chunks = []; V.pre = []; V.speech = false; V.voicedMs = 0;
    setState(V.muted ? "muted" : "listening");
  }

  function onAudio(e) {
    if (V.state !== "listening" && V.state !== "hearing") return;
    const data = e.inputBuffer.getChannelData(0);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);
    V.level = rms;
    const now = performance.now();
    if (V.cal) {
      V.cal.sum += rms; V.cal.n++;
      if (now - V.cal.t0 > 500) { V.floor = Math.min(0.02, V.cal.sum / V.cal.n); V.cal = null; }
      return;
    }
    const thr = Math.max(0.015, Math.min(V.floor * 3, 0.06));
    const copy = new Float32Array(data);
    const ms = (data.length / V.ctx.sampleRate) * 1000;
    if (!V.speech) {
      if (rms < thr) V.floor = V.floor * 0.95 + rms * 0.05;
      V.pre.push(copy);
      if (V.pre.length > 4) V.pre.shift();
      if (rms > thr) {
        V.speech = true; V.chunks = [...V.pre]; V.t0 = now; V.lastVoice = now; V.voicedMs = ms;
        setState("hearing");
      }
    } else {
      V.chunks.push(copy);
      if (rms > thr) { V.lastVoice = now; V.voicedMs += ms; }
      if (now - V.lastVoice > 1200 || now - V.t0 > 30000) finishUtterance();
    }
  }

  function finishUtterance() {
    if (!V.speech) return;
    const chunks = V.chunks, voiced = V.voicedMs;
    V.chunks = []; V.pre = []; V.speech = false;
    if (voiced < 250) { startListening(); return; } // cuma noise
    const total = chunks.reduce((n, c) => n + c.length, 0), all = new Float32Array(total);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    setState("thinking");
    turn(encodeWav(all, V.ctx.sampleRate));
  }

  /* ---------- satu giliran percakapan ---------- */
  async function turn(wav) {
    const tk = V.token;
    try {
      const contents = await buildContents();
      contents.push({ role: "user", parts: [{ inlineData: { mimeType: "audio/wav", data: await toB64(wav) } }, { text: "(ini ucapan pengguna lewat suara)" }] });
      const tools = settings.search || settings.pro ? [{ google_search: {} }] : [];
      const v = await generate(MODELS.chat, { system_instruction: { parts: [{ text: buildSystem() + VOICE_RULE }] }, contents }, tools);
      if (tk !== V.token || !V.on) return;
      const raw = readParts(v).text;
      if (!raw.trim()) throw new Error("Respons kosong (mungkin diblokir filter keamanan).");
      let heard = "";
      const noHeard = raw.replace(/\[\[\s*heard\s*:([\s\S]*?)\]\]/i, (_, h) => { heard = h.trim(); return ""; });
      const { text: clean, mood } = parseMood(noHeard);
      const speak = toSpeech(clean);
      syncMood(mood || "santai");
      el("voice-heard").textContent = heard ? "Kamu: " + heard : "";
      el("voice-said").textContent = speak;
      if (heard) {
        const um = { role: "user", text: heard, media: [], voice: true };
        const reply = { role: "model", text: clean, mood: mood || "santai" };
        riwayat.push(um, reply);
        addUser(um);
        fillModel(addModel(), reply, false);
        syncCurrentSession();
      }
      await speakOut(speak, mood || "santai", tk);
    } catch (err) {
      if (tk !== V.token || !V.on) return;
      syncMood("kaget");
      toast(friendlyError(err));
    }
    if (tk === V.token && V.on) startListening();
  }

  /* ---------- bersuara ---------- */
  async function synth(text, mood) {
    const tone = TONE[mood] || "santai dan akrab";
    for (let i = V.ttsIdx; i < TTS_MODELS.length; i++) {
      try {
        const r = await invoke("gemini_post", {
          path: `models/${TTS_MODELS[i]}:generateContent`,
          body: {
            contents: [{ parts: [{ text: `Ucapkan seperti orang Indonesia sungguhan yang sedang ngobrol santai, dengan nada ${tone}, intonasi hidup dan jeda alami: ${text}` }] }],
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: settings.voice || "Kore" } } } },
          },
        });
        const p = ((r.candidates && r.candidates[0] && r.candidates[0].content && r.candidates[0].content.parts) || []).find((x) => x.inlineData || x.inline_data);
        const inl = p && (p.inlineData || p.inline_data);
        if (!inl || !inl.data) throw new Error("Suara kosong");
        const rate = Number(((inl.mimeType || inl.mime_type || "").match(/rate=(\d+)/) || [])[1]) || 24000;
        const bin = atob(inl.data), n = Math.floor(bin.length / 2), f = new Float32Array(n);
        for (let k = 0; k < n; k++) {
          let s = bin.charCodeAt(k * 2) | (bin.charCodeAt(k * 2 + 1) << 8);
          if (s >= 0x8000) s -= 0x10000;
          f[k] = s / 32768;
        }
        const buf = V.ctx.createBuffer(1, n, rate);
        buf.copyToChannel(f, 0);
        V.ttsIdx = i;
        return buf;
      } catch (err) {
        if (/quota|429|api key|permission|401|403|terhubung|belum dipasang/i.test(String(err))) throw err;
      }
    }
    return null;
  }

  function playBuf(buf) {
    return new Promise((res) => {
      const s = V.ctx.createBufferSource();
      s.buffer = buf; s.connect(V.outAn);
      s.onended = () => { if (V.playSrc === s) V.playSrc = null; res(); };
      V.playSrc = s; s.start();
    });
  }
  function browserSpeak(text) {
    return new Promise((res) => {
      if (!window.speechSynthesis) return res();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "id-ID"; u.onend = u.onerror = () => res();
      window.speechSynthesis.speak(u);
    });
  }

  async function speakOut(text, mood, tk) {
    if (!text) return;
    const id = ++V.speakId;
    const alive = () => V.on && tk === V.token && id === V.speakId;
    setState("speaking");
    const parts = splitSentences(text);
    let next = synth(parts[0], mood);
    for (let i = 0; i < parts.length; i++) {
      let buf;
      try { buf = await next; } catch (err) { toast(friendlyError(err)); return; }
      if (!alive()) return;
      if (!buf) { // TTS Gemini gagal -> suara bawaan perangkat
        toast("Suara Gemini tidak tersedia, pakai suara perangkat.");
        await browserSpeak(parts.slice(i).join(" "));
        return;
      }
      next = i + 1 < parts.length ? synth(parts[i + 1], mood) : null;
      next && next.catch(() => {});
      await playBuf(buf);
      if (!alive()) return;
    }
  }
  function stopSpeaking() {
    V.speakId++;
    if (V.playSrc) { try { V.playSrc.stop(); } catch {} V.playSrc = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  /* ---------- buka / tutup ---------- */
  async function openVoice() {
    if (V.on) return;
    if (busy) { toast("Tunggu jawaban yang sedang berjalan selesai dulu."); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast("Perangkat ini tidak mendukung akses mikrofon."); return; }
    try {
      V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (err) {
      toast(err && err.name === "NotAllowedError" ? "Izin mikrofon ditolak. Izinkan mikrofon untuk Azura di pengaturan perangkat."
        : err && err.name === "NotFoundError" ? "Mikrofon tidak ditemukan." : "Gagal mengakses mikrofon: " + (err && err.message || err));
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    V.ctx = new AC();
    if (V.ctx.state === "suspended") await V.ctx.resume();
    V.src = V.ctx.createMediaStreamSource(V.stream);
    V.proc = V.ctx.createScriptProcessor(4096, 1, 1);
    V.mute0 = V.ctx.createGain(); V.mute0.gain.value = 0;
    V.src.connect(V.proc); V.proc.connect(V.mute0); V.mute0.connect(V.ctx.destination);
    V.proc.onaudioprocess = onAudio;
    V.outAn = V.ctx.createAnalyser(); V.outAn.fftSize = 512; V.outAn.connect(V.ctx.destination);
    V.on = true; V.token++; V.muted = false; V.cal = { t0: performance.now(), sum: 0, n: 0 }; V.floor = 0.01;
    el("voice-mute").classList.remove("on"); el("voice").hidden = false;
    if (window.AzuraAvatar) AzuraAvatar.start();
    el("voice-heard").textContent = ""; el("voice-said").textContent = "";
    renderPicks(); syncMood(moodNow);
    closeMenu(); closeSidebar();
    startListening();
    V.raf = requestAnimationFrame(loop);
  }

  function closeVoice() {
    if (!V.on) return;
    V.on = false; V.token++;
    stopSpeaking();
    cancelAnimationFrame(V.raf);
    try { V.proc.onaudioprocess = null; V.src.disconnect(); V.proc.disconnect(); } catch {}
    if (V.stream) V.stream.getTracks().forEach((t) => t.stop());
    if (V.ctx) V.ctx.close().catch(() => {});
    V.stream = V.ctx = V.src = V.proc = V.outAn = null;
    if (window.AzuraAvatar) AzuraAvatar.stop();
    el("voice").hidden = true; el("voice").className = "voice";
    scrollToBottom();
  }

  el("voice-btn").addEventListener("click", openVoice);
  document.querySelector('[data-act="open-voice"]').addEventListener("click", openVoice);
  el("voice-close").addEventListener("click", closeVoice);
  el("voice-end").addEventListener("click", closeVoice);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && V.on) closeVoice(); });

  el("voice-mute").addEventListener("click", () => {
    V.muted = !V.muted;
    el("voice-mute").classList.toggle("on", V.muted);
    el("voice-mute").setAttribute("aria-pressed", String(V.muted));
    if (V.state === "listening" || V.state === "hearing" || V.state === "muted") { V.chunks = []; V.pre = []; V.speech = false; startListening(); }
  });

  el("voice-orb").addEventListener("click", () => {
    if (!V.on) return;
    if (V.state === "speaking") { stopSpeaking(); startListening(); }
    else if (V.state === "hearing") finishUtterance();
    else if (V.state === "thinking") { V.token++; startListening(); }
    else if (V.state === "muted") { V.muted = false; el("voice-mute").classList.remove("on"); startListening(); }
  });
})();
