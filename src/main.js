const { invoke } = window.__TAURI__.core;
const $ = (id) => document.getElementById(id);

const MODEL = "gemini-3.5-flash-lite";

const SYSTEM =
  "Kamu adalah Azura AI, asisten kecerdasan buatan yang cerdas, ramah, dan berwawasan luas " +
  "(sains, teknologi, hukum, bisnis, budaya, kesehatan umum, pemrograman, dan lainnya). Jawab " +
  "dalam bahasa yang dipakai pengguna, jelas dan terstruktur. Jika tidak yakin, katakan terus " +
  "terang dan jangan mengarang. Untuk topik medis, hukum, atau keuangan, beri informasi umum " +
  "dan sarankan konsultasi ke profesional.";

const SUGGESTIONS = [
  { icon: "i-bulb", title: "Ide kreatif", sub: "Brainstorm konten & proyek", q: "Bantu saya brainstorming 5 ide konten menarik untuk media sosial minggu ini" },
  { icon: "i-code", title: "Bantu coding", sub: "Tulis & perbaiki kode", q: "Jelaskan perbedaan async/await dan Promise di JavaScript beserta contohnya" },
  { icon: "i-pen", title: "Tulis & ringkas", sub: "Email, esai, laporan", q: "Bantu saya menulis email profesional untuk meminta jadwal rapat dengan klien" },
  { icon: "i-news", title: "Info terbaru", sub: "Ringkasan topik terkini", q: "Jelaskan tren teknologi AI yang paling penting saat ini dalam beberapa poin" },
];

let sessions = [];
try { sessions = JSON.parse(localStorage.getItem("azura_sessions") || "[]"); } catch { sessions = []; }
let currentId = null;
let riwayat = [];
let busy = false;

/* ===== Safe-area fallback untuk Android WebView ===== */
(function applyAndroidSafeArea() {
  if (!/Android/i.test(navigator.userAgent)) return;
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;";
  document.body.appendChild(probe);
  const topInset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  if (topInset < 8) {
    document.documentElement.style.setProperty("--safe-top", "32px");
    document.documentElement.style.setProperty("--safe-bottom", "14px");
  }
})();

/* ===== Tema (gelap / terang, transisi halus) ===== */
const root = document.documentElement;
const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function applyTheme(theme, persist = true) {
  root.setAttribute("data-theme", theme);
  if (persist) { try { localStorage.setItem("theme", theme); } catch {} }
  $("theme-toggle").title = theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap";
}

function savedTheme() {
  try { const t = localStorage.getItem("theme"); return t === "light" || t === "dark" ? t : null; } catch { return null; }
}

applyTheme(savedTheme() || (mqDark.matches ? "dark" : "light"), false);
if (mqDark.addEventListener) {
  mqDark.addEventListener("change", (e) => { if (!savedTheme()) applyTheme(e.matches ? "dark" : "light", false); });
}

$("theme-toggle").addEventListener("click", () => {
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  const change = () => applyTheme(next);
  if (document.startViewTransition && !reduceMotion()) {
    const r = $("theme-toggle").getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(change);
    t.ready
      .then(() => root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(.22,.8,.24,1)", pseudoElement: "::view-transition-new(root)" }
      ))
      .catch(() => {});
  } else {
    root.classList.add("theme-anim");
    change();
    setTimeout(() => root.classList.remove("theme-anim"), 650);
  }
});

/* ===== Sidebar ===== */
function openSidebar() { $("sidebar").classList.add("open"); $("backdrop").classList.add("show"); }
function closeSidebar() { $("sidebar").classList.remove("open"); $("backdrop").classList.remove("show"); }
$("open-sidebar").addEventListener("click", openSidebar);
$("close-sidebar").addEventListener("click", closeSidebar);
$("backdrop").addEventListener("click", closeSidebar);

/* ===== Utilitas ===== */
const icon = (id) => `<svg><use href="#${id}"/></svg>`;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

function flash(btn, label) {
  const old = btn.innerHTML;
  btn.innerHTML = icon("i-copy") + label;
  setTimeout(() => { btn.innerHTML = old; }, 1500);
}

/* ===== Markdown ringan (aman: semua teks di-escape lebih dulu) ===== */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(s) {
  const codes = [];
  s = s.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(`<code>${c}</code>`); return `\u0000C${codes.length - 1}\u0000`; });
  s = s
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>");
  return s.replace(/\u0000C(\d+)\u0000/g, (_, i) => codes[Number(i)]);
}

function md(src) {
  const blocks = [];
  const text = esc(src).replace(/```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g, (_, lang, code) => {
    blocks.push(
      `<div class="codeblock"><div class="codebar"><span>${lang || "kode"}</span>` +
      `<button type="button" data-copy>${icon("i-copy")}Salin</button></div>` +
      `<pre><code>${code.replace(/\n+$/, "")}</code></pre></div>`
    );
    return `\u0000B${blocks.length - 1}\u0000`;
  });

  const out = [];
  let list = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const openList = (t) => { if (list !== t) { closeList(); out.push(`<${t}>`); list = t; } };

  for (const line of text.split("\n")) {
    let m;
    if (/^\u0000B\d+\u0000$/.test(line.trim())) { closeList(); out.push(line.trim()); }
    else if ((m = line.match(/^(#{1,3})\s+(.+)$/))) { closeList(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { closeList(); out.push("<hr>"); }
    else if ((m = line.match(/^&gt;\s?(.*)$/))) { closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); }
    else if ((m = line.match(/^\s*[-*•]\s+(.+)$/))) { openList("ul"); out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^\s*\d+[.)]\s+(.+)$/))) { openList("ol"); out.push(`<li>${inline(m[1])}</li>`); }
    else if (line.trim() === "") { closeList(); }
    else { closeList(); out.push(`<p>${inline(line)}</p>`); }
  }
  closeList();
  return out.join("\n").replace(/\u0000B(\d+)\u0000/g, (_, i) => blocks[Number(i)]);
}

/* ===== Render pesan ===== */
function scrollToBottom() { const c = $("chat"); c.scrollTop = c.scrollHeight; }

function removeWelcome() { const w = document.querySelector(".welcome"); if (w) w.remove(); }

function addUser(text) {
  removeWelcome();
  const d = document.createElement("div");
  d.className = "msg user";
  const b = document.createElement("div");
  b.className = "bubble";
  b.textContent = text;
  d.appendChild(b);
  $("chat-inner").appendChild(d);
  scrollToBottom();
}

function addModel(loading = false) {
  removeWelcome();
  const d = document.createElement("div");
  d.className = "msg model";
  d.innerHTML = '<img class="avatar" src="logo.png" alt="" />';
  const c = document.createElement("div");
  c.className = "content";
  if (loading) c.innerHTML = '<div class="typing" aria-label="Mengetik"><span></span><span></span><span></span></div>';
  d.appendChild(c);
  $("chat-inner").appendChild(d);
  scrollToBottom();
  return c;
}

function fillModel(el, text, animate = true) {
  el.innerHTML = md(text);
  if (animate) {
    [...el.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 14)));
    el.classList.add("reveal");
  }
  const actions = document.createElement("div");
  actions.className = "msg-actions";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.innerHTML = icon("i-copy") + "Salin";
  btn.addEventListener("click", async () => flash(btn, (await copyText(text)) ? "Tersalin" : "Gagal"));
  actions.appendChild(btn);
  el.appendChild(actions);
}

function addError(text) {
  const d = document.createElement("div");
  d.className = "msg err";
  const b = document.createElement("div");
  b.className = "bubble";
  b.textContent = "⚠ " + text;
  d.appendChild(b);
  $("chat-inner").appendChild(d);
  scrollToBottom();
}

$("chat-inner").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-copy]");
  if (!btn) return;
  const code = btn.closest(".codeblock").querySelector("code").textContent;
  flash(btn, (await copyText(code)) ? "Tersalin" : "Gagal");
});

/* ===== Layar sambutan ===== */
function showWelcome() {
  $("chat-inner").innerHTML = `
    <div class="welcome">
      <div class="welcome-orb"><img src="logo.png" alt="Azura AI" /></div>
      <h2 class="welcome-title">Halo, saya <span>Azura AI</span></h2>
      <p class="welcome-sub">Asisten cerdas berwawasan luas. Tanyakan apa saja, dari ide kreatif dan kode hingga informasi terbaru.</p>
      <div class="quick-grid">
        ${SUGGESTIONS.map((s, i) => `
          <button type="button" class="quick-chip" style="--i:${i}" data-q="${s.q}">
            ${icon(s.icon)}<span><b>${s.title}</b><small>${s.sub}</small></span>
          </button>`).join("")}
      </div>
    </div>`;
  document.querySelectorAll(".quick-chip").forEach((btn) =>
    btn.addEventListener("click", () => { $("input").value = btn.dataset.q; $("form").requestSubmit(); })
  );
}

/* ===== Riwayat sesi ===== */
const MAX_SESSIONS = 100;
let filterText = "";
let confirmClear = false;
sessions.forEach((s) => { if (!s.updated) s.updated = Number(s.id) || Date.now(); });

function saveSessions() {
  try {
    localStorage.setItem("azura_sessions", JSON.stringify(sessions.slice(0, MAX_SESSIONS)));
    localStorage.setItem("azura_current", currentId || "");
  } catch {}
}

function groupLabel(ts) {
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = startOfDay(new Date());
  const day = 86400000;
  if (ts >= today) return "Hari ini";
  if (ts >= today - day) return "Kemarin";
  if (ts >= today - 7 * day) return "7 hari terakhir";
  return "Lebih lama";
}

function renameSession(s, titleEl) {
  const input = document.createElement("input");
  input.className = "history-rename";
  input.value = s.title;
  input.maxLength = 60;
  titleEl.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const v = input.value.trim();
    if (save && v) { s.title = v; saveSessions(); }
    renderHistory();
  };
  input.addEventListener("click", (e) => e.stopPropagation());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") finish(true);
    else if (e.key === "Escape") finish(false);
  });
  input.addEventListener("blur", () => finish(true));
}

function actionBtn(iconId, label, extra, handler) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "history-act " + extra;
  b.title = label;
  b.setAttribute("aria-label", label);
  b.innerHTML = icon(iconId);
  b.addEventListener("click", (e) => { e.stopPropagation(); handler(); });
  return b;
}

function renderHistory() {
  const list = $("history-list");
  list.innerHTML = "";
  const q = filterText.trim().toLowerCase();
  const shown = [...sessions]
    .sort((x, y) => y.updated - x.updated)
    .filter((s) => !q || s.title.toLowerCase().includes(q) || s.messages.some((m) => m.text.toLowerCase().includes(q)));

  if (shown.length === 0) {
    list.innerHTML = `<div class="history-empty">${sessions.length ? "Tidak ada hasil." : "Belum ada percakapan."}</div>`;
    return;
  }
  let lastGroup = "";
  for (const s of shown) {
    const g = groupLabel(s.updated);
    if (g !== lastGroup) {
      const gl = document.createElement("div");
      gl.className = "history-group";
      gl.textContent = g;
      list.appendChild(gl);
      lastGroup = g;
    }
    const item = document.createElement("div");
    item.className = "history-item" + (s.id === currentId ? " active" : "");
    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = s.title;
    title.title = s.title;
    item.append(
      title,
      actionBtn("i-pen", "Ubah nama", "", () => renameSession(s, title)),
      actionBtn("i-trash", "Hapus percakapan", "danger", () => {
        sessions = sessions.filter((x) => x.id !== s.id);
        if (currentId === s.id) { currentId = null; riwayat = []; showWelcome(); }
        saveSessions();
        renderHistory();
      })
    );
    item.addEventListener("click", () => loadSession(s.id));
    list.appendChild(item);
  }
}

function loadSession(id) {
  const s = sessions.find((x) => x.id === id);
  if (!s || busy) return;
  currentId = s.id;
  riwayat = [...s.messages];
  $("chat-inner").innerHTML = "";
  for (const m of riwayat) {
    if (m.role === "user") addUser(m.text);
    else fillModel(addModel(), m.text, false);
  }
  saveSessions();
  renderHistory();
  closeSidebar();
  scrollToBottom();
}

function syncCurrentSession() {
  if (riwayat.length === 0) return;
  const now = Date.now();
  const existing = currentId && sessions.find((x) => x.id === currentId);
  if (existing) {
    existing.messages = [...riwayat];
    existing.updated = now;
  } else {
    const firstUser = riwayat.find((m) => m.role === "user");
    const title = (firstUser ? firstUser.text : "Percakapan").replace(/\s+/g, " ").slice(0, 42);
    currentId = now.toString();
    sessions.unshift({ id: currentId, title, updated: now, messages: [...riwayat] });
  }
  saveSessions();
  renderHistory();
}

function startNewChat() {
  if (busy) return;
  currentId = null;
  riwayat = [];
  showWelcome();
  saveSessions();
  renderHistory();
  closeSidebar();
  $("input").focus();
}

$("history-search").addEventListener("input", (e) => { filterText = e.target.value; renderHistory(); });

$("clear-all").addEventListener("click", () => {
  const btn = $("clear-all");
  if (sessions.length === 0) return;
  if (!confirmClear) {
    confirmClear = true;
    btn.textContent = "Yakin hapus?";
    setTimeout(() => { confirmClear = false; btn.textContent = "Hapus semua"; }, 3000);
    return;
  }
  confirmClear = false;
  btn.textContent = "Hapus semua";
  sessions = [];
  currentId = null;
  riwayat = [];
  showWelcome();
  saveSessions();
  renderHistory();
});

/* ===== Pesan error ramah ===== */
function friendlyError(err) {
  const s = String(err);
  if (/quota|429|rate.?limit|exceeded/i.test(s)) return "Kuota API habis atau terlalu banyak permintaan. Coba lagi beberapa saat lagi.";
  if (/api key|api_key|permission|unauthenticated|403|401/i.test(s)) return "API key tidak valid atau tidak punya izin. Periksa api-key.txt, lalu build ulang.";
  if (/belum dipasang/i.test(s)) return s;
  if (/gagal terhubung|dns|network|connect|timed out/i.test(s)) return "Tidak dapat terhubung ke internet. Periksa koneksi Anda.";
  if (/not found|404|model/i.test(s)) return "Model tidak ditemukan. Periksa nilai MODEL di src/main.js.";
  return s;
}

/* ===== Input & kirim ===== */
function resizeInput() {
  const el = $("input");
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 160) + "px";
}
$("input").addEventListener("input", resizeInput);

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = $("input").value.trim();
  if (!teks || busy) return;

  busy = true;
  $("input").value = "";
  resizeInput();
  addUser(teks);
  riwayat.push({ role: "user", text: teks });
  const tunggu = addModel(true);
  $("kirim").disabled = true;

  try {
    const jawab = await invoke("tanya_ai", {
      model: MODEL,
      system: SYSTEM,
      pesan: riwayat,
    });
    riwayat.push({ role: "model", text: jawab });
    fillModel(tunggu, jawab);
    syncCurrentSession();
  } catch (err) {
    riwayat.pop();
    tunggu.closest(".msg").remove();
    addError(friendlyError(err));
  } finally {
    busy = false;
    $("kirim").disabled = false;
    scrollToBottom();
    $("input").focus();
  }
});

$("input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("form").requestSubmit();
  }
});
$("reset").addEventListener("click", startNewChat);
$("new-chat-side").addEventListener("click", startNewChat);

(function init() {
  let last = "";
  try { last = localStorage.getItem("azura_current") || ""; } catch {}
  if (last && sessions.some((s) => s.id === last)) loadSession(last);
  else showWelcome();
  renderHistory();
})();
