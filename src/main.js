const { invoke } = window.__TAURI__.core;
const $ = (id) => document.getElementById(id);

const MODEL = "gemini-3.5-flash-lite";

const SYSTEM =
  "Kamu adalah Azura AI, asisten kecerdasan buatan yang cerdas, ramah, dan berwawasan luas " +
  "(sains, teknologi, hukum, bisnis, budaya, kesehatan umum, pemrograman, dan lainnya). Jawab " +
  "dalam bahasa yang dipakai pengguna, jelas dan terstruktur. Jika tidak yakin, katakan terus " +
  "terang dan jangan mengarang. Untuk topik medis, hukum, atau keuangan, beri informasi umum " +
  "dan sarankan konsultasi ke profesional.";

let sessions = JSON.parse(localStorage.getItem("azura_sessions") || "[]");
let currentId = null;
let riwayat = [];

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

/* ===== Tema Gelap & Terang ===== */
function getInitialTheme() {
  const saved = localStorage.getItem("theme");
  if (saved === "dark" || saved === "light") return saved;
  return "dark";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  const btn = $("theme-toggle");
  btn.textContent = theme === "dark" ? "☀️" : "🌙";
  btn.title = theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap";
}

applyTheme(getInitialTheme());

$("theme-toggle").addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
});

/* ===== Sidebar Drawer ===== */
function openSidebar() {
  $("sidebar").classList.add("open");
  $("backdrop").hidden = false;
}

function closeSidebar() {
  $("sidebar").classList.remove("open");
  $("backdrop").hidden = true;
}

$("open-sidebar").addEventListener("click", openSidebar);
$("close-sidebar").addEventListener("click", closeSidebar);
$("backdrop").addEventListener("click", closeSidebar);

/* ===== Riwayat Sesi ===== */
function saveSessions() {
  localStorage.setItem("azura_sessions", JSON.stringify(sessions.slice(0, 30)));
}

function renderHistory() {
  const list = $("history-list");
  list.innerHTML = "";
  for (const s of sessions) {
    const item = document.createElement("div");
    item.className = "history-item" + (s.id === currentId ? " active" : "");

    const dot = document.createElement("span");
    dot.className = "history-dot";

    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = s.title;

    const del = document.createElement("button");
    del.className = "history-del";
    del.type = "button";
    del.textContent = "✕";
    del.title = "Hapus";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      sessions = sessions.filter((x) => x.id !== s.id);
      saveSessions();
      if (currentId === s.id) startNewChat();
      else renderHistory();
    });

    item.append(dot, title, del);
    item.addEventListener("click", () => loadSession(s.id));
    list.appendChild(item);
  }
}

function loadSession(id) {
  const s = sessions.find((x) => x.id === id);
  if (!s) return;
  currentId = s.id;
  riwayat = [...s.messages];
  $("chat-inner").innerHTML = "";
  for (const m of riwayat) {
    tambah(m.role === "user" ? "user" : "model", m.text);
  }
  renderHistory();
  closeSidebar();
}

function syncCurrentSession() {
  if (riwayat.length === 0) return;
  const firstUser = riwayat.find((m) => m.role === "user");
  const title = firstUser ? firstUser.text.slice(0, 42) : "Percakapan";
  if (!currentId) {
    currentId = Date.now().toString();
    sessions.unshift({ id: currentId, title, messages: [...riwayat] });
  } else {
    const idx = sessions.findIndex((x) => x.id === currentId);
    if (idx >= 0) sessions[idx].messages = [...riwayat];
  }
  saveSessions();
  renderHistory();
}

/* ===== Layar Pembuka Azura AI ===== */
function showWelcome() {
  $("chat-inner").innerHTML = `
    <div class="welcome">
      <div class="welcome-orb">
        <img src="logo.png" alt="Logo Azura AI" />
      </div>
      <h2 class="welcome-title">Azura AI telah hadir</h2>
      <p class="welcome-sub">Tampilan baru, responsif, dan siap mewujudkan ide terbaik Anda.</p>
      <div class="quick-chips">
        <button type="button" class="quick-chip" data-q="Bantu buat ide konten menarik hari ini">Ide konten</button>
        <button type="button" class="quick-chip" data-q="Jelaskan konsep AI secara sederhana">Belajar AI</button>
        <button type="button" class="quick-chip" data-q="Buatkan ringkasan berita teknologi terbaru">Berita teknologi</button>
      </div>
    </div>
  `;
  document.querySelectorAll(".quick-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("input").value = btn.dataset.q;
      $("form").requestSubmit();
    });
  });
}

function startNewChat() {
  currentId = null;
  riwayat = [];
  showWelcome();
  renderHistory();
  closeSidebar();
  $("input").focus();
}

showWelcome();
renderHistory();

/* ===== Markdown & Rendering ===== */
const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function md(s) {
  const blocks = [];
  let text = esc(s).replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, code) => {
    const idx = blocks.length;
    blocks.push(`<pre><code>${code.trimEnd()}</code></pre>`);
    return `\u0000BLOCK${idx}\u0000`;
  });

  text = text
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$|[.,!?])/g, "$1<em>$2</em>");

  const lines = text.split("\n");
  const out = [];
  let inList = false;

  for (const line of lines) {
    const li = line.match(/^\s*[-*]\s+(.+)$/);
    if (li) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${li[1]}</li>`);
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (/^<(h[1-3]|pre)/.test(line) || /^\u0000BLOCK\d+\u0000$/.test(line.trim())) {
        out.push(line);
      } else if (line.trim() === "") {
        out.push("");
      } else {
        out.push(`<p>${line}</p>`);
      }
    }
  }
  if (inList) out.push("</ul>");

  return out
    .join("\n")
    .replace(/\u0000BLOCK(\d+)\u0000/g, (_, i) => blocks[Number(i)]);
}

function scrollToBottom() {
  const chat = $("chat");
  chat.scrollTop = chat.scrollHeight;
}

function tambah(cls, teks, isLoading = false) {
  const welcome = document.querySelector(".welcome");
  if (welcome) welcome.remove();
  const d = document.createElement("div");
  d.className = "msg " + cls;
  if (isLoading) {
    d.innerHTML = '<div class="typing" aria-label="Mengetik"><span></span><span></span><span></span></div>';
  } else if (cls === "user" || cls === "err") {
    d.textContent = teks;
  } else {
    d.innerHTML = md(teks);
  }
  $("chat-inner").appendChild(d);
  scrollToBottom();
  return d;
}

/* ===== Auto-resize Textarea ===== */
function resizeInput() {
  const el = $("input");
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 140) + "px";
}

$("input").addEventListener("input", resizeInput);

/* ===== Form Submit & Chat ===== */
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = $("input").value.trim();
  if (!teks) return;

  $("input").value = "";
  resizeInput();

  tambah("user", teks);
  riwayat.push({ role: "user", text: teks });
  const tunggu = tambah("model", "", true);
  $("kirim").disabled = true;

  try {
    const jawab = await invoke("tanya_ai", {
      model: MODEL,
      system: SYSTEM,
      cari: $("cari").checked,
      pesan: riwayat,
    });
    riwayat.push({ role: "model", text: jawab });
    tunggu.innerHTML = md(jawab);
    syncCurrentSession();
  } catch (err) {
    riwayat.pop();
    tunggu.remove();
    tambah("err", "⚠ " + err);
  } finally {
    $("kirim").disabled = false;
    scrollToBottom();
    $("input").focus();
  }
});

$("input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    $("form").requestSubmit();
  }
});

$("reset").addEventListener("click", startNewChat);
$("new-chat-side").addEventListener("click", startNewChat);
