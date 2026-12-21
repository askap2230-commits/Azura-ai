/* Mode suara Azura v1.4.2 — Diperbaiki tuntas untuk Android WebView & Desktop:
   1. Perbaikan bug speechSynthesis:
      - Pre-load daftar suara via onvoiceschanged + unlock otomatis saat tombol diketuk.
      - Jeda 60ms setelah cancel() agar suara tidak hilang diam-diam di Chrome/WebView.
      - Pemecahan kalimat pendek (<= 130 karakter) + resume() berkala agar tidak macet.
      - Watchdog timeout supaya state tidak pernah nyangkut di "speaking".
   2. Perbaikan bug SpeechRecognition (anti echo & anti loop):
      - Mikrofon/SpeechRecognition dimatikan total saat Azura berbicara + jeda 320ms sesudahnya.
      - Error backoff supaya tidak spam restart jika izin/jaringan bermasalah.
   3. Tombol "Tes Suara" & "Bicara" (Tap-to-Talk) + kotak ketik cepat 100% gratis.
   4. Tidak pernah memunculkan notif "kuota gemini habis" di Mode Gratis (Perangkat). */
(() => {
  const TTS_MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"];
  const VOICE_GROUPS = [
    { g: "Perempuan", v: [["Kore", "Tegas"], ["Aoede", "Santai"], ["Zephyr", "Ceria"], ["Leda", "Muda"], ["Sulafat", "Hangat"]] },
    { g: "Laki-laki", v: [["Puck", "Ceria"], ["Charon", "Tenang"], ["Fenrir", "Semangat"], ["Orus", "Tegas"], ["Achird", "Ramah"]] },
  ];
  const VOICE_PITCH = {
    Kore: 1.04, Aoede: 1.1, Zephyr: 1.16, Leda: 1.12, Sulafat: 1.0,
    Puck: 0.94, Charon: 0.84, Fenrir: 0.9, Orus: 0.82, Achird: 0.92,
  };
  const ENGINES = [
    ["auto", "Otomatis"],
    ["browser", "Gratis (Perangkat)"],
    ["gemini", "Gemini TTS"],
  ];
  const TONE = {
    tawa: "ceria, ringan, dan sedikit tertawa secara natural",
    senang: "hangat dan antusias dengan senyum dalam suara",
    semangat: "energik tetapi tetap jelas, tidak berteriak",
    peduli: "lembut, pelan, dan penuh empati",
    sedih: "tenang, pelan, dan tidak dibuat-buat",
    kaget: "terkejut singkat dengan intonasi alami",
    mikir: "kalem dengan jeda kecil seperti sedang mempertimbangkan",
    bangga: "hangat dan percaya diri",
    santai: "akrab seperti teman ngobrol sehari-hari",
  };
  const VOICE_RULE =
    "\n\nMODE SUARA: pengguna berbicara lewat suara dan jawabanmu akan DIUCAPKAN. Jawab ringkas (1-3 kalimat) dan natural " +
    "seperti berbicara, tanpa markdown, daftar, tabel, kode, URL, atau emoji. Tag mood tetap di akhir.";
  const VOICE_AUDIO_RULE =
    "\n\nMODE SUARA: format wajib baris pertama [[heard: transkrip persis ucapan pengguna]], lalu jawabanmu 1-3 kalimat " +
    "natural tanpa markdown atau emoji. Jika audio hening, isi heard kosong dan minta ulang dengan ramah. Tag mood di akhir.";

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const SS = window.speechSynthesis || null;

  const V = {
    on: false, state: "idle", token: 0, speakId: 0, muted: false,
    stream: null, ctx: null, src: null, proc: null, mute0: null, inAn: null, outAn: null, playSrc: null,
    chunks: [], pre: [], speech: false, voicedMs: 0, t0: 0, lastVoice: 0, floor: 0.01, cal: null,
    level: 0, lvl: 0, raf: 0, ttsIdx: 0,
    geminiTtsBlocked: false,
    geminiChatBlocked: false,
    localPulse: 0,
    rec: null,
    recActive: false,
    recFailCount: 0,
    recTimer: 0,
    notifiedFallback: false,
    voicesReady: false,
    unlocked: false,
    keepAliveTimer: 0,
  };

  /* ---------- Pre-load suara perangkat ---------- */
  function refreshVoices() {
    if (!SS) return [];
    const list = SS.getVoices() || [];
    if (list.length) V.voicesReady = true;
    return list;
  }
  if (SS) {
    refreshVoices();
    if ("onvoiceschanged" in SS) {
      SS.addEventListener("voiceschanged", () => refreshVoices());
    }
  }
  function unlockSpeech() {
    if (V.unlocked || !SS) return;
    V.unlocked = true;
    try {
      const u = new SpeechSynthesisUtterance("");
      u.volume = 0;
      u.lang = "id-ID";
      SS.speak(u);
    } catch {}
  }

  /* ---------- fungsi murni ---------- */
  function toSpeech(t) {
    return String(t)
      .replace(/```[\s\S]*?```/g, " ").replace(/`([^`]+)`/g, "$1").replace(/\[\[[^\]]*\]\]/g, "")
      .replace(/https?:\/\/\S+/g, "").replace(/[*_#>~|]/g, "").replace(/^\s*[-•]\s+/gm, "")
      .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "").replace(/\s+/g, " ").trim();
  }
  function splitSentences(t, max = 130) {
    const clean = String(t || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    const rawParts = clean.match(/[^.!?…;,\n]+[.!?…;,]*/g) || [clean];
    const out = [];
    let cur = "";
    for (const p of rawParts) {
      const s = p.trim();
      if (!s) continue;
      if ((cur + " " + s).trim().length > max && cur) {
        out.push(cur.trim());
        cur = s;
      } else {
        cur = (cur + " " + s).trim();
      }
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

  /* ---------- Asisten Lokal (100% Gratis Offline saat kuota AI habis) ---------- */
  const TRIVIA = [
    "Gurita punya tiga jantung dan darah berwarna biru karena mengandung tembaga.",
    "Satu hari di Venus lebih lama daripada satu tahunnya karena rotasinya sangat lambat.",
    "Madu alami tidak pernah basi karena kadar airnya rendah dan sifatnya asam.",
    "Otak manusia hanya sekitar dua persen berat tubuh, tapi memakai hampir dua puluh persen energi.",
    "Pisang secara botani termasuk buah beri, sedangkan stroberi justru bukan.",
  ];
  const JOKES = [
    "Kenapa programmer suka kopi? Karena kalau nggak ngopi, hidupnya error terus.",
    "Apa bedanya kamu sama WiFi? Kalau WiFi nyambung ke HP, kalau kamu nyambung ke hati. Hehe.",
    "Kenapa ikan nggak pernah lupa? Soalnya mereka hidup di dalam memori laut.",
  ];

  function localReply(rawText) {
    const q = String(rawText || "").trim();
    const l = q.toLowerCase();

    if (/acak.*(karakter|baju|outfit|pakaian|gaya)|(ganti|ubah).*(acak|random)/i.test(l)) {
      if (window.AzuraLibrary && window.AzuraLibrary.randomize) window.AzuraLibrary.randomize();
      return { text: "Siap! Tampilan dan pakaian anime-ku sudah aku acak dengan gaya baru. Keren nggak?", mood: "semangat" };
    }
    if (/buka.*(studio|library|karakter|lemari|avatar)/i.test(l)) {
      if (window.AzuraLibrary && window.AzuraLibrary.open) window.AzuraLibrary.open();
      return { text: "Avatar Editor sudah aku buka. Kamu bisa putar tiga ratus enam puluh derajat dan pilih lebih dari seribu pakaian.", mood: "senang" };
    }
    const outfitMap = [
      ["blazer", "blazer", "Blazer Kantor"],
      ["hoodie", "hoodie", "Hoodie Streetwear"],
      ["trench", "trench_coat", "Trench Coat"],
      ["kulit|leather", "leather_jacket", "Jaket Kulit"],
      ["bomber", "bomber", "Jaket Bomber"],
      ["sweater|rajut", "sweater", "Sweater Rajut"],
      ["kimono", "kimono", "Kimono Modern"],
      ["hanbok", "hanbok", "Hanbok Kasual"],
      ["dress|satin", "satin_dress", "Dress Satin"],
      ["techwear", "techwear", "Techwear"],
      ["kemeja|oxford", "oxford", "Kemeja Oxford"],
      ["sporty|tracksuit", "sporty", "Sporty Tracksuit"],
    ];
    for (const [pat, id, label] of outfitMap) {
      if (new RegExp(`(pakai|ganti|coba).*\\b(${pat})\\b`, "i").test(l)) {
        if (window.AzuraAvatar) window.AzuraAvatar.applyStyle({ outfitStyle: id });
        return { text: `Oke, aku langsung ganti ke ${label}. Cocok banget kan?`, mood: "bangga" };
      }
    }

    if (/(jam berapa|pukul berapa|waktu sekarang)/i.test(l)) {
      const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      return { text: `Sekarang pukul ${jam} waktu perangkatmu.`, mood: "santai" };
    }
    if (/(hari apa|tanggal berapa|tgl berapa)/i.test(l)) {
      const tgl = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      return { text: `Hari ini ${tgl}.`, mood: "santai" };
    }
    const mathMatch = l.match(/(?:hitung|berapa)\s+([0-9+\-*/().,\sx×÷]+)/i) || l.match(/^\s*([0-9]+\s*[+\-*/×÷]\s*[0-9+\-*/().,\s×÷]+)\s*\??$/);
    if (mathMatch) {
      try {
        const expr = mathMatch[1].replace(/×|x/gi, "*").replace(/÷/g, "/").replace(/,/g, ".");
        if (/^[0-9+\-*/().\s]+$/.test(expr)) {
          const val = Function(`"use strict"; return (${expr});`)();
          if (typeof val === "number" && Number.isFinite(val)) {
            return { text: `Hasilnya ${Number(val.toFixed(4))}.`, mood: "bangga" };
          }
        }
      } catch {}
    }
    if (/^(hai|halo|hi|hello|pagi|siang|sore|malam|assalamualaikum|oy|hei)\b/i.test(l)) {
      return { text: "Hai! Suara gratisku sudah aktif. Kamu bisa ngobrol, tanya jam, hitung cepat, minta fakta unik, atau bilang acak karakter.", mood: "senang" };
    }
    if (/(cape|capek|lelah|sedih|galau|stres|bingung|pusing|sendiri)/i.test(l)) {
      return { text: "Kedengarannya harimu cukup berat ya. Tarik napas pelan dulu, istirahat sebentar. Aku di sini dengerin kamu.", mood: "peduli" };
    }
    if (/(fakta|trivia|wawasan|info unik)/i.test(l)) {
      return { text: TRIVIA[Math.floor(Math.random() * TRIVIA.length)], mood: "semangat" };
    }
    if (/(joke|lucu|lelucon|garing|hibur|canda)/i.test(l)) {
      return { text: JOKES[Math.floor(Math.random() * JOKES.length)], mood: "tawa" };
    }
    if (/(siapa kamu|namamu siapa|kamu siapa)/i.test(l)) {
      return { text: "Aku Azura, VTuber anime tiga dimensi kamu. Sekarang aku berjalan di mode suara gratis langsung dari perangkatmu.", mood: "senang" };
    }
    if (/(terima kasih|makasih|thanks|tq)/i.test(l)) {
      return { text: "Sama-sama! Senang bisa bantu kapan pun kamu butuh.", mood: "senang" };
    }
    return {
      text: `Aku dengar kamu bilang: ${q}. Di mode gratis perangkat ini, kamu bisa coba bilang acak karakter, pakai hoodie, buka studio karakter, tanya jam, atau minta fakta unik.`,
      mood: "santai",
    };
  }

  window.AzuraVoice = { toSpeech, splitSentences, encodeWav, localReply };

  /* ---------- UI ---------- */
  const el = (id) => document.getElementById(id);
  const LABEL = {
    listening: SR ? "Mendengarkan… bicara atau ketuk Bicara / ketik di bawah" : "Mode suara aktif — ketik pesan di bawah untuk mendengar Azura",
    hearing: "Dengerin kamu…",
    thinking: "Lagi mikir…",
    speaking: "Azura ngomong… ketuk karakter untuk menyela",
    muted: "Mikrofon dibisukan",
    idle: "",
  };
  function getEngine() { return settings.voiceEngine || "auto"; }
  function isFreeActive() {
    const e = getEngine();
    return e === "browser" || (e === "auto" && (V.geminiTtsBlocked || V.geminiChatBlocked));
  }
  function setState(s) {
    V.state = s;
    const o = el("voice");
    if (o) o.className = "voice show st-" + s;
    const st = el("voice-status");
    if (st) st.textContent = LABEL[s] || "";
    const orb = el("voice-orb");
    if (orb) orb.setAttribute("aria-label", LABEL[s] || "Mode suara");
    if (window.AzuraAvatar) AzuraAvatar.setState(s);
  }
  function syncMood(k) {
    setMood(k);
    if (el("voice-mood") && el("mood-chip")) el("voice-mood").innerHTML = el("mood-chip").innerHTML;
    if (window.AzuraAvatar) AzuraAvatar.setMood(k);
  }
  function renderPicks() {
    const cur = settings.voice || "Kore";
    const eng = getEngine();
    const badge = isFreeActive() ? `<span class="vp-badge">Mode Gratis Aktif</span>` : "";
    const engHtml = `<div class="vp-group vp-engines"><span class="vp-label">Mesin Suara</span>${
      ENGINES.map(([k, lbl]) => `<button type="button" class="opt${k === eng ? " on" : ""}" data-eng="${k}">${lbl}</button>`).join("")
    }${badge}</div>`;
    const groupsHtml = VOICE_GROUPS.map(({ g, v }) => `<div class="vp-group"><span class="vp-label">${g}</span>${
      v.map(([n, d]) => `<button type="button" class="opt${n === cur ? " on" : ""}" data-v="${n}">${n} <small>${d}</small></button>`).join("")}</div>`).join("");
    el("voice-picks").innerHTML = engHtml + groupsHtml;
  }

  el("voice-picks").addEventListener("click", (e) => {
    unlockSpeech();
    const eb = e.target.closest("[data-eng]");
    if (eb) {
      settings.voiceEngine = eb.dataset.eng;
      if (eb.dataset.eng === "gemini") {
        V.geminiTtsBlocked = false;
        V.geminiChatBlocked = false;
        V.notifiedFallback = false;
      }
      saveSettings();
      renderPicks();
      toast("Mesin suara: " + eb.textContent);
      if (V.on && (V.state === "listening" || V.state === "hearing")) {
        stopRec();
        startListening();
      }
      return;
    }
    const b = e.target.closest("[data-v]");
    if (!b) return;
    settings.voice = b.dataset.v; saveSettings(); renderPicks(); toast("Suara: " + b.dataset.v);
    previewVoice();
  });

  async function previewVoice() {
    if (!V.on) return;
    const tk = V.token;
    stopSpeaking(); stopRec(); V.chunks = []; V.pre = []; V.speech = false;
    await speakOut("Hai, aku Azura! Gini ya suaraku sekarang, jelas dan lancar kan?", "senang", tk);
    if (tk === V.token && V.on && V.state === "speaking") startListening();
  }

  function loop() {
    let target = 0;
    if (V.state === "listening" || V.state === "hearing") {
      target = V.recActive ? (0.14 + 0.14 * Math.abs(Math.sin(performance.now() * 0.008))) : Math.min(1, V.level * 9);
    } else if (V.state === "speaking") {
      if (V.localPulse > 0) {
        // Gerakan mulut anime lebih hidup mengikuti ritme suku kata
        const t = performance.now() * 0.001;
        target = 0.22 + 0.58 * Math.abs(Math.sin(t * 10.5)) * (0.65 + 0.35 * Math.sin(t * 3.7));
      } else if (V.outAn) {
        const d = new Uint8Array(V.outAn.fftSize);
        V.outAn.getByteTimeDomainData(d);
        let s = 0;
        for (const x of d) { const c = (x - 128) / 128; s += c * c; }
        target = Math.min(1, Math.sqrt(s / d.length) * 5);
      }
    }
    V.lvl += (target - V.lvl) * 0.28;
    if (el("voice-orb")) el("voice-orb").style.setProperty("--lvl", V.lvl.toFixed(3));
    if (window.AzuraAvatar) AzuraAvatar.setLevel(V.lvl);
    V.raf = requestAnimationFrame(loop);
  }

  /* ---------- Web Speech Recognition (Anti-Echo & Anti-Loop) ---------- */
  function stopRec() {
    clearTimeout(V.recTimer);
    V.recActive = false;
    if (V.rec) {
      try {
        V.rec.onresult = V.rec.onerror = V.rec.onend = null;
        V.rec.abort();
      } catch {}
      V.rec = null;
    }
  }
  function scheduleRecRestart(ms) {
    clearTimeout(V.recTimer);
    if (!V.on || V.muted || !isFreeActive() || !SR) return;
    if (V.recFailCount >= 4) return; // cegah loop tak berujung di WebView yg memblokir SR
    V.recTimer = setTimeout(() => {
      if (V.on && !V.muted && V.state === "listening" && isFreeActive()) startRec();
    }, ms);
  }
  function startRec() {
    if (!SR || !V.on || V.muted || V.state === "speaking" || V.state === "thinking") return false;
    stopRec();
    try {
      const r = new SR();
      r.lang = "id-ID";
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;
      let finalTxt = "";
      r.onresult = (ev) => {
        if (!V.on || V.muted || V.state === "speaking") return;
        V.recFailCount = 0;
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const tx = ev.results[i][0].transcript || "";
          if (ev.results[i].isFinal) finalTxt += " " + tx;
          else interim += tx;
        }
        el("voice-heard").textContent = "Kamu: " + (finalTxt + " " + interim).trim();
        setState("hearing");
      };
      r.onerror = (ev) => {
        V.recActive = false;
        const code = ev && ev.error ? String(ev.error) : "";
        if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") {
          V.recFailCount = 99;
          toast("Pengenalan suara perangkat tidak diizinkan. Gunakan kotak ketik di bawah.");
        } else if (code !== "no-speech" && code !== "aborted") {
          V.recFailCount++;
        }
      };
      r.onend = () => {
        V.recActive = false;
        const text = finalTxt.trim();
        if (text && V.on && !V.muted && V.state !== "speaking") {
          turnText(text);
        } else if (V.on && !V.muted && V.state === "listening" && isFreeActive()) {
          scheduleRecRestart(550);
        }
      };
      V.rec = r;
      V.recActive = true;
      r.start();
      return true;
    } catch {
      V.recActive = false;
      V.recFailCount++;
      return false;
    }
  }

  /* ---------- mendengar ---------- */
  function startListening() {
    if (!V.on) return;
    V.chunks = []; V.pre = []; V.speech = false; V.voicedMs = 0;
    if (V.muted) { stopRec(); setState("muted"); return; }
    setState("listening");
    if (isFreeActive() && SR) {
      scheduleRecRestart(320); // jeda anti-echo setelah Azura selesai bicara
    } else {
      stopRec();
    }
  }

  function onAudio(e) {
    if (V.recActive || V.state === "speaking" || V.state === "thinking") return;
    if (V.state !== "listening" && V.state !== "hearing") return;
    if (isFreeActive()) return; // Mode gratis tidak pernah kirim WAV ke Gemini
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
    if (voiced < 250) { startListening(); return; }
    const total = chunks.reduce((n, c) => n + c.length, 0), all = new Float32Array(total);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    setState("thinking");
    turnAudio(encodeWav(all, V.ctx.sampleRate));
  }

  /* ---------- giliran teks ---------- */
  async function turnText(heard) {
    const tk = V.token;
    stopRec();
    stopSpeaking();
    setState("thinking");
    el("voice-heard").textContent = "Kamu: " + heard;

    let clean = "", mood = "santai";
    const eng = getEngine();
    const tryGeminiText = eng !== "browser" && !V.geminiChatBlocked;
    const isLocalCmd = /(acak.*(karakter|baju|outfit|pakaian|gaya)|buka.*(studio|library|karakter|lemari|avatar)|(pakai|ganti|coba).*\b(blazer|hoodie|trench|kulit|leather|bomber|sweater|rajut|kimono|hanbok|dress|satin|techwear|kemeja|oxford|sporty|tracksuit)\b)/i.test(heard);

    if (isLocalCmd || !tryGeminiText) {
      const res = localReply(heard);
      clean = res.text;
      mood = res.mood;
    } else {
      try {
        const contents = await buildContents();
        contents.push({ role: "user", parts: [{ text: heard }] });
        const tools = settings.search || settings.pro ? [{ google_search: {} }] : [];
        const v = await generate(MODELS.chat, { system_instruction: { parts: [{ text: buildSystem() + VOICE_RULE }] }, contents }, tools);
        if (tk !== V.token || !V.on) return;
        const parsed = parseMood(readParts(v).text || "");
        clean = parsed.text;
        mood = parsed.mood || "santai";
      } catch (err) {
        if (tk !== V.token || !V.on) return;
        if (/quota|429|rate.?limit|401|403/i.test(String(err || ""))) {
          V.geminiChatBlocked = true;
          V.geminiTtsBlocked = true;
          renderPicks();
        }
        const res = localReply(heard);
        clean = res.text;
        mood = res.mood;
      }
    }

    const speak = toSpeech(clean);
    syncMood(mood);
    el("voice-said").textContent = speak;
    const um = { role: "user", text: heard, media: [], voice: true };
    const reply = { role: "model", text: clean, mood };
    riwayat.push(um, reply);
    addUser(um);
    fillModel(addModel(), reply, false);
    syncCurrentSession();

    await speakOut(speak, mood, tk);
    if (tk === V.token && V.on) startListening();
  }

  /* ---------- giliran audio (Gemini) ---------- */
  async function turnAudio(wav) {
    const tk = V.token;
    if (isFreeActive()) { startListening(); return; }
    try {
      const contents = await buildContents();
      contents.push({ role: "user", parts: [{ inlineData: { mimeType: "audio/wav", data: await toB64(wav) } }, { text: "(ini ucapan pengguna lewat suara)" }] });
      const tools = settings.search || settings.pro ? [{ google_search: {} }] : [];
      const v = await generate(MODELS.chat, { system_instruction: { parts: [{ text: buildSystem() + VOICE_AUDIO_RULE }] }, contents }, tools);
      if (tk !== V.token || !V.on) return;
      const raw = readParts(v).text;
      if (!raw.trim()) throw new Error("Respons kosong");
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
      if (/quota|429|rate.?limit|401|403/i.test(String(err || ""))) {
        V.geminiChatBlocked = true;
        V.geminiTtsBlocked = true;
        renderPicks();
        const fallbackMsg = "Mode suara gratis perangkat sudah aktif. Kamu bisa langsung lanjut ngobrol atau ketik pesan di bawah.";
        el("voice-said").textContent = fallbackMsg;
        if (!V.notifiedFallback) { V.notifiedFallback = true; toast("Beralih otomatis ke Mode Gratis (Perangkat)."); }
        await speakOut(fallbackMsg, "santai", tk);
      } else {
        toast(friendlyError(err));
      }
    }
    if (tk === V.token && V.on) startListening();
  }

  /* ---------- bersuara (Perbaikan tuntas Web Speech API!) ---------- */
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

  function pickIndonesianVoice() {
    const voices = refreshVoices();
    return (
      voices.find((v) => /id[-_]ID/i.test(v.lang) && /natural|google|gadis|damayanti|female|perempuan/i.test(v.name)) ||
      voices.find((v) => /id[-_]ID/i.test(v.lang) && !/compact|eSpeak/i.test(v.name)) ||
      voices.find((v) => /id[-_]ID/i.test(v.lang)) ||
      voices.find((v) => /^id/i.test(v.lang)) ||
      voices.find((v) => /ms[-_]MY/i.test(v.lang)) ||
      voices.find((v) => v.default) ||
      voices[0] ||
      null
    );
  }

  function speakChunk(chunk, mood, alive) {
    return new Promise((resolve) => {
      if (!SS || !chunk || !alive()) return resolve();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        resolve();
      };
      // Watchdog anti-macet berdasarkan perkiraan durasi bicara
      const words = chunk.split(/\s+/).length;
      const maxMs = Math.max(4500, words * 850 + 2500);
      const watchdog = setTimeout(finish, maxMs);

      try {
        const u = new SpeechSynthesisUtterance(chunk);
        u.lang = "id-ID";
        const best = pickIndonesianVoice();
        if (best) u.voice = best;
        const basePitch = VOICE_PITCH[settings.voice || "Kore"] || 1.04;
        const moodPitch = mood === "semangat" || mood === "tawa" ? 0.08 : mood === "sedih" ? -0.06 : 0;
        u.pitch = Math.max(0.75, Math.min(1.35, basePitch + moodPitch));
        // Tempo percakapan Indonesia: sedikit lebih lambat agar artikulasi tidak terdengar terburu-buru.
        u.rate = mood === "semangat" ? 1.02 : mood === "sedih" || mood === "peduli" ? 0.91 : 0.96;
        u.volume = 1;
        u.onend = finish;
        u.onerror = finish;
        if (SS.paused) SS.resume();
        SS.speak(u);
      } catch {
        finish();
      }
    });
  }

  async function browserSpeak(text, mood, alive) {
    if (!SS || !text) {
      toast("Perangkat ini belum mendukung suara bawaan (TTS).");
      return;
    }
    try {
      SS.cancel();
    } catch {}
    // Jeda 60ms wajib setelah cancel() agar Chrome/Android WebView tidak membatalkan ucapan baru
    await new Promise((r) => setTimeout(r, 60));
    if (!alive()) return;

    const chunks = splitSentences(text, 130);
    V.localPulse = 1;
    // Keep-alive resume() mencegah pause bug di Chrome panjang
    clearInterval(V.keepAliveTimer);
    V.keepAliveTimer = setInterval(() => {
      if (SS && SS.speaking && SS.paused) { try { SS.resume(); } catch {} }
    }, 3000);

    try {
      for (const ch of chunks) {
        if (!alive()) break;
        await speakChunk(ch, mood, alive);
      }
    } finally {
      clearInterval(V.keepAliveTimer);
      V.localPulse = 0;
    }
  }

  async function speakOut(text, mood, tk) {
    if (!text) return;
    stopRec(); // anti-echo: pastikan mic berhenti selama Azura bicara
    const id = ++V.speakId;
    const alive = () => V.on && tk === V.token && id === V.speakId;
    setState("speaking");

    const eng = getEngine();
    if (eng === "browser" || (eng === "auto" && V.geminiTtsBlocked)) {
      await browserSpeak(text, mood, alive);
      return;
    }

    const parts = splitSentences(text, 220);
    let next = synth(parts[0], mood);
    for (let i = 0; i < parts.length; i++) {
      let buf;
      try {
        buf = await next;
      } catch {
        if (!alive()) return;
        V.geminiTtsBlocked = true;
        renderPicks();
        if (!V.notifiedFallback) { V.notifiedFallback = true; toast("Beralih otomatis ke suara gratis perangkat."); }
        await browserSpeak(parts.slice(i).join(" "), mood, alive);
        return;
      }
      if (!alive()) return;
      if (!buf) {
        V.geminiTtsBlocked = true;
        renderPicks();
        await browserSpeak(parts.slice(i).join(" "), mood, alive);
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
    V.localPulse = 0;
    clearInterval(V.keepAliveTimer);
    if (V.playSrc) { try { V.playSrc.stop(); } catch {} V.playSrc = null; }
    if (SS) try { SS.cancel(); } catch {}
  }

  /* ---------- buka / tutup ---------- */
  async function openVoice() {
    unlockSpeech();
    if (V.on) return;
    if (busy) { toast("Tunggu jawaban yang sedang berjalan selesai dulu."); return; }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      V.ctx = new AC();
      if (V.ctx.state === "suspended") await V.ctx.resume().catch(() => {});
      V.outAn = V.ctx.createAnalyser(); V.outAn.fftSize = 512; V.outAn.connect(V.ctx.destination);
    }

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && V.ctx) {
      try {
        V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        V.src = V.ctx.createMediaStreamSource(V.stream);
        V.proc = V.ctx.createScriptProcessor(4096, 1, 1);
        V.mute0 = V.ctx.createGain(); V.mute0.gain.value = 0;
        V.src.connect(V.proc); V.proc.connect(V.mute0); V.mute0.connect(V.ctx.destination);
        V.proc.onaudioprocess = onAudio;
      } catch {
        toast("Mikrofon belum aktif. Kamu tetap bisa ketik pesan & Tes Suara.");
      }
    }

    V.on = true; V.token++; V.muted = false; V.recFailCount = 0;
    V.cal = { t0: performance.now(), sum: 0, n: 0 }; V.floor = 0.01;
    el("voice-mute").classList.remove("on"); el("voice").hidden = false;
    if (window.AzuraAvatar) AzuraAvatar.start(document.getElementById("voice-avatar"));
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
    stopRec();
    cancelAnimationFrame(V.raf);
    try { if (V.proc) { V.proc.onaudioprocess = null; V.proc.disconnect(); } if (V.src) V.src.disconnect(); } catch {}
    if (V.stream) V.stream.getTracks().forEach((t) => t.stop());
    if (V.ctx) V.ctx.close().catch(() => {});
    V.stream = V.ctx = V.src = V.proc = V.outAn = null;
    if (window.AzuraAvatar) AzuraAvatar.stop();
    el("voice").hidden = true; el("voice").className = "voice";
    scrollToBottom();
  }

  // Tombol Tes Suara langsung (memastikan audio keluar)
  const testBtn = el("voice-test");
  if (testBtn) {
    testBtn.addEventListener("click", () => {
      unlockSpeech();
      previewVoice();
    });
  }

  // Tombol Tap-to-Talk Bicara manual
  const talkBtn = el("voice-tap-talk");
  if (talkBtn) {
    talkBtn.addEventListener("click", () => {
      unlockSpeech();
      if (!V.on) return;
      stopSpeaking();
      V.muted = false;
      V.recFailCount = 0;
      el("voice-mute").classList.remove("on");
      if (SR) {
        setState("listening");
        const ok = startRec();
        if (!ok) toast("Gunakan kotak ketik di bawah untuk berbicara.");
      } else {
        toast("Perangkat ini belum mendukung mic otomatis, silakan ketik di bawah.");
      }
    });
  }

  const vForm = el("voice-text-form");
  const vInput = el("voice-text-in");
  if (vForm && vInput) {
    vForm.addEventListener("submit", (e) => {
      e.preventDefault();
      unlockSpeech();
      const txt = vInput.value.trim();
      if (!txt || !V.on) return;
      vInput.value = "";
      stopSpeaking();
      turnText(txt);
    });
  }

  el("voice-btn").addEventListener("click", openVoice);
  document.querySelector('[data-act="open-voice"]').addEventListener("click", openVoice);
  el("voice-close").addEventListener("click", closeVoice);
  el("voice-end").addEventListener("click", closeVoice);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const cl = document.getElementById("cl-modal");
      if (cl && !cl.hidden && window.AzuraLibrary) { window.AzuraLibrary.close(); return; }
      if (V.on) closeVoice();
    }
  });

  el("voice-mute").addEventListener("click", () => {
    V.muted = !V.muted;
    el("voice-mute").classList.toggle("on", V.muted);
    el("voice-mute").setAttribute("aria-pressed", String(V.muted));
    if (V.muted) stopRec();
    if (V.state === "listening" || V.state === "hearing" || V.state === "muted") { V.chunks = []; V.pre = []; V.speech = false; startListening(); }
  });

  el("voice-orb").addEventListener("click", () => {
    unlockSpeech();
    if (!V.on) return;
    if (V.state === "speaking") { stopSpeaking(); startListening(); }
    else if (V.state === "hearing") finishUtterance();
    else if (V.state === "thinking") { V.token++; startListening(); }
    else if (V.state === "muted") { V.muted = false; el("voice-mute").classList.remove("on"); startListening(); }
  });
})();
