const { invoke } = window.__TAURI__.core;
const $ = (id) => document.getElementById(id);

const SYSTEM =
  "Kamu adalah AI Asisten yang cerdas, ramah, dan berwawasan luas (sains, teknologi, " +
  "hukum, bisnis, budaya, kesehatan umum, pemrograman, dan lainnya). Jawab dalam bahasa " +
  "yang dipakai pengguna, jelas dan terstruktur. Jika tidak yakin, katakan terus terang " +
  "dan jangan mengarang. Untuk topik medis, hukum, atau keuangan, beri informasi umum " +
  "dan sarankan konsultasi ke profesional.";

let riwayat = [];
$("key").value = localStorage.getItem("gemini_key") || "";
$("model").value = localStorage.getItem("gemini_model") || "gemini-2.5-flash";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function md(s) {
  return esc(s)
    .replace(/```(?:\w+)?\n?([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
}
function tambah(cls, teks) {
  const hint = document.querySelector(".hint");
  if (hint) hint.remove();
  const d = document.createElement("div");
  d.className = "msg " + cls;
  if (cls === "user") d.textContent = teks;
  else if (cls === "err") d.textContent = teks;
  else d.innerHTML = md(teks);
  $("chat").appendChild(d);
  $("chat").scrollTop = $("chat").scrollHeight;
  return d;
}

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = $("input").value.trim();
  if (!teks) return;
  localStorage.setItem("gemini_key", $("key").value);
  localStorage.setItem("gemini_model", $("model").value);
  $("input").value = "";
  tambah("user", teks);
  riwayat.push({ role: "user", text: teks });
  const tunggu = tambah("model", "…");
  $("kirim").disabled = true;
  try {
    const jawab = await invoke("tanya_ai", {
      apiKey: $("key").value,
      model: $("model").value,
      system: SYSTEM,
      cari: $("cari").checked,
      pesan: riwayat,
    });
    riwayat.push({ role: "model", text: jawab });
    tunggu.innerHTML = md(jawab);
  } catch (err) {
    riwayat.pop();
    tunggu.remove();
    tambah("err", "⚠ " + err);
  } finally {
    $("kirim").disabled = false;
    $("chat").scrollTop = $("chat").scrollHeight;
  }
});

$("input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("form").requestSubmit(); }
});
$("reset").addEventListener("click", () => {
  riwayat = [];
  $("chat").innerHTML = '<div class="hint">Percakapan baru.</div>';
});
