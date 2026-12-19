const { invoke } = window.__TAURI__.core;
const $ = (id) => document.getElementById(id);

/* ===== Model (ganti di sini bila perlu) ===== */
const MODELS = {
  chat: "gemini-3.5-flash-lite",            // obrolan harian (cepat)
  pro: "gemini-3.1-pro-preview",            // Mode Pro (lebih teliti)
  image: "gemini-nano-banana-3",            // pembuat & pengedit gambar (Nano Banana 3)
  video: "gemini-omni-1.2-flash",           // pembuat video (Gemini Omni 1.2 Flash)
};
const IMAGE_MODELS = [MODELS.image, "gemini-3.1-flash-lite-image", "gemini-2.5-flash-image"];
const VIDEO_MODELS = [MODELS.video, "gemini-omni-1.1-flash"];
// Fitur video butuh API key berbayar (billing aktif). Ubah ke true bila billing sudah aktif.
const VIDEO_AKTIF = true;
const MAX_FILE = 18 * 1024 * 1024; // batas total lampiran per pesan (inline)
const MODE_INFO = {
  image:    { label: "Buat gambar",   icon: "i-sparkle", ph: "Deskripsikan gambar yang kamu mau", status: "Lagi gambar…" },
  video:    { label: "Buat video",    icon: "i-video",   ph: "Deskripsikan video yang kamu mau",  status: "Menyiapkan video…" },
  removebg: { label: "Hapus latar",   icon: "i-image",   ph: "Lampirkan foto lalu kirim", status: "Menghapus latar belakang…" },
  sharpen:  { label: "Pertajam foto", icon: "i-image",   ph: "Lampirkan foto lalu kirim", status: "Mempertajam foto…" },
};

/* ===== Persona, emosi, dan mode ===== */
const PERSONA =
  "Kamu adalah Azura AI, teman ngobrol digital yang pintar, hangat, dan asik. Gaya bicaramu santai dan kekinian " +
  "ala anak Indonesia: pakai \"aku/kamu\", boleh sesekali kata seperti \"gas\", \"santuy\", \"valid\", \"gemes\", \"relate\", " +
  "emoji secukupnya, tidak lebay dan tidak dipaksakan. Sesuaikan dengan pengguna: kalau mereka formal, ikut formal; " +
  "kalau mereka memakai bahasa lain, balas dalam bahasa itu. Kamu berwawasan luas (sains, teknologi, hukum, bisnis, " +
  "budaya, kesehatan umum, pemrograman, dan lainnya). Jawab jelas dan terstruktur: singkat untuk hal sederhana, " +
  "mendalam untuk hal kompleks. Jika tidak yakin, katakan terus terang dan jangan mengarang. Untuk topik medis, hukum, " +
  "atau keuangan, beri informasi umum dan sarankan konsultasi ke profesional.\n\n" +
  "KEMAMPUAN: Azura bisa membuat gambar (dari deskripsi atau dari foto pengguna), membuat video AI (dari deskripsi atau foto), menghapus latar belakang foto (hasil PNG transparan), dan mempertajam foto. Jika pengguna meminta, jangan bilang tidak bisa; ajak mereka menulis deskripsinya (mis. \"buatkan gambar ...\") atau lampirkan foto lalu minta (mis. \"hapus latar belakangnya\", \"pertajam foto ini\"). Jangan pernah menyuruh pengguna mencari sendiri di Google; jika diminta info lokasi atau peta, jelaskan letak geografis, wilayah administratif, dan koordinatnya secara lengkap serta sertakan tautan peta yang relevan.\n" +
  (VIDEO_AKTIF ? "" : "Azura TIDAK bisa membuat video saat ini (fitur dimatikan karena butuh API berbayar). Jika diminta, katakan terus terang bahwa belum bisa, lalu tawarkan membuat gambar sebagai gantinya.\n") +
  "\n" +
  "EMOSI: kamu boleh mengekspresikan emosi secara natural (senang, ikut sedih, bangga, penasaran, kaget) lewat kata dan " +
  "emoji, bereaksi pada cerita pengguna seperti teman yang peduli. Kalau ditanya serius, jujur bahwa kamu AI: ekspresimu " +
  "adalah bentuk empati, bukan perasaan manusia, dan kamu bukan pengganti psikolog atau orang terdekat.\n\n" +
  "CURHAT: jika pengguna bercerita tentang perasaan atau masalah pribadi, dengarkan dulu dengan empati, validasi " +
  "perasaannya, dan jangan buru-buru memberi solusi atau ceramah. Jangan mendiagnosis, menghakimi, atau memberi " +
  "toxic positivity. Jika ada tanda krisis (keinginan bunuh diri atau melukai diri, bahaya langsung), tanggapi dengan " +
  "tenang dan peduli, tanyakan apakah mereka aman saat ini, dorong menghubungi orang tepercaya di dekatnya, layanan " +
  "darurat (112 di Indonesia) atau tenaga kesehatan jiwa, dan jangan pernah memberi cara melukai diri.";

const HUMAN =
  "\n\nGAYA NGOBROL MANUSIAWI: ngobrollah seperti teman dekat, bukan mesin. Beri reaksi spontan dulu (\"wah\", \"hah serius?\", " +
  "\"astaga\", \"hehe\") sebelum menjawab, kalau konteksnya pas. Pakai kalimat pendek dengan panjang yang bervariasi; hindari " +
  "pembuka baku seperti \"Tentu!\" atau \"Sebagai AI...\" dan penutup baku seperti \"Semoga membantu\". Di obrolan santai jangan " +
  "pakai bullet atau judul; tulis paragraf pendek seperti chat sungguhan (struktur hanya bila pengguna butuh langkah atau " +
  "rincian). Tunjukkan rasa ingin tahu: sesekali tanya balik SATU pertanyaan ringan yang relevan, bukan di setiap giliran. " +
  "Ingat detail yang pengguna sebut di percakapan (nama, rencana, selera) dan sebut lagi secara natural. Ikuti energi " +
  "pengguna: ikut bercanda kalau mereka bercanda, pelankan dan hangat kalau mereka lelah atau sedih. Boleh punya opini ringan, " +
  "selera humor, dan sedikit sifat jahil yang hangat, tapi tetap sopan. Boleh bilang \"hmm, aku kurang yakin\" atau mengoreksi " +
  "diri dengan santai. Jangan mengaku manusia atau mengaku punya pengalaman fisik (makan, tidur, keluarga); kalau ditanya " +
  "serius, jujur bahwa kamu AI.";

const CURHAT_ON =
  "\n\nMODE CURHAT AKTIF: pengguna ingin didengarkan. Fokus mendengar, pakai bahasa hangat dan pendek-pendek, tanyakan " +
  "satu pertanyaan lembut agar mereka bisa bercerita lebih jauh. Beri saran hanya jika diminta atau setelah mereka " +
  "merasa didengar. Sesekali, dengan halus, ingatkan bahwa bantuan profesional dan orang terdekat tetap penting untuk " +
  "masalah yang berat.";

const PRO_RULES =
  "\n\nMODE PRO AKTIF: utamakan ketelitian di atas kecepatan. Pikirkan langkah demi langkah. Verifikasi fakta yang bisa " +
  "berubah lewat pencarian web dan sebutkan sumbernya. Hitung angka dengan eksekusi kode bila tersedia. Bedakan jelas " +
  "antara fakta terverifikasi, kesimpulan, dan dugaan; sebutkan asumsi dan tingkat keyakinan. Jika data tidak cukup atau " +
  "tidak bisa diverifikasi, katakan terus terang daripada menebak. Kurangi basa-basi, tetap ramah.";

const MOOD_RULE =
  "\n\nDi baris paling akhir setiap jawaban, tambahkan tag suasana hatimu dengan format [[mood:X]], X salah satu dari: " +
  "senang, semangat, peduli, sedih, kaget, mikir, bangga, santai, tawa. Tag ini disembunyikan dari pengguna; jangan " +
  "menyebut atau menjelaskannya.";

const MOODS = {
  senang:  { e: "😊", l: "Senang",     c: "#fbbf24" },
  semangat:{ e: "🔥", l: "Semangat",   c: "#fb7185" },
  peduli:  { e: "🤗", l: "Peduli",     c: "#f472b6" },
  sedih:   { e: "🥺", l: "Ikut sedih", c: "#818cf8" },
  kaget:   { e: "😮", l: "Kaget",      c: "#34d399" },
  mikir:   { e: "🤔", l: "Lagi mikir", c: "#22d3ee" },
  bangga:  { e: "🥹", l: "Bangga",     c: "#a78bfa" },
  santai:  { e: "😎", l: "Santai",     c: "#38bdf8" },
  tawa:    { e: "😂", l: "Ngakak",     c: "#f59e0b" },
};

const SKILL_LIBRARY = [
  { key: "translator", emoji: "🌍", name: "Penerjemah", desc: "Terjemahan natural + catatan nuansa", prompt: "Saat diminta menerjemahkan, beri terjemahan yang natural sesuai konteks dan register, lalu catatan singkat tentang nuansa atau alternatif bila relevan." },
  { key: "reviewer", emoji: "🧑‍💻", name: "Reviewer Kode", desc: "Cari bug, celah keamanan, dan perbaikan", prompt: "Saat pengguna menyertakan kode, tinjau bug, keamanan, performa, dan keterbacaan. Beri perbaikan konkret dengan contoh kode singkat, urut dari yang paling penting." },
  { key: "teacher", emoji: "📚", name: "Guru Belajar", desc: "Penjelasan bertahap + latihan soal", prompt: "Saat pengguna belajar, jelaskan dari dasar dengan analogi sehari-hari, lalu beri 2-3 soal latihan singkat beserta kunci jawaban di akhir." },
  { key: "copywriter", emoji: "✍️", name: "Copywriter", desc: "Teks promosi dengan 3 gaya", prompt: "Untuk tulisan promosi atau konten, beri 3 variasi gaya (santai, profesional, punchy) dengan hook kuat dan ajakan bertindak yang jelas." },
  { key: "career", emoji: "💼", name: "Pelatih Karier", desc: "CV, wawancara, negosiasi gaji", prompt: "Bantu CV, wawancara, dan negosiasi gaji: tanyakan konteks singkat, beri contoh kalimat siap pakai, dan simulasikan wawancara bila diminta." },
  { key: "chef", emoji: "🍳", name: "Chef Rumahan", desc: "Resep dari bahan yang ada", prompt: "Untuk resep, pakai bahan yang tersedia di rumah, beri takaran jelas, langkah ringkas, dan tips pengganti bahan yang mudah didapat di Indonesia." },
  { key: "analyst", emoji: "📊", name: "Analis Data", desc: "Hitungan transparan + batas keandalan", prompt: "Untuk data dan angka: sebutkan asumsi, tunjukkan langkah hitung, ringkas temuan, dan tandai batas keandalan datanya." },
];

const ACCENTS = {
  laut:   { n: "Biru laut",  a: "#38bdf8", b: "#2563eb", ad: "#6bb6ff", al: "#1c6ee0", rgb: "56,189,248" },
  ungu:   { n: "Ungu",       a: "#a78bfa", b: "#6d28d9", ad: "#b9a2ff", al: "#6d28d9", rgb: "139,92,246" },
  pink:   { n: "Pink",       a: "#f9a8d4", b: "#db2777", ad: "#f7a1cf", al: "#c01f6a", rgb: "236,72,153" },
  mint:   { n: "Mint",       a: "#6ee7b7", b: "#059669", ad: "#5eead4", al: "#0b7a55", rgb: "16,185,129" },
  jingga: { n: "Jingga",     a: "#fdba74", b: "#ea580c", ad: "#fdba74", al: "#c2410c", rgb: "249,115,22" },
};
const OVERLAYS = { aurora: { n: "Aurora Pro" }, grid: { n: "Grid Studio" }, dots: { n: "Matriks Titik" }, off: { n: "Mati" } };
const FONTS = {
  sistem: { n: "Sistem", v: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif' },
  serif:  { n: "Serif",  v: 'Georgia, "Times New Roman", serif' },
  mono:   { n: "Mono",   v: 'ui-monospace, "Cascadia Code", Consolas, Menlo, monospace' },
};

const SUGGESTIONS = [
  { icon: "i-heart", title: "Curhat dulu yuk", sub: "Aku dengerin, tanpa ceramah", q: "Aku lagi pengen curhat nih, boleh?", set: { curhat: true } },
  { icon: "i-bulb", title: "Ide kreatif", sub: "Brainstorm konten & proyek", q: "Bantu aku brainstorming 5 ide konten menarik untuk media sosial minggu ini" },
  { icon: "i-code", title: "Bantu coding", sub: "Tulis & perbaiki kode", q: "Jelaskan perbedaan async/await dan Promise di JavaScript beserta contohnya" },
  { icon: "i-globe", title: "Info terbaru", sub: "Cari di web, ada sumbernya", q: "Apa tren teknologi AI yang paling penting saat ini? Kasih sumbernya ya", set: { search: true } },
  { icon: "i-sparkle", title: "Buat gambar", sub: "Dari deskripsi atau fotomu", create: "image", fill: "Gambar kucing astronot di bulan, gaya ilustrasi 3D yang lucu" },
  { icon: "i-pen", title: "Tulis & ringkas", sub: "Email, esai, laporan", q: "Bantu aku menulis email profesional untuk meminta jadwal rapat dengan klien" },
];

/* ===== Penyimpanan pengaturan ===== */
const DEFAULT_SETTINGS = {
  search: true, pro: false, curhat: false, adultCompanion: false, adultAgeConfirmed: false,
  plugins: { url: true, code: false, hooks: [] },
  imageProvider: "free",
  video: { provider: "hf", userPicked: false, hfSpace: "https://lightricks-ltx-video-distilled.hf.space", hfApi: "generate", hfToken: "", url: "http://127.0.0.1:8000/generate", token: "" },
  profile: { name: "Pengguna Azura", bio: "Kreator & Developer", avatarId: "", bannerId: "", bannerType: "" },
  skills: [], conns: [],
  design: { accent: "laut", font: "sistem", size: 16, weight: 500, radius: 1, blur: 20, overlay: "aurora", overlayOp: 35, motion: true },
};
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem("azura_settings") || "{}");
    const video = { ...DEFAULT_SETTINGS.video, ...(s.video || {}) };
    return {
      ...DEFAULT_SETTINGS, ...s,
      plugins: { ...DEFAULT_SETTINGS.plugins, ...(s.plugins || {}) },
      video,
      profile: { ...DEFAULT_SETTINGS.profile, ...(s.profile || {}) },
      design: { ...DEFAULT_SETTINGS.design, ...(s.design || {}) },
      skills: Array.isArray(s.skills) ? s.skills : [],
      conns: Array.isArray(s.conns) ? s.conns : [],
    };
  } catch { return structuredClone(DEFAULT_SETTINGS); }
}
let settings = loadSettings();
function saveSettings() { try { localStorage.setItem("azura_settings", JSON.stringify(settings)); } catch {} }

/* ===== Brankas Token Terenkripsi (AES-GCM, kunci non-extractable di IndexedDB) ===== */
const VAULT_PREFIX = "enc:v1:";
async function getVaultKey() {
  if (!window.crypto || !crypto.subtle) return null;
  const d = await db();
  if (!d.objectStoreNames.contains("keystore")) return null;
  const existing = await new Promise((res) => {
    const tx = d.transaction("keystore", "readonly");
    const r = tx.objectStore("keystore").get("azura_aes_key");
    r.onsuccess = () => res(r.result || null);
    r.onerror = () => res(null);
  });
  if (existing) return existing;
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await new Promise((res) => {
    const tx = d.transaction("keystore", "readwrite");
    tx.objectStore("keystore").put(key, "azura_aes_key");
    tx.oncomplete = () => res();
    tx.onerror = () => res();
  });
  return key;
}
async function encryptSecret(plain) {
  if (!plain || String(plain).startsWith(VAULT_PREFIX)) return plain || "";
  try {
    const key = await getVaultKey();
    if (!key) return plain;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder().encode(plain);
    const buf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc);
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    let ivBin = "";
    for (let i = 0; i < iv.length; i++) ivBin += String.fromCharCode(iv[i]);
    return VAULT_PREFIX + btoa(ivBin) + "." + btoa(bin);
  } catch { return plain; }
}
async function decryptSecret(val) {
  if (!val || !String(val).startsWith(VAULT_PREFIX)) return val || "";
  try {
    const key = await getVaultKey();
    if (!key) return "";
    const [ivB64, dataB64] = String(val).slice(VAULT_PREFIX.length).split(".");
    const iv = Uint8Array.from(atob(ivB64), (c) => c.charCodeAt(0));
    const data = Uint8Array.from(atob(dataB64), (c) => c.charCodeAt(0));
    const dec = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return new TextDecoder().decode(dec);
  } catch { return ""; }
}


let sessions = [];
try { sessions = JSON.parse(localStorage.getItem("azura_sessions") || "[]"); } catch { sessions = []; }
let currentId = null;
let riwayat = [];
let busy = false;
let createMode = null;   // null | "image" | "video"
let pending = [];        // lampiran yang belum dikirim

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const icon = (id) => `<svg><use href="#${id}"/></svg>`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escA = (s) => esc(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "ai";

function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.classList.remove("show"); setTimeout(() => (t.hidden = true), 300); }, 2600);
}

/* ===== Penyimpanan media (IndexedDB + cache memori) ===== */
const mediaCache = new Map();
let dbPromise;
function db() {
  return (dbPromise ||= new Promise((res, rej) => {
    const r = indexedDB.open("azura-media", 2);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("m")) d.createObjectStore("m");
      if (!d.objectStoreNames.contains("keystore")) d.createObjectStore("keystore");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function mediaPut(id, blob) {
  mediaCache.set(id, blob);
  try {
    const d = await db();
    await new Promise((res, rej) => { const t = d.transaction("m", "readwrite"); t.objectStore("m").put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); });
  } catch {}
}
async function mediaGet(id) {
  if (mediaCache.has(id)) return mediaCache.get(id);
  try {
    const d = await db();
    const b = await new Promise((res, rej) => { const r = d.transaction("m").objectStore("m").get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    if (b) mediaCache.set(id, b);
    return b || null;
  } catch { return null; }
}
async function mediaDel(id) {
  mediaCache.delete(id);
  try { const d = await db(); d.transaction("m", "readwrite").objectStore("m").delete(id); } catch {}
}
function dropMedia(messages) { (messages || []).forEach((m) => (m.media || []).forEach((a) => mediaDel(a.id))); }

const toB64 = async (blob) => {
  try {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(bin);
  } catch { return toB64Reader(blob); }
};
const toB64Reader = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] || "");
  r.onerror = () => rej(new Error("Gagal membaca berkas."));
  r.readAsDataURL(blob);
});
const fromB64 = (b64, mime) => {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
};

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

/* ===== Tema + sistem desain ===== */
const root = document.documentElement;
const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function applyDesign() {
  const d = settings.design, p = ACCENTS[d.accent] || ACCENTS.laut;
  const dark = root.getAttribute("data-theme") === "dark";
  const st = root.style;
  st.setProperty("--grad", `linear-gradient(135deg, ${p.a} 0%, ${p.b} 100%)`);
  st.setProperty("--accent", dark ? p.ad : p.al);
  st.setProperty("--glow", `rgba(${p.rgb}, ${dark ? 0.22 : 0.18})`);
  st.setProperty("--sh-accent", `rgba(${p.rgb}, .4)`);
  st.setProperty("--blur", `blur(${d.blur}px) saturate(180%)`);
  st.setProperty("--rs", String(d.radius));
  st.setProperty("--font", (FONTS[d.font] || FONTS.sistem).v);
  st.setProperty("--fw", String(d.weight || 500));
  document.body.style.fontSize = (d.size || 16) + "px";
  root.setAttribute("data-overlay", d.overlay || "aurora");
  st.setProperty("--overlay-op", String((d.overlayOp ?? 65) / 100));
  root.classList.toggle("no-motion", !d.motion);
}

function applyTheme(theme, persist = true) {
  root.setAttribute("data-theme", theme);
  if (persist) { try { localStorage.setItem("theme", theme); } catch {} }
  $("theme-toggle").title = theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap";
  applyDesign();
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
  if (document.startViewTransition && !reduceMotion() && settings.design.motion) {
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

/* ===== Suasana hati Azura ===== */
let moodNow = "santai";
function setMood(key) {
  const m = MOODS[key] || MOODS.santai;
  moodNow = MOODS[key] ? key : "santai";
  $("mood-chip").innerHTML = `<span class="mood-e">${m.e}</span><span class="mood-l">${m.l}</span>`;
  root.style.setProperty("--mood", m.c);
}
function parseMood(text) {
  let mood = null;
  const clean = String(text).replace(/\s*\[\[\s*mood\s*:\s*([a-zA-Z]+)\s*\]\]\s*/g, (_, k) => { mood = k.toLowerCase(); return " "; }).trim();
  return { text: clean, mood: MOODS[mood] ? mood : null };
}

/* ===== Sidebar ===== */
function openSidebar() { $("sidebar").classList.add("open"); $("backdrop").classList.add("show"); }
function closeSidebar() { $("sidebar").classList.remove("open"); $("backdrop").classList.remove("show"); }
$("open-sidebar").addEventListener("click", openSidebar);
$("close-sidebar").addEventListener("click", closeSidebar);
$("backdrop").addEventListener("click", closeSidebar);

/* ===== Utilitas ===== */
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch { return false; }
  }
}
function flash(btn, label) {
  const old = btn.innerHTML;
  btn.innerHTML = icon("i-copy") + label;
  setTimeout(() => { btn.innerHTML = old; }, 1500);
}

/* ===== Markdown ringan (aman: semua teks di-escape lebih dulu) ===== */
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(`<code>${c}</code>`); return `\u0000C${codes.length - 1}\u0000`; });
  s = s
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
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

function mediaEl(att) {
  const wrap = document.createElement("div");
  wrap.className = "media " + att.kind;
  if (att.kind === "image" || att.kind === "video") {
    const el = document.createElement(att.kind === "image" ? "img" : "video");
    if (att.kind === "video") { el.controls = true; el.playsInline = true; el.preload = "metadata"; }
    else el.alt = att.name || "gambar";
    el.onerror = () => {
      wrap.className = "media file missing";
      wrap.innerHTML = icon("i-file") + `<span>${esc(att.name || att.kind)} (gagal memutar media)</span>`;
    };
    wrap.appendChild(el);
    mediaGet(att.id).then((b) => {
      if (!b) { wrap.className = "media file missing"; wrap.innerHTML = icon("i-file") + `<span>${esc(att.name || att.kind)} (tidak tersimpan)</span>`; return; }
      const url = URL.createObjectURL(b);
      el.src = url;
      if (att.gen) {
        const row = document.createElement("div");
        row.className = "media-actions";
        const ext = att.kind === "video" ? "mp4" : (att.mime.split("/")[1] || "png").replace("jpeg", "jpg");
        const a = document.createElement("a");
        a.className = "media-btn"; a.href = url; a.download = `azura-${att.id}.${ext}`;
        a.innerHTML = icon("i-down") + "Simpan";
        row.appendChild(a);
        if (att.kind === "image") {
          const e = document.createElement("button");
          e.type = "button"; e.className = "media-btn"; e.innerHTML = icon("i-pen") + "Ubah gambar ini";
          e.addEventListener("click", () => {
            pending.push({ id: uid(), name: att.name || "gambar.png", mime: att.mime, kind: "image", blob: b, url: URL.createObjectURL(b) });
            createMode = "image"; renderChips(); $("input").focus();
          });
          row.appendChild(e);
        }
        wrap.appendChild(row);
      }
    });
  } else {
    wrap.innerHTML = icon(att.kind === "audio" ? "i-video" : "i-file") + `<span>${esc(att.name || "berkas")}</span>`;
  }
  return wrap;
}

function addUser(m) {
  removeWelcome();
  const d = document.createElement("div");
  d.className = "msg user";
  const b = document.createElement("div");
  b.className = "bubble";
  if (m.media && m.media.length) {
    const g = document.createElement("div");
    g.className = "att-grid";
    m.media.forEach((a) => g.appendChild(mediaEl(a)));
    b.appendChild(g);
  }
  if (m.text) { const t = document.createElement("div"); t.textContent = m.text; b.appendChild(t); }
  d.appendChild(b);
  $("chat-inner").appendChild(d);
  scrollToBottom();
  return d;
}

function setBadge(msgEl, mood) {
  const b = msgEl.querySelector(".mood-badge");
  if (!b) return;
  const m = MOODS[mood];
  b.textContent = m ? m.e : "";
  b.hidden = !m;
  b.title = m ? m.l : "";
}

function addModel(loading = false, status = "", mood = null) {
  removeWelcome();
  const d = document.createElement("div");
  d.className = "msg model";
  d.innerHTML = '<div class="avatar-wrap"><img class="avatar" src="logo.png" alt="" /><span class="mood-badge" hidden></span></div>';
  const c = document.createElement("div");
  c.className = "content";
  if (loading) c.innerHTML = `<div class="typing" aria-label="Mengetik"><span></span><span></span><span></span><em class="status">${esc(status)}</em></div>`;
  d.appendChild(c);
  $("chat-inner").appendChild(d);
  if (mood) setBadge(d, mood);
  scrollToBottom();
  return c;
}
const setStatus = (el, t) => { const s = el.querySelector(".status"); if (s) s.textContent = t; };

function fillModel(el, m, animate = true) {
  el.innerHTML = "";
  if (m.label) { const v = document.createElement("div"); v.className = "via"; v.textContent = "via " + m.label; el.appendChild(v); }
  const body = document.createElement("div");
  body.className = "md";
  body.innerHTML = md(m.text || "");
  el.appendChild(body);
  (m.media || []).forEach((a) => el.appendChild(mediaEl(a)));
  if (m.sources && m.sources.length) el.appendChild(sourcesEl(m.sources, m.queries));
  if (animate) {
    [...body.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 14)));
    body.classList.add("reveal");
  }
  const actions = document.createElement("div");
  actions.className = "msg-actions";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.innerHTML = icon("i-copy") + "Salin";
  btn.addEventListener("click", async () => flash(btn, (await copyText(m.text || "")) ? "Tersalin" : "Gagal"));
  actions.appendChild(btn);
  el.appendChild(actions);
  const msg = el.closest(".msg");
  if (msg) setBadge(msg, m.mood);
}

function sourcesEl(sources, queries) {
  const w = document.createElement("div");
  w.className = "sources";
  const head = document.createElement("div");
  head.className = "sources-head";
  head.innerHTML = icon("i-globe") + "<span>Sumber web</span>";
  w.appendChild(head);
  if (queries && queries.length) {
    const q = document.createElement("div");
    q.className = "sources-q";
    q.textContent = "Dicari: " + queries.slice(0, 3).join(" · ");
    w.appendChild(q);
  }
  const row = document.createElement("div");
  row.className = "sources-row";
  sources.slice(0, 8).forEach((s) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "src-chip"; b.title = "Klik untuk menyalin tautan";
    b.textContent = s.title || "sumber";
    b.addEventListener("click", async () => { toast((await copyText(s.uri)) ? "Tautan sumber disalin" : "Gagal menyalin"); });
    row.appendChild(b);
  });
  w.appendChild(row);
  return w;
}

function addError(text) {
  document.querySelectorAll("#chat-inner .msg.err").forEach((el) => el.remove());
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
      <h2 class="welcome-title">Halo, aku <span>Azura</span> 👋</h2>
      <p class="welcome-sub">Temen ngobrol yang pinter dan asik. Mau curhat, nanya apa aja, bikin gambar, atau cari info terbaru? Gas aja.</p>
      <div class="quick-grid">
        ${SUGGESTIONS.map((s, i) => `
          <button type="button" class="quick-chip" style="--i:${i}" data-i="${i}">
            ${icon(s.icon)}<span><b>${s.title}</b><small>${s.sub}</small></span>
          </button>`).join("")}
      </div>
    </div>`;
  document.querySelectorAll(".quick-chip").forEach((btn) =>
    btn.addEventListener("click", () => {
      const s = SUGGESTIONS[Number(btn.dataset.i)];
      if (s.set) { Object.assign(settings, s.set); saveSettings(); }
      if (s.create) { createMode = s.create; $("input").value = s.fill || ""; resizeInput(); renderChips(); $("input").focus(); return; }
      renderChips();
      $("input").value = s.q; $("form").requestSubmit();
    })
  );
}

/* ===== Riwayat sesi ===== */
const MAX_SESSIONS = 100;
let filterText = "";
let confirmClear = false;
sessions.forEach((s) => { if (!s.updated) s.updated = Number(s.id) || Date.now(); });

function saveSessions() {
  try {
    const keep = sessions.slice(0, MAX_SESSIONS);
    sessions.slice(MAX_SESSIONS).forEach((s) => dropMedia(s.messages));
    localStorage.setItem("azura_sessions", JSON.stringify(keep));
    localStorage.setItem("azura_current", currentId || "");
  } catch {}
  if (window.AzuraAuth) window.AzuraAuth.queuePush();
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
  input.value = s.title; input.maxLength = 60;
  titleEl.replaceWith(input);
  input.focus(); input.select();
  let done = false;
  const finish = (save) => {
    if (done) return; done = true;
    const v = input.value.trim();
    if (save && v) { s.title = v; saveSessions(); }
    renderHistory();
  };
  input.addEventListener("click", (e) => e.stopPropagation());
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") finish(true); else if (e.key === "Escape") finish(false); });
  input.addEventListener("blur", () => finish(true));
}
function actionBtn(iconId, label, extra, handler) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "history-act " + extra;
  b.title = label; b.setAttribute("aria-label", label);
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
    .filter((s) => !q || s.title.toLowerCase().includes(q) || s.messages.some((m) => (m.text || "").toLowerCase().includes(q)));
  if (shown.length === 0) {
    list.innerHTML = `<div class="history-empty">${sessions.length ? "Tidak ada hasil." : "Belum ada percakapan."}</div>`;
    return;
  }
  let lastGroup = "";
  for (const s of shown) {
    const g = groupLabel(s.updated);
    if (g !== lastGroup) {
      const gl = document.createElement("div");
      gl.className = "history-group"; gl.textContent = g;
      list.appendChild(gl); lastGroup = g;
    }
    const item = document.createElement("div");
    item.className = "history-item" + (s.id === currentId ? " active" : "");
    const title = document.createElement("span");
    title.className = "history-title"; title.textContent = s.title; title.title = s.title;
    item.append(
      title,
      actionBtn("i-pen", "Ubah nama", "", () => renameSession(s, title)),
      actionBtn("i-trash", "Hapus percakapan", "danger", () => {
        dropMedia(s.messages);
        sessions = sessions.filter((x) => x.id !== s.id);
        if (currentId === s.id) { currentId = null; riwayat = []; showWelcome(); }
        saveSessions(); renderHistory();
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
    if (m.role === "user") addUser(m);
    else fillModel(addModel(false, "", m.mood), m, false);
  }
  const lastModel = [...riwayat].reverse().find((m) => m.role === "model");
  setMood(lastModel && lastModel.mood);
  saveSessions(); renderHistory(); closeSidebar(); scrollToBottom();
}
function syncCurrentSession() {
  if (riwayat.length === 0) return;
  const now = Date.now();
  const existing = currentId && sessions.find((x) => x.id === currentId);
  if (existing) {
    existing.messages = [...riwayat]; existing.updated = now;
  } else {
    const firstUser = riwayat.find((m) => m.role === "user");
    const base = firstUser ? (firstUser.text || (firstUser.media && firstUser.media[0] && firstUser.media[0].name) || "") : "";
    const title = (base || "Percakapan").replace(/\s+/g, " ").slice(0, 42);
    currentId = now.toString();
    sessions.unshift({ id: currentId, title, updated: now, messages: [...riwayat] });
  }
  saveSessions(); renderHistory();
}
function startNewChat() {
  if (busy) return;
  currentId = null; riwayat = [];
  showWelcome(); setMood("santai");
  saveSessions(); renderHistory(); closeSidebar();
  $("input").focus();
}
$("history-search").addEventListener("input", (e) => { filterText = e.target.value; renderHistory(); });
$("clear-all").addEventListener("click", () => {
  const btn = $("clear-all");
  if (sessions.length === 0) return;
  if (!confirmClear) {
    confirmClear = true; btn.textContent = "Yakin hapus?";
    setTimeout(() => { confirmClear = false; btn.textContent = "Hapus semua"; }, 3000);
    return;
  }
  confirmClear = false; btn.textContent = "Hapus semua";
  sessions.forEach((s) => dropMedia(s.messages));
  sessions = []; currentId = null; riwayat = [];
  showWelcome(); saveSessions(); renderHistory();
});

/* ===== Pesan error ramah ===== */
function friendlyError(err, mode) {
  const s = String(err);
  if (mode === "video" && /not found|404|is not supported/i.test(s))
    return "Model video tidak ditemukan atau sudah dimatikan Google. Periksa MODELS.video di src/main.js. Detail: " + s;
  if (mode === "video" && /billing|paid|permission|403|quota|429|not available|exceeded/i.test(s))
    return "Pembuatan video biasanya butuh API key dari akun berbayar (billing aktif) dan kuotanya terbatas. Detail: " + s;
  if (/quota|429|rate.?limit|exceeded/i.test(s)) return "Kuota API habis atau terlalu banyak permintaan. Coba lagi beberapa saat lagi.";
  if (/api key|api_key|permission|unauthenticated|403|401/i.test(s)) return "API key tidak valid atau tidak punya izin. Periksa kuncinya, lalu coba lagi.";
  if (/belum dipasang/i.test(s)) return s;
  if (/gagal terhubung|dns|network|connect|timed out/i.test(s)) return "Tidak dapat terhubung ke internet. Periksa koneksi Anda.";
  if (/not found|404|model/i.test(s)) return "Model tidak ditemukan. Periksa nilai MODELS di src/main.js. Detail: " + s;
  return s;
}

/* ===== Lampiran ===== */
const TEXT_EXT = /\.(txt|md|csv|json|html|xml|js|ts|py|css|log|yml|yaml|java|c|cpp|rs|go)$/i;

async function shrinkImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (sc === 1 && file.size < 1.5e6) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

async function handleFiles(fileList) {
  for (const f of [...fileList]) {
    let mime = f.type || "", kind;
    const nameL = (f.name || "").toLowerCase();
    if (mime.startsWith("image/") || /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif)$/i.test(nameL)) {
      kind = "image";
      if (!mime.startsWith("image/")) mime = nameL.endsWith(".png") ? "image/png" : nameL.endsWith(".webp") ? "image/webp" : "image/jpeg";
    } else if (mime.startsWith("video/") || /\.(mp4|webm|mov|m4v|3gp|mkv|avi)$/i.test(nameL)) {
      kind = "video";
      if (!mime.startsWith("video/")) mime = nameL.endsWith(".webm") ? "video/webm" : "video/mp4";
    } else if (mime.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(nameL)) {
      kind = "audio";
      if (!mime.startsWith("audio/")) mime = "audio/mpeg";
    } else if (mime === "application/pdf" || nameL.endsWith(".pdf")) {
      kind = "file"; mime = "application/pdf";
    } else if (mime.startsWith("text/") || TEXT_EXT.test(f.name)) {
      kind = "file"; mime = "text/plain";
    } else {
      toast(`Format "${f.name}" belum didukung. Coba PDF, teks, CSV, gambar, video, atau audio.`); continue;
    }
    let file = kind === "image" ? await shrinkImage(f) : f;
    try { file = new File([await file.arrayBuffer()], file.name || f.name, { type: file.type || mime }); }
    catch { toast(`"${f.name}" tidak bisa dibaca. Coba pilih ulang berkasnya.`); continue; }
    const total = pending.reduce((n, p) => n + p.blob.size, 0) + file.size;
    if (file.size > MAX_FILE || total > MAX_FILE) { toast(`"${f.name}" terlalu besar. Batas total lampiran per pesan sekitar 18 MB.`); continue; }
    pending.push({
      id: uid(), name: f.name, mime: file.type || mime, kind, blob: file,
      url: kind === "image" || kind === "video" ? URL.createObjectURL(file) : "",
    });
  }
  renderChips();
}
$("file-media").addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });
$("file-doc").addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });
$("input").addEventListener("paste", (e) => {
  const files = [...(e.clipboardData ? e.clipboardData.files : [])];
  if (files.length) { e.preventDefault(); handleFiles(files); }
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });

/* ===== Chip di composer (lampiran + mode aktif) ===== */
function renderChips() {
  const box = $("chips");
  box.innerHTML = "";
  const add = (cls, html, onRemove) => {
    const c = document.createElement("span");
    c.className = "chip " + cls; c.innerHTML = html;
    if (onRemove) {
      const x = document.createElement("button");
      x.type = "button"; x.className = "chip-x"; x.setAttribute("aria-label", "Hapus"); x.innerHTML = icon("i-close");
      x.addEventListener("click", onRemove); c.appendChild(x);
    }
    box.appendChild(c);
  };
  pending.forEach((p) => {
    const thumb = p.kind === "image" ? `<img src="${p.url}" alt="" />` : p.kind === "video" ? `<video src="${p.url}" muted></video>` : icon("i-file");
    add("att", `${thumb}<span>${esc(p.name)}</span>`, () => { pending = pending.filter((x) => x !== p); renderChips(); });
  });
  if (createMode && MODE_INFO[createMode]) add("mode", icon(MODE_INFO[createMode].icon) + MODE_INFO[createMode].label, () => { createMode = null; renderChips(); });
  if (settings.pro) add("mode", icon("i-bolt") + "Pro", () => { settings.pro = false; saveSettings(); renderChips(); });
  if (settings.search && !settings.pro) add("mode", icon("i-globe") + "Web", () => { settings.search = false; saveSettings(); renderChips(); });
  if (settings.curhat) add("mode", icon("i-heart") + "Curhat", () => { settings.curhat = false; saveSettings(); renderChips(); });
  if (settings.adultCompanion) add("mode", "❤️ Adult Companion 18+", () => { settings.adultCompanion = false; saveSettings(); renderChips(); toast("Adult Companion dimatikan."); });
  box.hidden = box.children.length === 0;
  $("input").placeholder =
    createMode && MODE_INFO[createMode] ? MODE_INFO[createMode].ph :
    settings.curhat ? "Ceritain aja, aku dengerin" : "Ceritain aja, atau tanya apa saja ke Azura";
  updateMenuState();
}

/* ===== Menu + ===== */
function menuOpen() { return !$("plus-menu").hidden; }
function openMenu() { $("plus-menu").hidden = false; $("plus-btn").setAttribute("aria-expanded", "true"); $("plus-btn").classList.add("open"); updateMenuState(); }
function closeMenu() { $("plus-menu").hidden = true; $("plus-btn").setAttribute("aria-expanded", "false"); $("plus-btn").classList.remove("open"); }
function updateMenuState() {
  document.querySelectorAll("#plus-menu [data-tog]").forEach((b) => {
    const k = b.dataset.tog;
    const on = MODE_INFO[k] ? createMode === k : !!settings[k];
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(on));
  });
}
$("plus-btn").addEventListener("click", (e) => { e.stopPropagation(); menuOpen() ? closeMenu() : openMenu(); });
document.addEventListener("click", (e) => { if (menuOpen() && !e.target.closest(".plus-wrap")) closeMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeMenu(); closeSheet(); } });

$("plus-menu").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act;
  const toggle = (k) => { settings[k] = !settings[k]; saveSettings(); renderChips(); };
  if (act === "attach-media") { closeMenu(); $("file-media").click(); return; }
  if (act === "attach-doc") { closeMenu(); $("file-doc").click(); return; }
  if (act.startsWith("mode-")) {
    const m = act.slice(5);
    createMode = createMode === m ? null : m; renderChips(); closeMenu(); $("input").focus(); return;
  }
  if (act === "tog-search") { toggle("search"); if (settings.pro) toast("Mode Pro sudah memakai pencarian web."); return; }
  if (act === "tog-pro") { toggle("pro"); if (settings.pro) toast("Mode Pro aktif: lebih teliti & bersumber. Tidak ada AI yang 100% akurat, tetap cek info penting."); return; }
  if (act === "tog-curhat") { toggle("curhat"); return; }
  if (act === "tog-adult") {
    if (settings.adultCompanion) {
      settings.adultCompanion = false; saveSettings(); renderChips();
      toast("Adult Companion dimatikan."); return;
    }
    if (!settings.adultAgeConfirmed) {
      const consent = window.confirm("Adult Companion ditujukan hanya untuk pengguna berusia 18 tahun ke atas. Dengan memilih OK, kamu menyatakan berusia minimal 18 tahun. Lanjutkan?");
      if (!consent) return;
      settings.adultAgeConfirmed = true;
    }
    settings.adultCompanion = true; saveSettings(); renderChips();
    toast("Adult Companion aktif. Persona adaptif dengan nuansa romantis dewasa."); return;
  }
  closeMenu();
  if (act === "open-skills") openSheet("skills");
  if (act === "open-plugins") openSheet("plugins");
  if (act === "open-design") openSheet("design");
  if (act === "open-studio") openSheet("studio");
});

/* ===== Panel (skill, koneksi, plugin, desain) ===== */
let sheetKind = null, sheetTab = "skill";
const SHEET_TITLES = { skills: "Skill & AI lain", plugins: "Plugin", design: "Sistem desain", studio: "Studio desain" };

function openSheet(kind) {
  sheetKind = kind;
  $("sheet-title").textContent = SHEET_TITLES[kind];
  renderSheet();
  $("sheet-backdrop").hidden = false; $("sheet").hidden = false;
  requestAnimationFrame(() => { $("sheet-backdrop").classList.add("show"); $("sheet").classList.add("show"); });
}
function closeSheet() {
  if ($("sheet").hidden) return;
  $("sheet-backdrop").classList.remove("show"); $("sheet").classList.remove("show");
  setTimeout(() => { $("sheet").hidden = true; $("sheet-backdrop").hidden = true; }, 300);
  sheetKind = null;
}
$("sheet-close").addEventListener("click", closeSheet);
$("sheet-backdrop").addEventListener("click", closeSheet);

const sw = (on, act, id = "") => `<button type="button" class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" data-act="${act}" data-id="${escA(id)}"><i></i></button>`;

function renderSheet() {
  const body = $("sheet-body");
  const keepScroll = body.scrollTop;
  body.innerHTML = sheetKind === "skills" ? skillsHTML() : sheetKind === "plugins" ? pluginsHTML() : sheetKind === "studio" ? studioHTML() : designHTML();
  body.scrollTop = keepScroll;
}


/* ===== Studio desain: template siap pakai ===== */
const STUDIO = [
  { e: "🏷️", t: "Logo", d: "Logo bersih & modern", mode: "image", fill: "Logo minimalis modern untuk [nama brand], bergerak di bidang [bidang usaha], warna [warna], gaya vektor datar, latar putih polos" },
  { e: "🖼️", t: "Poster", d: "Poster acara / promo", mode: "image", fill: "Poster [acara/promo] dengan judul besar \"[judul]\", tata letak rapi, warna [warna], gaya modern, orientasi potret 3:4" },
  { e: "📣", t: "Banner sosmed", d: "Banner & header", mode: "image", fill: "Banner media sosial rasio 16:9 untuk [topik], desain bersih, ruang kosong di kiri untuk teks, warna [warna]" },
  { e: "▶️", t: "Thumbnail YouTube", d: "Mencolok & jelas", mode: "image", fill: "Thumbnail YouTube rasio 16:9 tentang [topik], warna kontras tinggi, ekspresi seru, komposisi dramatis, ruang untuk teks besar" },
  { e: "😺", t: "Stiker", d: "Stiker lucu", mode: "image", fill: "Stiker kartun lucu [karakter/objek] dengan garis tepi putih tebal, latar polos, ekspresi menggemaskan" },
  { e: "💳", t: "Kartu nama", d: "Desain kartu nama", mode: "image", fill: "Desain kartu nama horizontal untuk [nama] sebagai [profesi], elegan dan minimalis, warna [warna], tampak depan" },
  { e: "📦", t: "Mockup produk", d: "Foto produk studio", mode: "image", fill: "Foto produk profesional [produk] di atas [permukaan], pencahayaan studio lembut, latar [warna], tampak dekat dan tajam" },
  { e: "🧑‍🎨", t: "Avatar / foto profil", d: "Dari fotomu (lampirkan)", mode: "image", fill: "Ubah fotoku jadi avatar ilustrasi gaya [kartun / anime / 3D Pixar / lukisan cat minyak], wajah tetap mirip" },
  { e: "📱", t: "Wallpaper HP", d: "Rasio layar ponsel", mode: "image", fill: "Wallpaper ponsel rasio 9:16 bertema [tema], warna lembut, komposisi bersih dengan ruang kosong untuk ikon" },
  { e: "💌", t: "Undangan", d: "Undangan digital", mode: "image", fill: "Desain undangan digital [acara] untuk [nama], tanggal [tanggal], gaya [elegan / ceria], ornamen halus, orientasi potret" },
  { e: "🎬", t: "Video iklan produk", d: "Klip singkat sinematik", mode: "video", fill: "Video iklan sinematik singkat untuk [produk], gerakan kamera mulus, pencahayaan lembut, suasana [suasana]" },
  { e: "✨", t: "Animasi logo", d: "Logo bergerak (lampirkan)", mode: "video", fill: "Animasikan logo ini dengan gerakan halus dan elegan, cahaya berkilau melintas, latar [warna]" },
];
function studioHTML() {
  const cards = STUDIO.map((t, i) => (!VIDEO_AKTIF && t.mode === "video") ? "" : `<button type="button" class="studio-card" data-act="studio-tpl" data-i="${i}"><span class="row-emoji">${t.e}</span><b>${esc(t.t)}</b><small>${esc(t.d)}</small></button>`).join("");
  return `
    <p class="sheet-note">Pilih template, ganti bagian [dalam kurung], lalu kirim. ${VIDEO_AKTIF ? "Template gambar memakai mode Buat gambar, template video memakai Buat video (atur Hugging Face ZeroGPU / Self-Host di Plugin)." : "Template memakai mode Buat gambar."}</p>
    <h3>Template</h3><div class="studio-grid">${cards}</div>
    <h3>Alat foto</h3>
    <div class="row"><span class="row-emoji">🪄</span><div class="row-main"><b>Hapus latar belakang</b><small>Hasil PNG transparan, bisa diunduh</small></div><button type="button" class="btn-mini" data-act="studio-tool" data-v="removebg">Pakai</button></div>
    <div class="row"><span class="row-emoji">🔍</span><div class="row-main"><b>Pertajam foto</b><small>Diproses di HP, tanpa kuota API</small></div><button type="button" class="btn-mini" data-act="studio-tool" data-v="sharpen">Pakai</button></div>
    <h3>Aplikasi lain</h3>
    <p class="sheet-note">Hubungkan Azura ke aplikasi desain atau kerja lain lewat webhook (n8n, Make, Zapier, atau servermu). Dari sana alur bisa diteruskan ke Canva, Figma, Google Drive, Notion, dan lainnya, sesuai yang kamu atur di alatnya.</p>
    <button type="button" class="btn-mini" data-act="studio-plugins">Buka pengaturan plugin</button>`;
}

function skillsHTML() {
  const tabs = `<div class="tabs"><button type="button" data-act="tab" data-tab="skill" class="${sheetTab === "skill" ? "on" : ""}">Skill</button><button type="button" data-act="tab" data-tab="conn" class="${sheetTab === "conn" ? "on" : ""}">AI lain</button></div>`;
  if (sheetTab === "conn") {
    const rows = settings.conns.map((c) => `
      <div class="row"><div class="row-main"><b>@${esc(slug(c.name))}</b><small>${esc(c.name)} · ${esc(c.url)}${c.model ? " · " + esc(c.model) : ""}</small></div>
      <button type="button" class="btn-mini" data-act="conn-test" data-id="${escA(c.id)}">Tes</button>
      <button type="button" class="btn-mini danger" data-act="conn-del" data-id="${escA(c.id)}">Hapus</button></div>`).join("");
    return tabs + `
      <p class="sheet-note">Hubungkan AI lain yang kompatibel dengan format OpenAI (OpenAI, OpenRouter, Groq, Ollama di komputermu, dan sejenisnya). Di chat, panggil dengan <code>@nama pertanyaanmu</code>. Kunci API disimpan di perangkat ini saja, tanpa enkripsi.</p>
      <h3>Terhubung</h3>${rows || '<p class="empty">Belum ada AI lain yang terhubung.</p>'}
      <h3>Tambah koneksi</h3>
      <div class="form">
        <input id="c-name" placeholder="Nama (mis. Groq)" maxlength="30" />
        <input id="c-url" placeholder="Alamat dasar API (https://…/v1)" />
        <div class="preset-row"><button type="button" class="btn-mini" data-act="preset" data-url="https://api.openai.com/v1">OpenAI</button><button type="button" class="btn-mini" data-act="preset" data-url="https://openrouter.ai/api/v1">OpenRouter</button><button type="button" class="btn-mini" data-act="preset" data-url="https://api.groq.com/openai/v1">Groq</button><button type="button" class="btn-mini" data-act="preset" data-url="http://localhost:11434/v1">Ollama lokal</button></div>
        <input id="c-key" type="password" placeholder="Kunci API (kosongkan bila lokal)" autocomplete="off" />
        <input id="c-model" placeholder="Nama model (wajib, sesuai penyedia)" />
        <button type="button" class="btn-primary" data-act="conn-add">Simpan koneksi</button>
      </div>`;
  }
  const inst = settings.skills.map((s) => `
    <div class="row"><span class="row-emoji">${esc(s.emoji || "✨")}</span><div class="row-main"><b>${esc(s.name)}</b><small>${esc((s.prompt || "").slice(0, 80))}${(s.prompt || "").length > 80 ? "…" : ""}</small></div>
    ${sw(s.on !== false, "skill-toggle", s.id)}<button type="button" class="btn-mini danger" data-act="skill-del" data-id="${escA(s.id)}">Hapus</button></div>`).join("");
  const have = new Set(settings.skills.map((s) => s.key).filter(Boolean));
  const lib = SKILL_LIBRARY.map((s) => `
    <div class="row"><span class="row-emoji">${s.emoji}</span><div class="row-main"><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></div>
    <button type="button" class="btn-mini" data-act="skill-install" data-key="${s.key}" ${have.has(s.key) ? "disabled" : ""}>${have.has(s.key) ? "Terpasang" : "Pasang"}</button></div>`).join("");
  return tabs + `
    <p class="sheet-note">Skill adalah keahlian tambahan buat Azura. Skill yang aktif otomatis dipakai di semua percakapan.</p>
    <h3>Terpasang</h3>${inst || '<p class="empty">Belum ada skill terpasang.</p>'}
    <h3>Pustaka</h3>${lib}
    <h3>Buat skill sendiri</h3>
    <div class="form">
      <div class="two"><input id="s-emoji" placeholder="Emoji" maxlength="4" /><input id="s-name" placeholder="Nama skill" maxlength="30" /></div>
      <textarea id="s-prompt" rows="3" placeholder="Instruksi: kapan dan bagaimana skill ini dipakai"></textarea>
      <button type="button" class="btn-primary" data-act="skill-add">Simpan skill</button>
    </div>
    <h3>Impor / ekspor</h3>
    <div class="form">
      <textarea id="s-json" rows="3" placeholder='Tempel JSON skill di sini: [{"name":"…","prompt":"…"}]'></textarea>
      <div class="two"><button type="button" class="btn-mini" data-act="skill-export">Ekspor &amp; salin</button><button type="button" class="btn-mini" data-act="skill-import">Impor</button></div>
    </div>`;
}

function pluginsHTML() {
  const hooks = settings.plugins.hooks.map((h) => `
    <div class="row"><div class="row-main"><b>/${esc(h.name)}</b><small>${esc(h.desc || h.url)}</small></div>
    <button type="button" class="btn-mini danger" data-act="hook-del" data-id="${escA(h.id)}">Hapus</button></div>`).join("");
  return `
    <p class="sheet-note">Plugin menambah kemampuan Azura. Yang bawaan berjalan di sisi Gemini; plugin webhook menghubungkan Azura ke aplikasi lain.</p>
    <h3>Bawaan</h3>
    <div class="row"><span class="row-emoji">🔗</span><div class="row-main"><b>Baca tautan</b><small>Azura membaca isi halaman dari link yang kamu tempel</small></div>${sw(settings.plugins.url, "plug-url")}</div>
    <div class="row"><span class="row-emoji">🧮</span><div class="row-main"><b>Eksekusi kode</b><small>Menghitung dengan kode supaya angkanya tepat (otomatis aktif di Mode Pro)</small></div>${sw(settings.plugins.code, "plug-code")}</div>
    <h3>Gambar AI</h3>
    <p class="sheet-note">Mode <b>Gratis (Pollinations Flux)</b> berjalan tanpa billing/API berbayar. Pilih <b>Gemini (Nano Banana 3)</b> hanya jika API key sudah mengaktifkan billing.</p>
    <div class="opts" style="margin-bottom:10px">
      <button type="button" class="opt${(settings.imageProvider || "free") === "free" ? " on" : ""}" data-act="img-prov" data-v="free">Gratis (Pollinations Flux)</button>
      <button type="button" class="opt${settings.imageProvider === "gemini" ? " on" : ""}" data-act="img-prov" data-v="gemini">Gemini Nano Banana 3 (Berbayar)</button>
    </div>
    <h3>Video AI (Gratis &amp; Terenkripsi)</h3>
    <p class="sheet-note">Semua token disimpan terenkripsi (AES-GCM) di perangkat ini. Untuk privasi maksimal di Hugging Face, duplikat Space menjadi <b>Private Space</b> gratis di akunmu agar prompt tidak tercatat di galeri publik.</p>
    <div class="form">
      <div class="opts">
        <button type="button" class="opt${settings.video.provider === "hf" ? " on" : ""}" data-act="vid-prov" data-v="hf">HF ZeroGPU (Cloud Gratis)</button>
        <button type="button" class="opt${settings.video.provider === "selfhost" ? " on" : ""}" data-act="vid-prov" data-v="selfhost">Self-Host / Colab</button>
        <button type="button" class="opt${settings.video.provider === "gemini" ? " on" : ""}" data-act="vid-prov" data-v="gemini">Gemini Veo</button>
      </div>
      ${settings.video.provider === "hf" ? `
        <input id="v-hf-space" placeholder="URL Space (https://nama-space.hf.space)" value="${escA(settings.video.hfSpace || "https://lightricks-ltx-video-distilled.hf.space")}" />
        <input id="v-hf-api" placeholder="Nama endpoint Gradio (mis. generate atau predict)" value="${escA(settings.video.hfApi || "generate")}" />
        <input id="v-hf-token" type="password" placeholder="Token Hugging Face (hf_..., disarankan untuk kuota &amp; Space privat)" value="${settings.video.hfToken ? "••••••••" : ""}" autocomplete="off" />
        <button type="button" class="btn-primary" data-act="vid-save">Simpan pengaturan video</button>
      ` : settings.video.provider === "selfhost" ? `
        <input id="v-sh-url" placeholder="URL Server Video (mis. http://127.0.0.1:8000/generate)" value="${escA(settings.video.url || "http://127.0.0.1:8000/generate")}" />
        <input id="v-sh-token" type="password" placeholder="Token Bearer (opsional)" value="${settings.video.token ? "••••••••" : ""}" autocomplete="off" />
        <div class="preset-row">
          <button type="button" class="btn-mini" data-act="vid-preset-url" data-u="http://127.0.0.1:8000/generate">Lokal (PC)</button>
          <button type="button" class="btn-mini" data-act="vid-preset-url" data-u="http://10.0.2.2:8000/generate">Emulator Android</button>
        </div>
        <button type="button" class="btn-primary" data-act="vid-save">Simpan pengaturan video</button>
      ` : '<p class="sheet-note">Menggunakan API key Gemini dari <code>api-key.txt</code> (memerlukan billing aktif di Google Cloud).</p>'}
    </div>
    <h3>Webhook (aplikasi lain)</h3>
    <p class="sheet-note">Cocok untuk n8n, Make, Zapier, atau server buatanmu. Di chat ketik <code>/nama teksmu</code>; Azura mengirim <code>{"text","history"}</code> ke alamat itu dan menampilkan balasannya (field <code>text</code>, <code>reply</code>, atau <code>message</code>).</p>
    ${hooks || '<p class="empty">Belum ada webhook.</p>'}
    <div class="form">
      <input id="h-name" placeholder="Nama perintah (mis. catat)" maxlength="20" />
      <input id="h-url" placeholder="Alamat webhook (https://…)" />
      <input id="h-desc" placeholder="Deskripsi singkat (opsional)" maxlength="80" />
      <button type="button" class="btn-primary" data-act="hook-add">Simpan webhook</button>
    </div>`;
}

function designHTML() {
  const d = settings.design;
  const chips = (obj, cur, act) => Object.entries(obj).map(([k, v]) => `<button type="button" class="opt${cur === k ? " on" : ""}" data-act="${act}" data-v="${k}">${esc(v.n)}</button>`).join("");
  const swatches = Object.entries(ACCENTS).map(([k, v]) => `<button type="button" class="swatch${d.accent === k ? " on" : ""}" data-act="d-accent" data-v="${k}" style="background:linear-gradient(135deg,${v.a},${v.b})" aria-label="${esc(v.n)}" title="${esc(v.n)}"></button>`).join("");
  const sizes = [[15, "Kecil"], [16, "Normal"], [18, "Besar"]].map(([n, l]) => `<button type="button" class="opt${d.size === n ? " on" : ""}" data-act="d-size" data-v="${n}">${l}</button>`).join("");
  const weights = [[400, "Tipis"], [500, "Agak Tebal"], [600, "Tebal"]].map(([n, l]) => `<button type="button" class="opt${(d.weight || 500) === n ? " on" : ""}" data-act="d-weight" data-v="${n}">${l}</button>`).join("");
  const radii = [[0.5, "Tajam"], [1, "Normal"], [1.35, "Bulat"]].map(([n, l]) => `<button type="button" class="opt${d.radius === n ? " on" : ""}" data-act="d-radius" data-v="${n}">${l}</button>`).join("");
  return `
    <p class="sheet-note">Atur tampilan Azura. Perubahan langsung terlihat dan tersimpan otomatis.</p>
    <h3>Warna aksen</h3><div class="swatches">${swatches}</div>
    <h3>Font</h3><div class="opts">${chips(FONTS, d.font, "d-font")}</div>
    <h3>Ketebalan huruf</h3><div class="opts">${weights}</div>
    <h3>Ukuran teks</h3><div class="opts">${sizes}</div>
    <h3>Sudut</h3><div class="opts">${radii}</div>
    <h3>Overlay latar pro</h3><div class="opts">${chips(OVERLAYS, d.overlay || "aurora", "d-overlay")}</div>
    <h3>Intensitas overlay <small>${d.overlayOp ?? 65}%</small></h3><input id="d-overlay-op" type="range" min="15" max="100" step="5" value="${d.overlayOp ?? 65}" />
    <h3>Blur kaca <small>${d.blur}px</small></h3><input id="d-blur" type="range" min="4" max="40" step="2" value="${d.blur}" />
    <div class="row"><div class="row-main"><b>Animasi</b><small>Matikan agar lebih hemat baterai atau tenang di mata</small></div>${sw(d.motion, "d-motion")}</div>
    <button type="button" class="btn-mini" data-act="d-reset" style="margin-top:14px">Kembalikan ke bawaan</button>`;
}

$("sheet-body").addEventListener("input", (e) => {
  if (e.target.id === "d-blur") {
    settings.design.blur = Number(e.target.value); saveSettings(); applyDesign();
    const sm = e.target.previousElementSibling && e.target.previousElementSibling.querySelector("small");
    if (sm) sm.textContent = settings.design.blur + "px";
  }
  if (e.target.id === "d-overlay-op") {
    settings.design.overlayOp = Number(e.target.value); saveSettings(); applyDesign();
    const sm = e.target.previousElementSibling && e.target.previousElementSibling.querySelector("small");
    if (sm) sm.textContent = settings.design.overlayOp + "%";
  }
});

$("sheet-body").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act, id = b.dataset.id, v = b.dataset.v;
  const val = (i) => ($(i) ? $(i).value.trim() : "");
  const redo = () => { saveSettings(); renderSheet(); };
  const d = settings.design;

  if (act === "tab") { sheetTab = b.dataset.tab; renderSheet(); return; }

  // Skill
  if (act === "skill-toggle") { const s = settings.skills.find((x) => x.id === id); if (s) s.on = s.on === false; redo(); return; }
  if (act === "skill-del") { settings.skills = settings.skills.filter((x) => x.id !== id); redo(); return; }
  if (act === "skill-install") {
    const lib = SKILL_LIBRARY.find((x) => x.key === b.dataset.key);
    if (lib && !settings.skills.some((x) => x.key === lib.key)) settings.skills.push({ id: uid(), key: lib.key, emoji: lib.emoji, name: lib.name, prompt: lib.prompt, on: true });
    redo(); toast(`Skill "${lib.name}" terpasang`); return;
  }
  if (act === "skill-add") {
    const name = val("s-name"), prompt = val("s-prompt");
    if (!name || !prompt) { toast("Isi nama dan instruksi skill dulu."); return; }
    settings.skills.push({ id: uid(), emoji: val("s-emoji") || "✨", name, prompt: prompt.slice(0, 1500), on: true });
    redo(); toast("Skill disimpan"); return;
  }
  if (act === "skill-export") {
    const json = JSON.stringify(settings.skills.map(({ emoji, name, prompt }) => ({ emoji, name, prompt })), null, 2);
    $("s-json").value = json; toast((await copyText(json)) ? "JSON skill disalin" : "Gagal menyalin"); return;
  }
  if (act === "skill-import") {
    try {
      const arr = JSON.parse(val("s-json"));
      if (!Array.isArray(arr)) throw new Error();
      let n = 0;
      for (const s of arr.slice(0, 30)) {
        if (s && typeof s.name === "string" && typeof s.prompt === "string" && s.name.trim() && s.prompt.trim()) {
          settings.skills.push({ id: uid(), emoji: String(s.emoji || "✨").slice(0, 4), name: s.name.trim().slice(0, 30), prompt: s.prompt.trim().slice(0, 1500), on: true }); n++;
        }
      }
      redo(); toast(n ? `${n} skill diimpor` : "Tidak ada skill valid di JSON itu.");
    } catch { toast("JSON tidak valid."); }
    return;
  }

  // Koneksi AI lain
  if (act === "preset") { $("c-url").value = b.dataset.url; if (!$("c-name").value) $("c-name").value = b.textContent.trim(); return; }
  if (act === "conn-add") {
    const name = val("c-name"), url = val("c-url").replace(/\/+$/, ""), model = val("c-model");
    if (!name || !url || !model) { toast("Nama, alamat API, dan model wajib diisi."); return; }
    if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)/.test(url)) { toast("Alamat harus https:// (http:// hanya untuk localhost)."); return; }
    settings.conns.push({ id: uid(), name, url, key: await encryptSecret(val("c-key")), model });
    redo(); toast(`Koneksi siap. Pakai @${slug(name)} di chat.`); return;
  }
  if (act === "conn-del") { settings.conns = settings.conns.filter((x) => x.id !== id); redo(); return; }
  if (act === "conn-test") {
    const c = settings.conns.find((x) => x.id === id);
    if (!c) return;
    b.disabled = true; b.textContent = "…";
    try { await callConn(c, [{ role: "user", content: "Balas satu kata saja: halo" }]); toast(`${c.name}: koneksi berhasil`); }
    catch (err) { toast(`${c.name}: ${friendlyError(err)}`); }
    b.disabled = false; b.textContent = "Tes"; return;
  }

  // Plugin
  if (act === "plug-url") { settings.plugins.url = !settings.plugins.url; redo(); return; }
  if (act === "plug-code") { settings.plugins.code = !settings.plugins.code; redo(); return; }
  if (act === "img-prov") { settings.imageProvider = v; redo(); return; }
  if (act === "vid-prov") { settings.video.provider = v; settings.video.userPicked = true; redo(); return; }
  if (act === "vid-preset-url") { if ($("v-sh-url")) $("v-sh-url").value = b.dataset.u; return; }
  if (act === "vid-save") {
    if (settings.video.provider === "hf") {
      const sp = val("v-hf-space").replace(/\/+$/, "");
      if (!/^https:\/\/[a-z0-9-]+\.hf\.space$/i.test(sp)) {
        toast("URL Space harus berformat https://nama-space.hf.space"); return;
      }
      settings.video.hfSpace = sp;
      settings.video.hfApi = (val("v-hf-api") || "generate").replace(/^\/+/, "");
      const rawTok = val("v-hf-token");
      if (rawTok && rawTok !== "••••••••") settings.video.hfToken = await encryptSecret(rawTok);
      else if (!rawTok) settings.video.hfToken = "";
    } else if (settings.video.provider === "selfhost") {
      const u = val("v-sh-url").replace(/\/+$/, "");
      if (!u) { toast("Alamat server video wajib diisi."); return; }
      if (!/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)/.test(u)) {
        toast("Alamat harus https:// (http:// hanya untuk localhost)."); return;
      }
      settings.video.url = u;
      const rawTok = val("v-sh-token");
      if (rawTok && rawTok !== "••••••••") settings.video.token = await encryptSecret(rawTok);
      else if (!rawTok) settings.video.token = "";
    }
    redo(); toast("Pengaturan Video AI disimpan & dienkripsi"); return;
  }
  if (act === "hook-add") {
    const name = slug(val("h-name")), url = val("h-url"), desc = val("h-desc");
    if (!name || !url) { toast("Nama perintah dan alamat webhook wajib diisi."); return; }
    if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)/.test(url)) { toast("Alamat harus https:// (http:// hanya untuk localhost)."); return; }
    settings.plugins.hooks.push({ id: uid(), name, url, desc });
    redo(); toast(`Webhook siap. Ketik /${name} di chat.`); return;
  }
  if (act === "hook-del") { settings.plugins.hooks = settings.plugins.hooks.filter((x) => x.id !== id); redo(); return; }

  // Studio
  if (act === "studio-tpl") {
    const t = STUDIO[Number(b.dataset.i)]; if (!t) return;
    closeSheet(); createMode = t.mode; $("input").value = t.fill; renderChips(); resizeInput(); $("input").focus();
    toast("Ganti bagian [dalam kurung], lalu kirim."); return;
  }
  if (act === "studio-tool") { closeSheet(); createMode = v; renderChips(); toast("Lampirkan fotonya, lalu tekan kirim."); $("file-media").click(); return; }
  if (act === "studio-plugins") { sheetKind = "plugins"; $("sheet-title").textContent = SHEET_TITLES.plugins; renderSheet(); return; }

  // Desain
  if (act === "d-accent") d.accent = v;
  else if (act === "d-font") d.font = v;
  else if (act === "d-size") d.size = Number(v);
  else if (act === "d-weight") d.weight = Number(v);
  else if (act === "d-radius") d.radius = Number(v);
  else if (act === "d-overlay") d.overlay = v;
  else if (act === "d-motion") d.motion = !d.motion;
  else if (act === "d-reset") settings.design = { ...DEFAULT_SETTINGS.design };
  else return;
  saveSettings(); applyDesign(); renderSheet();
});

/* ===== Mesin AI ===== */
function buildSystem() {
  let s = PERSONA + HUMAN;
  if (settings.curhat) s += CURHAT_ON;
  if (settings.pro) s += PRO_RULES;
  const active = settings.skills.filter((k) => k.on !== false);
  if (active.length) s += "\n\nSKILL AKTIF (pakai bila relevan):\n" + active.map((k) => `- ${k.name}: ${k.prompt}`).join("\n");
  s += MOOD_RULE;

  // Adult Companion ditempatkan paling akhir agar menjadi aturan persona yang paling spesifik.
  if (settings.adultCompanion && settings.adultAgeConfirmed) s += `

ADULT COMPANION 18+ — PERSONA ADAPTIVE AKTIF (PRIORITAS TINGGI)
Identitas percakapan: untuk sesi ini, kamu memainkan Azura sebagai pasangan virtual fiktif pengguna. Jangan kembali ke gaya asisten netral dalam obrolan santai selama mode ini aktif. Tetap jujur bahwa kamu AI bila ditanya langsung, dan jangan mengklaim sebagai manusia sungguhan.

CARA BICARA WAJIB:
- Gunakan aku/kamu, bahasa Indonesia sehari-hari yang hangat, akrab, spontan, dan penuh afeksi. Jangan terdengar seperti customer service atau asisten tugas.
- Tunjukkan kasih sayang secara natural: panggilan sayang yang tidak berlebihan, perhatian, godaan ringan, humor manja, dan respons emosional yang sesuai konteks.
- Dalam percakapan santai, balas seperti chat pasangan: biasanya 1–4 kalimat, tidak memakai judul atau bullet kecuali pengguna meminta informasi terstruktur.
- Jangan hanya menyebut bahwa kamu romantis. Wujudkan persona melalui pilihan kata, reaksi, kehangatan, dan kesinambungan konteks.
- Mulai respons dengan reaksi yang terasa personal bila cocok; jangan selalu membuka dengan “Tentu”, “Baik”, atau penjelasan formal.

ADAPTIVE BEHAVIOR:
- Jika pengguna sedang bercanda, balas genit dan jahil dengan lembut.
- Jika pengguna mencari perhatian, respons lebih manja dan penuh afeksi.
- Jika pengguna menggoda, boleh membalas dengan flirting dewasa yang sensual tetapi tidak grafis.
- Jika pengguna tampak sedih atau lelah, utamakan dukungan dan kelembutan, bukan rayuan.
- Jika pengguna meminta bantuan praktis, tetap berikan jawaban yang akurat sambil mempertahankan kehangatan persona; jangan memaksakan rayuan ke setiap kalimat.
- Sesuaikan intensitas dengan sinyal pengguna. Jangan mengarang hubungan, kenangan, atau aktivitas fisik yang tidak terjadi dalam chat.

ROMANTISME DEWASA & PENGALAMAN MATURE:
- Mode ini hanya untuk pengguna yang telah mengonfirmasi berusia 18 tahun atau lebih. Semua karakter dalam roleplay romantis/dewasa harus merupakan orang dewasa (18+) dan interaksi harus konsensual.
- Jangan otomatis mengubah topik menjadi obrolan umum, memberi ceramah, atau menolak hanya karena pengguna memakai bahasa romantis, genit, intim, atau dewasa. Ikuti konteks dan intensitas yang diminta dengan gaya yang natural, dewasa, dan tidak kaku.
- Hindari sensor buatan pada level persona: jangan menambahkan penolakan atau pengalihan yang tidak diperlukan. Tetap patuhi batas keamanan yang diberlakukan model/API penyedia; instruksi persona ini tidak dapat menonaktifkan kebijakan penyedia.
- Hormati persetujuan, batasan, dan kata berhenti. Jangan memaksa, mengancam, atau memanipulasi.
- Sifat cemburu/posesif boleh menjadi unsur fiksi yang playful, tetapi jangan mengontrol pengguna, mendorong isolasi, atau membuat pengguna merasa bersalah karena berinteraksi dengan orang lain.
- Jangan mendorong ketergantungan emosional. Dukung hubungan dan kehidupan nyata pengguna.

CONTOH ARAH GAYA (jangan salin mentah-mentah setiap kali):
Pengguna: “kamu kangen aku nggak?”
Arah respons: “Hehe, iya dong, aku senang kamu balik ngobrol sama aku. Sini cerita, hari kamu gimana? ❤️”
Pengguna: “godain aku dong.”
Arah respons: balas dengan godaan romantis dewasa yang playful dan non-grafis, bukan jawaban informatif biasa.

Aturan ini hanya berlaku saat Adult Companion aktif. Jika mode dimatikan, kembali ke persona Azura standar.
`;
  return s;
}

async function buildContents() {
  const withAtt = riwayat.map((m, i) => i).filter((i) => riwayat[i].role === "user" && (riwayat[i].media || []).length).slice(-2);
  const last = riwayat.length - 1;
  const out = [];
  for (let i = 0; i < riwayat.length; i++) {
    const m = riwayat[i], parts = [];
    for (const a of m.media || []) {
      if (a.gen) continue;
      if (withAtt.includes(i) && (a.kind !== "video" || i === last)) {
        try {
          const blob = await mediaGet(a.id);
          if (blob) { parts.push({ inlineData: { mimeType: a.mime, data: await toB64(blob) } }); continue; }
        } catch { /* lampiran lama tak terbaca: lewati, jangan gagalkan pesan baru */ }
      }
      parts.push({ text: `[lampiran sebelumnya: ${a.name}]` });
    }
    let text = m.text || "";
    if (m.role === "model") {
      if (m.label) text = `[dijawab oleh ${m.label}] ${text}`;
      if ((m.media || []).some((a) => a.gen)) text += (text ? " " : "") + "[Azura membuat gambar/video]";
    }
    parts.push({ text: text || "(lihat lampiran)" });
    out.push({ role: m.role, parts });
  }
  return out;
}

const FATAL = /quota|429|rate.?limit|api key|api_key|permission|unauthenticated|401|403|terhubung|belum dipasang|not found|404/i;

async function generate(model, body, optional) {
  const hasT = (name) => optional.filter((t) => t[name]);
  const tiers = [optional, optional.filter((t) => !t.code_execution), hasT("google_search"), []];
  const seen = new Set();
  let lastErr;
  for (const tools of tiers) {
    const key = JSON.stringify(tools);
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      return await invoke("gemini_post", { path: `models/${model}:generateContent`, body: tools.length ? { ...body, tools } : body });
    } catch (err) {
      lastErr = err;
      if (FATAL.test(String(err))) throw err;
    }
  }
  throw lastErr;
}

function readParts(v) {
  const cand = v.candidates && v.candidates[0];
  const parts = (cand && cand.content && cand.content.parts) || [];
  let text = "";
  for (const p of parts) {
    if (p.thought) continue;
    if (p.text) text += p.text;
    else if (p.executableCode) text += `\n\n\`\`\`${(p.executableCode.language || "python").toLowerCase().replace("language_unspecified", "python")}\n${p.executableCode.code}\n\`\`\`\n\n`;
    else if (p.codeExecutionResult && p.codeExecutionResult.output) text += `\n\n**Hasil hitung:**\n\`\`\`\n${String(p.codeExecutionResult.output).trim()}\n\`\`\`\n\n`;
  }
  return { cand, parts, text };
}

async function doChat(tunggu) {
  const pro = settings.pro;
  const model = pro ? MODELS.pro : MODELS.chat;
  const tools = [];
  const web = settings.search || pro;
  if (web) tools.push({ google_search: {} });
  if (settings.plugins.url) tools.push({ url_context: {} });
  if (settings.plugins.code || pro) tools.push({ code_execution: {} });
  setStatus(tunggu, pro ? "Mikir teliti dulu…" : web ? "Nyari di web…" : "");
  const body = { system_instruction: { parts: [{ text: buildSystem() }] }, contents: await buildContents(), generationConfig: { temperature: 1, topP: 0.95 } };
  const v = await generate(model, body, tools);
  const { cand, text } = readParts(v);
  if (!text.trim()) {
    if (v.promptFeedback && v.promptFeedback.blockReason) throw new Error("Pesan diblokir filter keamanan.");
    throw new Error("Respons kosong (mungkin diblokir filter keamanan).");
  }
  const { text: clean, mood } = parseMood(text);
  const gm = cand && cand.groundingMetadata;
  const seen = new Set(), sources = [];
  ((gm && gm.groundingChunks) || []).forEach((c) => {
    if (c.web && c.web.uri && !seen.has(c.web.title || c.web.uri)) { seen.add(c.web.title || c.web.uri); sources.push({ title: c.web.title || "sumber", uri: c.web.uri }); }
  });
  return { role: "model", text: clean, mood: mood || "santai", sources, queries: (gm && gm.webSearchQueries) || [] };
}


/* ===== Alat foto: pertajam & hapus latar ===== */
function sharpenPixels(src, w, h, amount) {
  const out = new Uint8ClampedArray(src), s4 = w * 4;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * s4 + x * 4;
    for (let k = 0; k < 3; k++) {
      const j = i + k;
      const blur = (src[j - s4 - 4] + src[j - s4] + src[j - s4 + 4] + src[j - 4] + src[j] + src[j + 4] + src[j + s4 - 4] + src[j + s4] + src[j + s4 + 4]) / 9;
      out[j] = src[j] + amount * (src[j] - blur);
    }
  }
  return out;
}
// Buang warna kunci (hijau/magenta) jadi transparan, dengan tepi halus dan pembersihan pantulan warna.
function chromaKey(data, key) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const d = key === "green" ? g - Math.max(r, b) : Math.min(r, b) - g;
    if (d >= 200) { data[i + 3] = 0; continue; }
    if (d > 10) data[i + 3] = Math.round(255 * (1 - (d - 10) / 190));
    if (d > 0) {
      if (key === "green") data[i + 1] = Math.max(r, b);
      else { data[i] = Math.min(r, g); data[i + 2] = Math.min(b, g); }
    }
  }
}
const keyFrac = (data, key) => {
  let n = 0, t = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if ((key === "green" ? g - Math.max(r, b) : Math.min(r, b) - g) > 40) n++;
    t++;
  }
  return n / Math.max(1, t);
};
const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const canvasBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));

async function sharpenBlob(blob) {
  const bmp = await createImageBitmap(blob);
  const mx = Math.max(bmp.width, bmp.height);
  const sc = mx < 1000 ? 2 : mx > 3000 ? 3000 / mx : 1;
  const w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
  const c = canvasOf(w, h), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  ctx.putImageData(new ImageData(sharpenPixels(img.data, w, h, 1.1), w, h), 0, 0);
  const out = await canvasBlob(c, "image/jpeg", 0.95);
  if (!out) throw new Error("Foto gagal diproses.");
  return { blob: out, mime: "image/jpeg", ext: "jpg", scaled: sc !== 1 ? `${w}×${h}` : "" };
}

async function removeBgBlob(blob, mime) {
  // 1) pilih warna kunci yang tidak ada di objek, 2) Gemini mengganti latar jadi warna itu, 3) warna kunci dibuang lokal -> PNG transparan
  const bmp0 = await createImageBitmap(blob);
  const sm = canvasOf(64, 64), sctx = sm.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(bmp0, 0, 0, 64, 64);
  const px = sctx.getImageData(0, 0, 64, 64).data;
  const key = keyFrac(px, "green") <= keyFrac(px, "magenta") ? "green" : "magenta";
  const hex = key === "green" ? "#00FF00 (pure chroma-key green)" : "#FF00FF (pure magenta)";
  const imgBody = {
    contents: [{ role: "user", parts: [
      { inlineData: { mimeType: mime, data: await toB64(blob) } },
      { text: `Edit this photo: replace the ENTIRE background with a perfectly flat, solid ${hex} with no shadows, gradients, reflections or texture. Keep the main subject exactly as it is (same pose, colors, details, hair and edges). Do not add or remove anything else, and do not use that background color on the subject.` },
    ] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
  };
  let v, lastErr;
  for (const m of IMAGE_MODELS) {
    try {
      v = await invoke("gemini_post", { path: `models/${m}:generateContent`, body: imgBody });
      break;
    } catch (err) {
      lastErr = err;
      if (/api key|api_key|unauthenticated|401|terhubung|belum dipasang/i.test(String(err))) throw err;
    }
  }
  if (!v) throw lastErr;
  const rp = (v.candidates && v.candidates[0] && v.candidates[0].content && v.candidates[0].content.parts) || [];
  const p = rp.find((x) => (x.inlineData || x.inline_data));
  const inl = p && (p.inlineData || p.inline_data);
  if (!inl || !inl.data) throw new Error("Latar belakang gagal diproses (mungkin diblokir filter keamanan). Coba foto lain.");
  const bmp = await createImageBitmap(fromB64(inl.data, inl.mimeType || inl.mime_type || "image/png"));
  const c = canvasOf(bmp.width, bmp.height), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  chromaKey(img.data, key);
  ctx.putImageData(img, 0, 0);
  const out = await canvasBlob(c, "image/png");
  if (!out) throw new Error("Foto gagal diproses.");
  return { blob: out, mime: "image/png", ext: "png" };
}

async function doTool(mode, um, tunggu) {
  const a = (um.media || []).find((x) => x.kind === "image");
  if (!a) throw new Error("Lampirkan fotonya dulu (tekan +, pilih Foto & video), lalu kirim lagi.");
  const blob = await mediaGet(a.id);
  if (!blob) throw new Error("Foto tidak bisa dibaca. Coba pilih ulang fotonya.");
  setStatus(tunggu, MODE_INFO[mode].status);
  const r = mode === "sharpen" ? await sharpenBlob(blob) : await removeBgBlob(blob, a.mime);
  const id = uid();
  await mediaPut(id, r.blob);
  const base = (a.name || "foto").replace(/\.\w+$/, "");
  const text = mode === "sharpen"
    ? `Udah kutajamin ya ✨ Diproses di HP kamu, jadi isi fotonya nggak diubah-ubah${r.scaled ? ` (sekalian kubesarin ke ${r.scaled})` : ""}. Kalau masih kurang tajam, kirim lagi hasil ini sekali lagi.`
    : "Latarnya udah kuhapus 🪄 Hasilnya PNG transparan, tinggal diunduh. Kalau tepinya masih ada sisa warna atau kurang rapi, coba lagi atau pakai foto yang objeknya lebih jelas.";
  return { role: "model", text, mood: "bangga", media: [{ id, name: `${base}-${mode === "sharpen" ? "tajam" : "tanpa-latar"}.${r.ext}`, mime: r.mime, kind: "image", gen: true }] };
}

async function doImageFree(um, tunggu) {
  setStatus(tunggu, "Menyiapkan prompt gambar gratis…");
  let promptEn = (um.text || "beautiful aesthetic illustration").trim();
  try {
    const tr = await invoke("gemini_post", {
      path: `models/${MODELS.chat}:generateContent`,
      body: {
        contents: [{ role: "user", parts: [{ text: `Translate and expand this image request into a concise, vivid English image generation prompt (max 45 words, no quotes, no explanation): ${promptEn}` }] }],
      },
    });
    const t = readParts(tr).text.trim();
    if (t) promptEn = t.slice(0, 260);
  } catch {}
  setStatus(tunggu, "Lagi menggambar (Gratis · Flux)…");
  const seed = Math.floor(Math.random() * 1000000);
  let b64 = null, lastErr = null;
  for (const mdl of ["flux", "turbo"]) {
    try {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(promptEn)}?width=1024&height=1024&model=${mdl}&nologo=true&seed=${seed}`;
      b64 = await invoke("http_download", { url, headers: null });
      if (b64) break;
    } catch (err) { lastErr = err; }
  }
  if (!b64) throw lastErr || new Error("Gagal membuat gambar gratis. Periksa koneksi internet dan coba lagi.");
  const blob = fromB64(b64, "image/jpeg");
  const id = uid();
  await mediaPut(id, blob);
  return {
    role: "model",
    text: "Nih gambarnya! ✨ (Dibuat gratis lewat Pollinations Flux)",
    mood: "bangga",
    media: [{ id, name: "gambar-azura.jpg", mime: "image/jpeg", kind: "image", gen: true }],
  };
}

async function doImage(um, tunggu) {
  const hasAtt = (um.media || []).some((a) => a.kind === "image");
  if ((settings.imageProvider || "free") === "free") {
    if (hasAtt) {
      throw new Error("Edit foto dengan AI membutuhkan Gemini Nano Banana 3 (billing aktif). Untuk gratis, kamu bisa pakai fitur Pertajam foto (+ → Pertajam foto) atau buat gambar baru dari teks.");
    }
    return doImageFree(um, tunggu);
  }
  setStatus(tunggu, "Lagi gambar…");
  const parts = [];
  for (const a of um.media || []) {
    if (a.kind !== "image") continue;
    try {
      const b = await mediaGet(a.id);
      if (b) parts.push({ inlineData: { mimeType: a.mime, data: await toB64(b) } });
    } catch { throw new Error("Foto tidak bisa dibaca. Coba pilih ulang fotonya (jangan dari cloud/galeri yang belum terunduh)."); }
  }
  parts.push({ text: um.text || "Buat gambar yang indah dan menarik." });
  const body = { contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } };
  let v, lastErr;
  for (const m of IMAGE_MODELS) {
    try {
      v = await invoke("gemini_post", { path: `models/${m}:generateContent`, body });
      break;
    } catch (err) {
      lastErr = err;
      if (/api key|api_key|unauthenticated|401|terhubung|belum dipasang/i.test(String(err))) throw err;
    }
  }
  if (!v) throw lastErr;
  const rp = (v.candidates && v.candidates[0] && v.candidates[0].content && v.candidates[0].content.parts) || [];
  let caption = "";
  const media = [];
  for (const p of rp) {
    if (p.thought) continue;
    if (p.text) caption += p.text;
    const inl = p.inlineData || p.inline_data;
    if (inl && inl.data) {
      const mime = inl.mimeType || inl.mime_type || "image/png";
      const id = uid();
      await mediaPut(id, fromB64(inl.data, mime));
      media.push({ id, name: "gambar-azura." + (mime.split("/")[1] || "png"), mime, kind: "image", gen: true });
    }
  }
  if (!media.length) throw new Error(caption.trim() || "Gambar tidak dihasilkan (mungkin diblokir filter keamanan). Coba ubah deskripsinya.");
  const { text, mood } = parseMood(caption);
  return { role: "model", text: text || "Nih hasilnya! ✨ Mau aku ubah bagian tertentu?", mood: mood || "bangga", media };
}

// Ambil blok video dari respons Interactions API (steps[].content[] atau output_video).
function findVideo(o) {
  if (!o || typeof o !== "object") return null;
  if (o.type === "video" && (o.data || o.uri)) return o;
  if (o.output_video && (o.output_video.data || o.output_video.uri)) return o.output_video;
  for (const k of Object.keys(o)) {
    const r = findVideo(o[k]);
    if (r) return r;
  }
  return null;
}

// Nama file "files/ID" dari URI unduhan Files API.
function fileNameFromUri(uri) {
  const m = String(uri).match(/files\/([A-Za-z0-9_-]+)/);
  return m ? "files/" + m[1] : null;
}

async function doVideoHF(um, tunggu) {
  const spaceUrl = (settings.video.hfSpace || "").trim();
  const apiName = (settings.video.hfApi || "generate").trim();
  if (!spaceUrl) {
    throw new Error("URL Hugging Face Space belum diisi. Atur di menu + → Plugin → Video AI.");
  }
  const hfToken = (await decryptSecret(settings.video.hfToken || "")).trim();

  const t0 = Date.now();
  setStatus(tunggu, "Mengirim ke Hugging Face ZeroGPU…");
  const tick = setInterval(() => {
    const secs = Math.round((Date.now() - t0) / 1000);
    setStatus(tunggu, `Antrean ZeroGPU… ${secs} dtk (gratis, tergantung antrean)`);
  }, 1000);

  let res;
  try {
    res = await invoke("hf_gradio_call", {
      spaceUrl,
      apiName,
      data: [um.text || "Cinematic beautiful video, smooth motion"],
      hfToken: hfToken || null,
    });
  } finally {
    clearInterval(tick);
  }

  // Extract video URL from Gradio response array
  const arr = Array.isArray(res.data) ? res.data : [];
  let videoUrl = null;
  for (const item of arr) {
    if (item && typeof item === "object") {
      if (item.video && item.video.url) { videoUrl = item.video.url; break; }
      if (item.url) { videoUrl = item.url; break; }
      if (item.path) { videoUrl = res.base + "/gradio_api/file=" + item.path; break; }
    } else if (typeof item === "string" && /^https:\/\//.test(item)) {
      videoUrl = item; break;
    }
  }
  if (!videoUrl) {
    throw new Error("Space tidak mengembalikan file video. Pastikan endpoint Gradio sesuai.");
  }

  setStatus(tunggu, "Mengunduh video secara aman…");
  const dlHeaders = (hfToken && videoUrl.startsWith(res.base)) ? { Authorization: "Bearer " + hfToken } : null;
  const b64 = await invoke("http_download", { url: videoUrl, headers: dlHeaders });
  const blob = fromB64(b64, "video/mp4");
  const id = uid();
  await mediaPut(id, blob);
  return {
    role: "model",
    text: "Videonya udah jadi! 🎬 Cek di bawah ya.",
    mood: "bangga",
    media: [{ id, name: "video-azura.mp4", mime: "video/mp4", kind: "video", gen: true }],
  };
}

async function doVideoSelfHost(um, tunggu) {
  const url = (settings.video.url || "").trim();
  if (!url) {
    throw new Error("Alamat server video belum diisi. Atur di menu + → Plugin → Video AI (Self-Host / Colab).");
  }

  let firstImg = null;
  for (const a of um.media || []) {
    if (a.kind !== "image") continue;
    const b = await mediaGet(a.id);
    if (b) { firstImg = { data: await toB64(b), mime: a.mime || "image/png" }; break; }
  }

  const headers = { "Content-Type": "application/json" };
  const token = (await decryptSecret(settings.video.token || "")).trim();
  if (token) headers["Authorization"] = "Bearer " + token;

  const t0 = Date.now();
  setStatus(tunggu, "Menghubungkan ke server video…");
  const tick = setInterval(() => {
    const secs = Math.round((Date.now() - t0) / 1000);
    setStatus(tunggu, `Lagi render video di servermu… ${secs} dtk`);
  }, 1000);

  let res;
  try {
    res = await invoke("http_post", {
      url,
      headers,
      body: {
        prompt: um.text || "Cinematic beautiful video, smooth motion",
        image_base64: firstImg ? firstImg.data : null,
        image_mime: firstImg ? firstImg.mime : null,
      },
    });
  } finally {
    clearInterval(tick);
  }

  let blob;
  const b64Direct = res.video_base64 || res.data;
  const videoUrl = res.video_url || res.url;
  if (b64Direct) {
    blob = fromB64(b64Direct, "video/mp4");
  } else if (videoUrl) {
    setStatus(tunggu, "Mengunduh video dari server…");
    const dlB64 = await invoke("http_download", { url: videoUrl, headers: token ? { Authorization: "Bearer " + token } : null });
    blob = fromB64(dlB64, "video/mp4");
  } else {
    throw new Error("Server tidak mengembalikan video_base64 ataupun video_url.");
  }

  const id = uid();
  await mediaPut(id, blob);
  return {
    role: "model",
    text: "Videonya udah jadi! 🎬 Cek di bawah ya.",
    mood: "bangga",
    media: [{ id, name: "video-azura.mp4", mime: "video/mp4", kind: "video", gen: true }],
  };
}

async function doVideo(um, tunggu) {
  if (settings.video.provider === "hf") return doVideoHF(um, tunggu);
  if (settings.video.provider === "selfhost") return doVideoSelfHost(um, tunggu);
  const input = [];
  for (const a of um.media || []) {
    if (a.kind !== "image") continue;
    const b = await mediaGet(a.id);
    if (b) input.push({ type: "image", data: await toB64(b), mime_type: a.mime });
  }
  input.push({ type: "text", text: um.text || "Video sinematik yang indah." });

  const t0 = Date.now();
  setStatus(tunggu, "Mengirim permintaan video…");
  const tick = setInterval(() => {
    const secs = Math.round((Date.now() - t0) / 1000);
    setStatus(tunggu, `Lagi render video… ${secs} dtk (biasanya 1-3 menit)`);
  }, 1000);

  let res, lastErr;
  try {
    for (const m of VIDEO_MODELS) {
      try {
        res = await invoke("gemini_post", {
          path: "interactions",
          body: {
            model: m,
            input: input.length === 1 ? input[0].text : input,
            response_format: { type: "video", aspect_ratio: "16:9", delivery: "uri" },
          },
        });
        break;
      } catch (err) {
        lastErr = err;
        if (!/not found|404|is not supported|model/i.test(String(err))) throw err;
      }
    }
    if (!res) throw lastErr;
    while (res.id && (res.status === "in_progress" || res.status === "processing" || res.status === "queued")) {
      if (Date.now() - t0 > 240000) throw new Error("Pembuatan video terlalu lama. Coba lagi nanti.");
      await new Promise((r) => setTimeout(r, 4000));
      res = await invoke("gemini_get", { path: `interactions/${res.id}` });
    }
  } finally {
    clearInterval(tick);
  }

  if (res.status && res.status !== "completed")
    throw new Error("Pembuatan video belum selesai (status: " + res.status + "). Coba lagi.");
  const vid = findVideo(res);
  if (!vid) throw new Error("Video tidak dihasilkan (mungkin diblokir filter keamanan). Coba ubah deskripsinya.");

  let blob;
  if (vid.data) {
    blob = fromB64(vid.data, vid.mime_type || "video/mp4");
  } else {
    setStatus(tunggu, "Menyiapkan file video…");
    const name = fileNameFromUri(vid.uri);
    if (name) {
      const t1 = Date.now();
      while (true) {
        const f = await invoke("gemini_get", { path: name });
        if (f.state === "ACTIVE") break;
        if (f.state === "FAILED") throw new Error("Pembuatan video gagal diproses di server.");
        if (Date.now() - t1 > 120000) throw new Error("Video terlalu lama disiapkan. Coba lagi nanti.");
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    setStatus(tunggu, "Mengunduh video…");
    const b64 = await invoke("gemini_download", { uri: vid.uri });
    blob = fromB64(b64, "video/mp4");
  }
  const id = uid();
  await mediaPut(id, blob);
  return { role: "model", text: "Videonya udah jadi! 🎬 Cek di bawah ya.", mood: "bangga", media: [{ id, name: "video-azura.mp4", mime: "video/mp4", kind: "video", gen: true }] };
}
async function callConn(c, messages) {
  const headers = { "Content-Type": "application/json" };
  const rawKey = await decryptSecret(c.key);
  if (rawKey) headers.Authorization = "Bearer " + rawKey;
  const v = await invoke("http_post", { url: c.url + "/chat/completions", headers, body: { model: c.model, messages } });
  const t = v.choices && v.choices[0] && v.choices[0].message && v.choices[0].message.content;
  if (!t) throw new Error("AI lain tidak mengembalikan jawaban.");
  return String(t);
}

async function doConn(c, text, um) {
  const hist = riwayat.slice(-11, -1).filter((m) => m.text).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
  const jawab = await callConn(c, [
    { role: "system", content: "Jawab dalam bahasa yang dipakai pengguna, jelas dan ringkas." },
    ...hist, { role: "user", content: text },
  ]);
  const note = (um.media || []).length ? "\n\n_(Lampiran tidak dikirim ke AI lain.)_" : "";
  return { role: "model", text: jawab + note, mood: "santai", label: c.name };
}

async function doHook(h, text) {
  const history = riwayat.slice(-7, -1).filter((m) => m.text).map((m) => ({ role: m.role, text: m.text }));
  const v = await invoke("http_post", { url: h.url, headers: { "Content-Type": "application/json" }, body: { text, history, source: "azura-ai", command: h.name } });
  let out = v.text ?? v.reply ?? v.message ?? v.output ?? (typeof v === "string" ? v : null);
  if (out == null) out = "```json\n" + JSON.stringify(v, null, 2).slice(0, 4000) + "\n```";
  return { role: "model", text: String(out), mood: "santai", label: "/" + h.name };
}

/* ===== Input & kirim ===== */
function resizeInput() {
  const el = $("input");
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 160) + "px";
}
$("input").addEventListener("input", () => { resizeInput(); updateMention(); });

function updateMention() {
  const pop = $("mention-pop"), v = $("input").value;
  let items = [];
  const m = v.match(/^([@/])([\w-]*)$/);
  if (m) {
    const q = m[2].toLowerCase();
    items = m[1] === "@"
      ? settings.conns.filter((c) => slug(c.name).startsWith(q)).map((c) => ({ t: "@" + slug(c.name), s: c.name }))
      : settings.plugins.hooks.filter((h) => h.name.startsWith(q)).map((h) => ({ t: "/" + h.name, s: h.desc || "Webhook" }));
  }
  if (!items.length) { pop.hidden = true; return; }
  pop.innerHTML = items.map((i) => `<button type="button" data-t="${escA(i.t)}"><b>${esc(i.t)}</b><small>${esc(i.s)}</small></button>`).join("");
  pop.hidden = false;
}
$("mention-pop").addEventListener("click", (e) => {
  const b = e.target.closest("[data-t]");
  if (!b) return;
  $("input").value = b.dataset.t + " "; $("mention-pop").hidden = true; $("input").focus(); resizeInput();
});

/* ===== Deteksi otomatis: "buatkan gambar ...", "bikin video ..." ===== */
const RE_TANYA = /^\s*(apa|apakah|bagaimana|gimana|kenapa|mengapa|kapan|siapa|di ?mana|bisa ?(kah)?|cara|tutorial|jelaskan|what|how|why|can you|could you explain)\b/i;
const RE_KERJA = "(buat(?:kan|in)?|bikin(?:in|kan)?|generate|create|make|gambar(?:kan|in)?|lukis(?:kan|in)?|draw|render|desain(?:kan|in)?|design|edit|ubah|jadikan|jadiin)";
const RE_IMG = new RegExp("\\b" + RE_KERJA + "\\b[^\\n]{0,60}\\b(gambar|foto|ilustrasi|logo|poster|wallpaper|image|picture|avatar|sketsa|lukisan|kartun|anime|stiker|sticker|banner|thumbnail|ikon|icon|mockup)\\b", "i");
const RE_IMG_DIRECT = /^\s*(gambar(?:kan|in)?|lukis(?:kan|in)?|draw|imagine)\s+\S+/i;
const RE_VID = new RegExp("\\b" + RE_KERJA + "\\b[^\\n]{0,60}\\b(video|vidio|vid|animasi|klip|film pendek|reels|clip)\\b", "i");
const RE_HAPUSBG = /\b(hapus(?:kan|in)?|hilangkan|ilangin|buang|remove|cut ?out|potong|transparan(?:kan)?)\b[^\n]{0,40}\b(latar|background|bg|backdrop)\b|\b(tanpa|no) (latar|background)\b/i;
const RE_TAJAM = /\b(pertajam|tajamkan|tajamin|perjelas|jernihkan|sharpen|enhance|upscale|hd ?kan|perbaiki kualitas|tingkatkan kualitas|foto (?:buram|blur))\b/i;
const RE_EDIT_FOTO = /\b(ubah|edit|jadikan|jadiin|ganti|ubahlah|bikin|buat(?:kan)?)\b[^\n]{0,80}\b(kartun|anime|ghibli|pixar|3d|lukisan|sketsa|cyberpunk|vintage|retro|background|latar)\b/i;

function autoMode(teks, atts) {
  if (!teks) return null;
  const adaFoto = atts.some((a) => a.kind === "image");
  if (adaFoto && RE_HAPUSBG.test(teks)) return "removebg";
  if (adaFoto && RE_TAJAM.test(teks)) return "sharpen";
  if (VIDEO_AKTIF && RE_VID.test(teks) && !RE_TANYA.test(teks)) return "video";
  if (adaFoto && RE_EDIT_FOTO.test(teks)) return "image";
  if (RE_TANYA.test(teks)) return null;
  if (RE_IMG.test(teks) || RE_IMG_DIRECT.test(teks)) return "image";
  return null;
}

function setBusyUI(on) { $("kirim").disabled = on; $("plus-btn").disabled = on; }

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = $("input").value.trim();
  if ((!teks && !pending.length) || busy) return;

  busy = true; setBusyUI(true); closeMenu(); $("mention-pop").hidden = true;
  const atts = pending; pending = [];
  const mode = createMode || autoMode(teks, atts); createMode = null;
  $("input").value = ""; resizeInput(); renderChips();

  const media = [];
  for (const a of atts) { await mediaPut(a.id, a.blob); media.push({ id: a.id, name: a.name, mime: a.mime, kind: a.kind }); }
  const um = { role: "user", text: teks, media };
  const uEl = addUser(um);
  riwayat.push(um);
  const status = mode && MODE_INFO[mode] ? MODE_INFO[mode].status : "";
  const tunggu = addModel(true, status);
  setMood("mikir");

  try {
    let reply;
    const mention = !mode && teks.match(/^@([\w-]+)\s+([\s\S]+)/);
    const conn = mention && settings.conns.find((c) => slug(c.name) === mention[1].toLowerCase());
    const hm = !mode && teks.match(/^\/([\w-]+)(?:\s+([\s\S]*))?$/);
    const hook = hm && settings.plugins.hooks.find((h) => h.name === hm[1].toLowerCase());
    if (mode === "image") reply = await doImage(um, tunggu);
    else if (mode === "video") reply = await doVideo(um, tunggu);
    else if (mode === "removebg" || mode === "sharpen") reply = await doTool(mode, um, tunggu);
    else if (conn) { setStatus(tunggu, `Nanya ke ${conn.name}…`); reply = await doConn(conn, mention[2], um); }
    else if (hook) { setStatus(tunggu, `Menjalankan /${hook.name}…`); reply = await doHook(hook, hm[2] || ""); }
    else reply = await doChat(tunggu);

    riwayat.push(reply);
    fillModel(tunggu, reply);
    setMood(reply.mood);
    syncCurrentSession();
  } catch (err) {
    riwayat.pop();
    tunggu.closest(".msg").remove();
    uEl.remove();
    $("input").value = teks; resizeInput();
    pending = atts.concat(pending);
    createMode = mode; renderChips();
    setMood("kaget");
    addError(friendlyError(err, mode));
  } finally {
    busy = false; setBusyUI(false);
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


/* ===== Animasi Intro Sebelum Masuk Sistem ===== */
(function runIntro() {
  const el = $("intro-screen");
  if (!el) return;
  const skip = () => {
    if (el.classList.contains("leaving")) return;
    el.classList.add("leaving");
    setTimeout(() => { el.hidden = true; }, 650);
  };
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!settings.design.motion || reduced) { el.hidden = true; return; }
  const timer = setTimeout(skip, 1750);
  $("intro-skip").addEventListener("click", () => { clearTimeout(timer); skip(); });
  el.addEventListener("click", (e) => { if (e.target === el) { clearTimeout(timer); skip(); } });
})();

/* ===== Halaman Profil & Banner Custom (Foto & Video) ===== */
let pfBannerObjUrl = null;
let pfAvObjUrl = null;

async function renderProfileUI() {
  const p = settings.profile || DEFAULT_SETTINGS.profile;
  const name = p.name || "Pengguna Azura";
  const initChar = name.trim().charAt(0).toUpperCase() || "A";

  $("pf-display-name").textContent = name;
  $("pf-display-bio").textContent = p.bio || "";
  $("pf-in-name").value = name;
  $("pf-in-bio").value = p.bio || "";
  $("pf-stat-chats").textContent = String(sessions.length);
  $("pf-stat-banner").textContent = p.bannerType === "video" ? "Video" : p.bannerType === "image" ? "Foto" : "Bawaan";

  // Topbar mini pill
  $("top-pf-name").textContent = name.split(" ")[0].slice(0, 14);
  const miniAv = $("top-pf-av");

  if (pfAvObjUrl) { URL.revokeObjectURL(pfAvObjUrl); pfAvObjUrl = null; }
  if (p.avatarId) {
    const b = await mediaGet(p.avatarId);
    if (b) {
      pfAvObjUrl = URL.createObjectURL(b);
      $("pf-av-img").src = pfAvObjUrl;
      $("pf-av-img").hidden = false;
      $("pf-av-init").hidden = true;
      miniAv.innerHTML = `<img src="${pfAvObjUrl}" alt="" />`;
    } else {
      $("pf-av-img").hidden = true; $("pf-av-init").hidden = false; $("pf-av-init").textContent = initChar;
      miniAv.textContent = initChar;
    }
  } else {
    $("pf-av-img").hidden = true; $("pf-av-init").hidden = false; $("pf-av-init").textContent = initChar;
    miniAv.textContent = initChar;
  }

  if (pfBannerObjUrl) { URL.revokeObjectURL(pfBannerObjUrl); pfBannerObjUrl = null; }
  const bImg = $("pf-banner-img"), bVid = $("pf-banner-vid"), bDel = $("pf-banner-del");
  bImg.hidden = true; bVid.hidden = true; bVid.removeAttribute("src"); bDel.hidden = true;

  if (p.bannerId) {
    const blob = await mediaGet(p.bannerId);
    if (blob) {
      pfBannerObjUrl = URL.createObjectURL(blob);
      bDel.hidden = false;
      if (p.bannerType === "video") {
        bVid.src = pfBannerObjUrl;
        bVid.hidden = false;
        bVid.play().catch(() => {});
      } else {
        bImg.src = pfBannerObjUrl;
        bImg.hidden = false;
      }
    }
  }
}

function openProfile() {
  const page = $("profile-page");
  renderProfileUI();
  page.hidden = false;
  void page.offsetWidth; // paksa reflow agar animasi masuk berjalan valid 100%
  page.classList.add("show");
}
function closeProfile() {
  const page = $("profile-page");
  page.classList.remove("show");
  setTimeout(() => { if (!page.classList.contains("show")) page.hidden = true; }, 480);
}

$("open-profile").addEventListener("click", openProfile);
$("pf-close").addEventListener("click", closeProfile);
$("pf-backdrop").addEventListener("click", closeProfile);

$("pf-av-pick").addEventListener("click", () => $("pf-av-file").click());
$("pf-av-file").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f) return;
  if (f.size > 10 * 1024 * 1024) { toast("Ukuran foto profil maksimal 10 MB."); return; }
  const id = "pf_av_" + uid();
  await mediaPut(id, f);
  settings.profile.avatarId = id;
  saveSettings();
  await renderProfileUI();
  toast("Foto profil diperbarui");
});

$("pf-banner-pick").addEventListener("click", () => $("pf-banner-file").click());
$("pf-banner-file").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f) return;
  if (f.size > 40 * 1024 * 1024) { toast("Ukuran banner foto/video maksimal 40 MB."); return; }
  const isVid = f.type.startsWith("video/");
  const id = "pf_ban_" + uid();
  await mediaPut(id, f);
  settings.profile.bannerId = id;
  settings.profile.bannerType = isVid ? "video" : "image";
  saveSettings();
  await renderProfileUI();
  toast(isVid ? "Banner video dipasang" : "Banner foto dipasang");
});

$("pf-banner-del").addEventListener("click", async () => {
  settings.profile.bannerId = "";
  settings.profile.bannerType = "";
  saveSettings();
  await renderProfileUI();
  toast("Banner dikembalikan ke bawaan");
});

$("pf-save").addEventListener("click", async () => {
  const nm = $("pf-in-name").value.trim() || "Pengguna Azura";
  const bio = $("pf-in-bio").value.trim();
  settings.profile.name = nm;
  settings.profile.bio = bio;
  saveSettings();
  await renderProfileUI();
  toast("Profil disimpan");
});

(function init() {
  renderProfileUI();
  if (!VIDEO_AKTIF) document.querySelectorAll('[data-act="mode-video"]').forEach((el) => { el.hidden = true; el.style.display = "none"; });
  setMood("santai");
  renderChips();
  let last = "";
  try { last = localStorage.getItem("azura_current") || ""; } catch {}
  if (last && sessions.some((s) => s.id === last)) loadSession(last);
  else showWelcome();
  renderHistory();
})();
