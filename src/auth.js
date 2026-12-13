// Akun Azura AI: login (email+password atau Google) dan sinkron riwayat chat lewat Supabase.
// Tanpa library: langsung memakai REST Supabase (GoTrue + PostgREST).
// Dimuat setelah main.js, jadi bisa memakai variabel global main.js (sessions, saveSessions, dst).
(function () {
  "use strict";

  const cfg = window.AZURA_SUPABASE || {};
  const ON = !!(cfg.url && cfg.anonKey && !/^ISI_/.test(cfg.url) && !/^ISI_/.test(cfg.anonKey));
  const BASE = ON ? String(cfg.url).replace(/\/+$/, "") : "";
  const REDIRECT = "azura://auth-callback";
  const K = { auth: "azura_auth", pkce: "azura_pkce", sync: "azura_synced", owner: "azura_owner", seen: "azura_auth_seen", pending: "azura_auth_pending" };
  const $a = (id) => document.getElementById(id);

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  let auth = store.get(K.auth, null); // { access_token, refresh_token, expires_at, user:{id,email} }
  let ready = false;                  // true setelah tarik data pertama selesai (berhasil atau gagal)
  let pushing = false, pushAgain = false, pushTimer = null;
  let evCount = 0, listenErr = "";
  let mode = "masuk";                 // masuk | daftar | lupa | baru

  // ---------- util ----------
  const netErr = () => new Error("Tidak ada koneksi internet. Coba lagi.");

  function friendly(j, status) {
    const raw = String((j && (j.msg || j.message || j.error_description || j.error)) || "");
    const code = String((j && (j.error_code || j.code)) || "");
    const t = (raw + " " + code).toLowerCase();
    if (t.includes("invalid login credentials")) return "Email atau password salah.";
    if (t.includes("already registered") || t.includes("user_already_exists")) return "Email ini sudah terdaftar. Coba masuk.";
    if (t.includes("email not confirmed") || t.includes("email_not_confirmed")) return "Email belum dikonfirmasi. Cek kotak masuk emailmu.";
    if (t.includes("password should be") || t.includes("weak_password")) return "Password terlalu lemah. Pakai minimal 8 karakter.";
    if (t.includes("rate limit") || t.includes("over_email_send_rate_limit") || status === 429) return "Terlalu sering mencoba. Tunggu sebentar lalu coba lagi.";
    if (t.includes("signup_disabled") || t.includes("signups not allowed")) return "Pendaftaran sedang ditutup.";
    if (t.includes("provider is not enabled") || t.includes("unsupported provider")) return "Login Google belum diaktifkan di Supabase.";
    if (t.includes("invalid api key") || t.includes("no api key")) return "Konfigurasi Supabase salah (anon key tidak valid).";
    if (t.includes("same password") || t.includes("same_password")) return "Password baru harus berbeda dari yang lama.";
    return raw || "Terjadi kesalahan (" + status + ").";
  }

  async function gotrue(path, body, method, token) {
    let res;
    try {
      res = await fetch(BASE + "/auth/v1" + path, {
        method: method || "POST",
        headers: Object.assign(
          { "Content-Type": "application/json", apikey: cfg.anonKey },
          token ? { Authorization: "Bearer " + token } : {}
        ),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch { throw netErr(); }
    let j = {};
    try { j = await res.json(); } catch {}
    if (!res.ok) { const e = new Error(friendly(j, res.status)); e.status = res.status; throw e; }
    return j;
  }

  function setSession(j) {
    const exp = j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600);
    const u = j.user || (auth && auth.user) || {};
    auth = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: exp, user: { id: u.id, email: u.email } };
    store.set(K.auth, auth);
  }

  let refreshing = null;
  async function freshToken() {
    if (!auth) throw new Error("Belum masuk.");
    if (auth.expires_at - 60 > Date.now() / 1000) return auth.access_token;
    if (!refreshing) {
      refreshing = gotrue("/token?grant_type=refresh_token", { refresh_token: auth.refresh_token })
        .then(setSession)
        .finally(() => { refreshing = null; });
    }
    try { await refreshing; } catch (e) {
      if (e.status === 400 || e.status === 401 || e.status === 403) { auth = null; store.del(K.auth); showGate(); }
      throw e;
    }
    return auth.access_token;
  }

  async function rest(path, opt) {
    opt = opt || {};
    const t = await freshToken();
    let res;
    try {
      res = await fetch(BASE + "/rest/v1/" + path, {
        method: opt.method || "GET",
        headers: Object.assign(
          { apikey: cfg.anonKey, Authorization: "Bearer " + t, "Content-Type": "application/json" },
          opt.prefer ? { Prefer: opt.prefer } : {}
        ),
        body: opt.body ? JSON.stringify(opt.body) : undefined,
      });
    } catch { throw netErr(); }
    const txt = await res.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch {}
    if (!res.ok) {
      const m = j && (j.message || j.hint);
      throw new Error(/azura_chats/.test(String(m)) ? "Tabel belum dibuat. Jalankan supabase-setup.sql di Supabase." : m || "Sinkron gagal (" + res.status + ").");
    }
    return j;
  }

  // ---------- sinkron riwayat ----------
  const syncedMap = () => store.get(K.sync, {});
  function forSync(s) {
    return Object.assign({}, s, {
      messages: (s.messages || []).map((m) => {
        if (!m.media || !m.media.length) return m;
        const rest2 = Object.assign({}, m);
        delete rest2.media;
        rest2.text = (m.text ? m.text + "\n\n" : "") + "📎 (lampiran tidak ikut tersinkron)";
        return rest2;
      }),
    });
  }

  function setSyncText(t) { const el = $a("acc-sync"); if (el) el.textContent = t; }

  async function pull() {
    const rows = await rest("azura_chats?select=id,updated,data&order=updated.desc&limit=200");
    const sy = syncedMap();
    const remote = new Map((rows || []).map((r) => [String(r.id), r]));
    let changed = false, currentGone = false, currentNewer = false;

    // dari server -> lokal
    for (const [id, r] of remote) {
      const l = sessions.find((x) => String(x.id) === id);
      if (!l) {
        if (sy[id]) continue; // dulu sudah ada di sini lalu dihapus lokal; dihapus di server oleh push()
        const d = Object.assign({}, r.data, { id, updated: Number(r.updated) });
        sessions.push(d); changed = true;
      } else if (Number(r.updated) > Number(l.updated || 0)) {
        Object.assign(l, r.data, { id, updated: Number(r.updated) }); changed = true;
        if (String(currentId) === id) currentNewer = true;
      }
    }
    // dihapus di perangkat lain -> hapus lokal
    for (const l of [...sessions]) {
      const id = String(l.id);
      if (!remote.has(id) && sy[id]) {
        sessions = sessions.filter((x) => x !== l);
        dropMedia(l.messages); changed = true;
        if (String(currentId) === id) currentGone = true;
      }
    }
    if (changed) {
      sessions.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      saveSessions(); renderHistory();
      if (currentGone && !busy) { currentId = null; riwayat = []; showWelcome(); }
      else if (currentNewer && !busy) loadSession(currentId);
    }
    // tandai yang sama persis sebagai sudah tersinkron
    const ns = Object.assign({}, sy);
    for (const l of sessions) {
      const r = remote.get(String(l.id));
      if (r && Number(r.updated) === Number(l.updated)) ns[String(l.id)] = l.updated;
    }
    store.set(K.sync, ns);
  }

  async function push() {
    if (!auth || !ready) return;
    if (pushing) { pushAgain = true; return; }
    pushing = true; pushAgain = false;
    setSyncText("Menyinkronkan…");
    try {
      const sy = syncedMap();
      const snap = sessions.map((s) => ({ id: String(s.id), updated: s.updated, s }));
      const ids = new Set(snap.map((x) => x.id));
      const ups = snap.filter((x) => sy[x.id] !== x.updated);
      const dels = Object.keys(sy).filter((id) => !ids.has(id));
      const ns = Object.assign({}, sy);
      for (let i = 0; i < ups.length; i += 10) {
        const chunk = ups.slice(i, i + 10);
        await rest("azura_chats?on_conflict=user_id,id", {
          method: "POST",
          prefer: "resolution=merge-duplicates,return=minimal",
          body: chunk.map((x) => ({ user_id: auth.user.id, id: x.id, updated: x.updated, data: forSync(x.s) })),
        });
        chunk.forEach((x) => { ns[x.id] = x.updated; });
        store.set(K.sync, ns);
      }
      for (const id of dels) {
        await rest("azura_chats?id=eq." + encodeURIComponent(id), { method: "DELETE" });
        delete ns[id];
        store.set(K.sync, ns);
      }
      setSyncText("Tersinkron ✓");
    } catch (e) {
      setSyncText(e.message === netErr().message ? "Offline, disinkron nanti" : "Sinkron gagal: " + e.message);
    } finally {
      pushing = false;
      if (pushAgain) queuePush();
    }
  }

  function queuePush() {
    if (!ON || !auth) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, 2000);
  }

  async function firstSync() {
    ready = false;
    setSyncText("Menyinkronkan…");
    try { await pull(); } catch (e) {
      setSyncText(e.message === netErr().message ? "Offline, disinkron nanti" : "Sinkron gagal: " + e.message);
    }
    ready = true;
    await push();
  }

  // ---------- UI ----------
  function show(el, on) { if (el) el.hidden = !on; }
  function msg(text, ok) {
    const el = $a("auth-msg");
    if (!el) return;
    el.textContent = text || "";
    el.className = "auth-msg" + (ok ? " ok" : "");
    el.hidden = !text;
  }

  function renderMode() {
    const titles = { masuk: "Masuk ke Azura", daftar: "Buat akun Azura", lupa: "Lupa password", baru: "Atur password baru" };
    const subs = {
      masuk: "Riwayat chat-mu tersimpan di akun dan ikut ke HP lain.",
      daftar: "Daftar pakai email + password, atau langsung dengan Google.",
      lupa: "Kami kirim tautan untuk mengatur ulang password ke emailmu.",
      baru: "Masukkan password barumu (minimal 8 karakter).",
    };
    $a("auth-title").textContent = titles[mode];
    $a("auth-sub").textContent = subs[mode];
    show($a("auth-email-wrap"), mode !== "baru");
    show($a("auth-pass-wrap"), mode === "masuk" || mode === "daftar" || mode === "baru");
    show($a("auth-pass2-wrap"), mode === "daftar" || mode === "baru");
    show($a("auth-google"), mode === "masuk" || mode === "daftar");
    show($a("auth-or"), mode === "masuk" || mode === "daftar");
    show($a("auth-forgot"), mode === "masuk");
    show($a("auth-tabs"), mode === "masuk" || mode === "daftar");
    $a("auth-submit").textContent = { masuk: "Masuk", daftar: "Daftar", lupa: "Kirim tautan", baru: "Simpan password" }[mode];
    $a("auth-tab-masuk").classList.toggle("on", mode === "masuk");
    $a("auth-tab-daftar").classList.toggle("on", mode === "daftar");
    $a("auth-pass").autocomplete = mode === "masuk" ? "current-password" : "new-password";
    show($a("auth-back"), mode === "lupa");
    msg("");
  }

  function showGate() {
    if (!ON) return;
    mode = "masuk"; renderMode();
    show($a("auth"), true);
    document.body.classList.add("auth-open");
  }
  function hideGate() {
    show($a("auth"), false);
    document.body.classList.remove("auth-open");
    ["auth-pass", "auth-pass2"].forEach((id) => { $a(id).value = ""; });
  }

  function renderAccount() {
    const box = $a("account");
    if (!box) return;
    if (!ON || !auth) { box.hidden = true; return; }
    box.hidden = false;
    const email = (auth.user && auth.user.email) || "";
    $a("acc-avatar").textContent = (email[0] || "?").toUpperCase();
    $a("acc-email").textContent = email;
  }

  async function afterLogin() {
    // Jangan campur data pengguna lain yang tertinggal di perangkat ini.
    const owner = store.get(K.owner, null);
    if (owner && owner !== auth.user.id) await wipeLocal();
    store.set(K.owner, auth.user.id);
    hideGate(); renderAccount();
    firstSync();
  }

  async function wipeLocal() {
    try { (sessions || []).forEach((s) => dropMedia(s.messages)); } catch {}
    sessions = []; currentId = null; riwayat = [];
    [K.sync, "azura_sessions", "azura_current"].forEach((k) => store.del(k));
    try { showWelcome(); renderHistory(); } catch {}
  }

  async function submit(ev) {
    ev.preventDefault();
    if (!ON) return;
    const email = $a("auth-email").value.trim();
    const pass = $a("auth-pass").value;
    const pass2 = $a("auth-pass2").value;
    const btn = $a("auth-submit");
    const need = (c, t) => { if (!c) { msg(t); return false; } return true; };

    if (mode !== "baru" && !need(/^\S+@\S+\.\S+$/.test(email), "Masukkan email yang valid.")) return;
    if (mode === "masuk" && !need(pass.length > 0, "Masukkan password.")) return;
    if ((mode === "daftar" || mode === "baru") && !need(pass.length >= 8, "Password minimal 8 karakter.")) return;
    if ((mode === "daftar" || mode === "baru") && !need(pass === pass2, "Password dan ulangannya tidak sama.")) return;

    btn.disabled = true; msg("");
    try {
      if (mode === "masuk") {
        setSession(await gotrue("/token?grant_type=password", { email, password: pass }));
        await afterLogin();
      } else if (mode === "daftar") {
        const j = await gotrue("/signup", { email, password: pass });
        if (j.access_token) { setSession(j); await afterLogin(); }
        else { mode = "masuk"; renderMode(); msg("Akun dibuat. Cek emailmu untuk konfirmasi, lalu masuk.", true); }
      } else if (mode === "lupa") {
        await gotrue("/recover?redirect_to=" + encodeURIComponent(REDIRECT), { email });
        msg("Kalau emailnya terdaftar, tautan pengaturan ulang sudah dikirim. Cek kotak masukmu.", true);
      } else if (mode === "baru") {
        await gotrue("/user", { password: pass }, "PUT", auth.access_token);
        hideGate(); renderAccount(); toast("Password berhasil diganti.");
        firstSync();
      }
    } catch (e) { msg(e.message); }
    btn.disabled = false;
  }

  // ---------- Google (PKCE lewat browser sistem) ----------
  function b64url(buf) {
    let s = "";
    new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function googleLogin() {
    if (!ON) return;
    try {
      if (!window.crypto || !crypto.subtle) throw new Error("Perangkat ini tidak mendukung login Google.");
      const rnd = new Uint8Array(48);
      crypto.getRandomValues(rnd);
      const verifier = b64url(rnd);
      const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
      store.set(K.pkce, verifier);
      store.set(K.pending, Date.now());
      const url = BASE + "/auth/v1/authorize?provider=google"
        + "&redirect_to=" + encodeURIComponent(REDIRECT)
        + "&code_challenge=" + challenge + "&code_challenge_method=s256";
      msg("Membuka Google di browser…", true);
      await invoke("open_external", { url });
    } catch (e) { msg(String(e && e.message ? e.message : e)); }
  }

  async function handleCallback(urls) {
    const raw = (urls || []).find((u) => String(u).startsWith("azura://"));
    if (!raw || !ON) return;
    if (store.get(K.seen, "") === raw) return;
    store.set(K.seen, raw);
    store.del(K.pending);
    let u;
    try { u = new URL(raw); } catch { return; }
    const q = u.searchParams;
    const h = new URLSearchParams((u.hash || "").replace(/^#/, ""));
    const err = q.get("error_description") || h.get("error_description");
    if (err) { show($a("auth"), true); msg(err.replace(/\+/g, " ")); return; }
    show($a("auth"), true);
    msg("Menyelesaikan login…", true);
    try {
      if (q.get("code")) {
        const verifier = store.get(K.pkce, "");
        store.del(K.pkce);
        setSession(await gotrue("/token?grant_type=pkce", { auth_code: q.get("code"), code_verifier: verifier }));
        await afterLogin();
      } else if (h.get("access_token")) {
        const token = h.get("access_token");
        const user = await gotrue("/user", null, "GET", token);
        setSession({ access_token: token, refresh_token: h.get("refresh_token"), expires_at: Number(h.get("expires_at")) || undefined, expires_in: Number(h.get("expires_in")) || undefined, user });
        if (h.get("type") === "recovery") {
          mode = "baru"; renderMode(); show($a("auth"), true);
          document.body.classList.add("auth-open");
          renderAccount();
        } else await afterLogin();
      }
    } catch (e) { msg(e.message); }
  }

  // Saat kembali dari browser: ambil alamat balasan secara aktif, jangan hanya menunggu event.
  async function checkPending() {
    const t = store.get(K.pending, 0);
    if (!t || Date.now() - t > 10 * 60 * 1000) return;
    let url = null, err = "";
    try { url = await invoke("auth_initial_url"); } catch (e) { err = String(e); }
    if (url && url !== store.get(K.seen, "")) { handleCallback([url]); return; }
    await new Promise((r) => setTimeout(r, 1500));
    if (!store.get(K.pending, 0)) return; // sudah diproses lewat event
    show($a("auth"), true);
    msg("Belum menerima balasan dari browser. Coba lagi. (diagnostik: event=" + evCount
      + ", alamat=" + (url ? "sudah dipakai" : "kosong") + (err ? ", perintah=" + err : "")
      + (listenErr ? ", listen=" + listenErr : "") + ")");
  }

  // ---------- keluar ----------
  let logoutArmed = false;
  async function logout() {
    const btn = $a("acc-logout");
    if (!logoutArmed) {
      logoutArmed = true; btn.textContent = "Yakin keluar?";
      setTimeout(() => { logoutArmed = false; btn.textContent = "Keluar"; }, 3500);
      return;
    }
    logoutArmed = false; btn.textContent = "Keluar";
    clearTimeout(pushTimer);
    ready = true;
    try { await push(); } catch {}
    try { if (auth) await gotrue("/logout", null, "POST", auth.access_token); } catch {}
    auth = null; store.del(K.auth); store.del(K.owner);
    await wipeLocal();
    renderAccount(); showGate();
  }

  // ---------- mulai ----------
  function bind() {
    $a("auth-form").addEventListener("submit", submit);
    $a("auth-google").addEventListener("click", googleLogin);
    $a("auth-tab-masuk").addEventListener("click", () => { mode = "masuk"; renderMode(); });
    $a("auth-tab-daftar").addEventListener("click", () => { mode = "daftar"; renderMode(); });
    $a("auth-forgot").addEventListener("click", () => { mode = "lupa"; renderMode(); });
    $a("auth-back").addEventListener("click", () => { mode = "masuk"; renderMode(); });
    $a("auth-eye").addEventListener("click", () => {
      const t = $a("auth-pass").type === "password" ? "text" : "password";
      $a("auth-pass").type = t; $a("auth-pass2").type = t;
      $a("auth-eye").textContent = t === "password" ? "Tampilkan" : "Sembunyikan";
    });
    $a("acc-logout").addEventListener("click", logout);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkPending();
      if (document.visibilityState === "visible" && auth && ready) pull().then(push).catch(() => {});
    });
    window.addEventListener("focus", checkPending);
  }

  async function start() {
    if (!ON) return;
    bind();
    const ev = window.__TAURI__ && window.__TAURI__.event;
    if (ev && ev.listen) {
      ev.listen("auth-callback", (e) => { evCount++; handleCallback(e.payload); })
        .catch((err) => { listenErr = String(err); });
    } else listenErr = "API event tidak tersedia";
    try {
      const first = await invoke("auth_initial_url");
      if (first) handleCallback([first]);
    } catch {}

    if (!auth) { showGate(); return; }
    renderAccount();
    // Pakai sesi tersimpan; perbarui token di latar belakang.
    freshToken().catch(() => {});
    const owner = store.get(K.owner, null);
    if (owner && auth.user && owner !== auth.user.id) await wipeLocal();
    store.set(K.owner, auth.user.id);
    firstSync();
  }

  window.AzuraAuth = { queuePush, enabled: ON };
  start();
})();
