/* ===== Azura Custom Character & Outfit Library (v1.1.1) =====
   Katalog 1.024+ preset pakaian & model karakter remaja/dewasa berwarna
   + kustomisasi penuh (> 1 miliar kombinasi unik) + simpan ke koleksi lokal. */
(function () {
  "use strict";

  const SKIN_TONES = [
    { id: "#f9dfd0", n: "Porcelain" },
    { id: "#f1c7b0", n: "Fair Warm" },
    { id: "#e4b292", n: "Light Olive" },
    { id: "#cf936e", n: "Medium Tan" },
    { id: "#b87a52", n: "Golden Honey" },
    { id: "#8a5638", n: "Deep Espresso" },
  ];

  const EYE_COLORS = [
    { id: "#3e2723", n: "Cokelat Tua" },
    { id: "#b45309", n: "Amber" },
    { id: "#2563eb", n: "Biru Safir" },
    { id: "#059669", n: "Hijau Zamrud" },
    { id: "#7c3aed", n: "Violet" },
    { id: "#64748b", n: "Abu Kabut" },
    { id: "#854d0e", n: "Hazel" },
    { id: "#be123c", n: "Merah Rubi" },
  ];

  const HAIR_STYLES = [
    { id: "long_waves", n: "Long Waves" },
    { id: "sleek_bob", n: "Sleek Bob" },
    { id: "high_ponytail", n: "High Ponytail" },
    { id: "layered_shag", n: "Layered Shag" },
    { id: "side_braid", n: "Side Braid" },
    { id: "low_bun", n: "Low Bun" },
    { id: "wolf_cut", n: "Wolf Cut" },
    { id: "twin_braids", n: "Twin Braids" },
    { id: "shoulder_straight", n: "Shoulder Straight" },
    { id: "half_up", n: "Half-Up Curl" },
    { id: "short_undercut", n: "Short Undercut" },
    { id: "messy_fluffy", n: "Messy Fluffy" },
  ];

  const HAIR_COLORS = [
    { id: "#1c1917", n: "Hitam Obsidian" },
    { id: "#3b2418", n: "Cokelat Espresso" },
    { id: "#6b3e26", n: "Chestnut" },
    { id: "#a4643b", n: "Karamel" },
    { id: "#d4a45c", n: "Pirang Madu" },
    { id: "#8c2d19", n: "Auburn Merah" },
    { id: "#c9857d", n: "Rose Gold" },
    { id: "#9f87c4", n: "Lavender Pastel" },
    { id: "#1e3a5f", n: "Biru Malam" },
    { id: "#cbd5e1", n: "Silver Platinum" },
    { id: "#0f766e", n: "Teal Emerald" },
    { id: "#6d2856", n: "Plum Anggur" },
  ];

  const OUTFIT_STYLES = [
    { id: "blazer", n: "Blazer Kantor", cat: "Formal" },
    { id: "trench_coat", n: "Trench Coat", cat: "Formal" },
    { id: "crop_blazer", n: "Crop Blazer", cat: "Modern" },
    { id: "oxford", n: "Kemeja Oxford", cat: "Formal" },
    { id: "vest_academy", n: "Vest Akademi", cat: "Modern" },
    { id: "hoodie", n: "Hoodie Streetwear", cat: "Kasual" },
    { id: "leather_jacket", n: "Jaket Kulit", cat: "Streetwear" },
    { id: "bomber", n: "Jaket Bomber", cat: "Streetwear" },
    { id: "techwear", n: "Techwear", cat: "Streetwear" },
    { id: "sweater", n: "Sweater Rajut", cat: "Kasual" },
    { id: "cardigan", n: "Cardigan Kampus", cat: "Kasual" },
    { id: "tunic", n: "Tunik Linen", cat: "Kasual" },
    { id: "satin_dress", n: "Dress Satin", cat: "Elegan" },
    { id: "kimono", n: "Kimono Modern", cat: "Budaya" },
    { id: "hanbok", n: "Hanbok Kasual", cat: "Budaya" },
    { id: "sporty", n: "Sporty Tracksuit", cat: "Sporty" },
  ];

  const OUTFIT_COLORS = [
    { id: "#1e3a8a", n: "Midnight Navy" },
    { id: "#b91c1c", n: "Crimson Red" },
    { id: "#047857", n: "Emerald Green" },
    { id: "#6d28d9", n: "Royal Purple" },
    { id: "#e11d48", n: "Coral Rose" },
    { id: "#f1f5f9", n: "Ivory Cream" },
    { id: "#334155", n: "Charcoal Slate" },
    { id: "#d97706", n: "Amber Gold" },
    { id: "#0f766e", n: "Teal Cyan" },
    { id: "#881337", n: "Burgundy Wine" },
    { id: "#4d7c68", n: "Sage Green" },
    { id: "#2563eb", n: "Cobalt Blue" },
    { id: "#db2777", n: "Rose Blush" },
    { id: "#c2410c", n: "Terracotta" },
    { id: "#f8fafc", n: "Pure White" },
    { id: "#18181b", n: "Obsidian Black" },
  ];

  const ACCENT_COLORS = [
    { id: "#f59e0b", n: "Emas" },
    { id: "#cbd5e1", n: "Perak" },
    { id: "#f8fafc", n: "Putih" },
    { id: "#0f172a", n: "Hitam" },
    { id: "#f472b6", n: "Pastel Pink" },
    { id: "#22d3ee", n: "Cyan Neon" },
    { id: "#9f1239", n: "Merah Marun" },
    { id: "#e7d3b0", n: "Champagne" },
  ];

  const ACCESSORIES = [
    { id: "none", n: "Tanpa Aksesori" },
    { id: "glasses", n: "Kacamata Tipis" },
    { id: "sunglasses", n: "Kacamata Hitam" },
    { id: "earrings", n: "Anting Lingkar" },
    { id: "pearl_necklace", n: "Kalung Mutiara" },
    { id: "choker", n: "Choker Minimalis" },
    { id: "scarf", n: "Syal Rajut" },
    { id: "headset", n: "Headset Studio" },
    { id: "hair_clip", n: "Jepit Rambut" },
    { id: "beret", n: "Topi Beret" },
  ];

  const BG_THEMES = [
    { id: "ocean", n: "Ocean Mist", css: "radial-gradient(circle at 30% 25%, #38bdf8 0%, #1d4ed8 48%, #0f172a 100%)" },
    { id: "sunset", n: "Sunset Glow", css: "radial-gradient(circle at 30% 25%, #fb923c 0%, #e11d48 50%, #3b0764 100%)" },
    { id: "sakura", n: "Cherry Blossom", css: "radial-gradient(circle at 30% 25%, #fbcfe8 0%, #ec4899 50%, #4c1d95 100%)" },
    { id: "aurora", n: "Aurora Night", css: "radial-gradient(circle at 30% 25%, #34d399 0%, #0284c7 48%, #1e1b4b 100%)" },
    { id: "lavender", n: "Lavender Dream", css: "radial-gradient(circle at 30% 25%, #e9d5ff 0%, #8b5cf6 50%, #2e1065 100%)" },
    { id: "emerald", n: "Emerald Forest", css: "radial-gradient(circle at 30% 25%, #6ee7b7 0%, #047857 52%, #052e16 100%)" },
    { id: "golden", n: "Golden Hour", css: "radial-gradient(circle at 30% 25%, #fde68a 0%, #d97706 50%, #451a03 100%)" },
    { id: "studio", n: "Soft Studio", css: "radial-gradient(circle at 30% 25%, #e2e8f0 0%, #475569 52%, #0f172a 100%)" },
  ];

  const TOTAL_OUTFIT_COMBOS = OUTFIT_STYLES.length * OUTFIT_COLORS.length * ACCENT_COLORS.length; // 2.048

  // Buat katalog 1.024 preset pakaian & model karakter secara deterministik
  const PRESETS = [];
  let idx = 0;
  for (let o = 0; o < OUTFIT_STYLES.length; o++) {
    for (let c = 0; c < OUTFIT_COLORS.length; c++) {
      for (let a = 0; a < 4; a++) { // 16 * 16 * 4 = 1.024 preset unik
        const accIdx = (a * 2 + o + c) % ACCENT_COLORS.length;
        const hs = HAIR_STYLES[(o * 3 + c + a) % HAIR_STYLES.length];
        const hc = HAIR_COLORS[(c * 2 + a + o) % HAIR_COLORS.length];
        const sk = SKIN_TONES[(o + c + a) % SKIN_TONES.length];
        const ey = EYE_COLORS[(c + a * 3 + o) % EYE_COLORS.length];
        const ac = ACCESSORIES[(o * 2 + a + c) % ACCESSORIES.length];
        const bg = BG_THEMES[(o + c) % BG_THEMES.length];
        idx++;
        PRESETS.push({
          id: `p-${idx}`,
          num: idx,
          name: `${OUTFIT_STYLES[o].n} ${OUTFIT_COLORS[c].n} · ${ACCENT_COLORS[accIdx].n}`,
          cat: OUTFIT_STYLES[o].cat,
          style: {
            name: `${OUTFIT_STYLES[o].n} ${OUTFIT_COLORS[c].n}`,
            outfitStyle: OUTFIT_STYLES[o].id,
            outfitColor: OUTFIT_COLORS[c].id,
            accentColor: ACCENT_COLORS[accIdx].id,
            hairStyle: hs.id,
            hairColor: hc.id,
            skin: sk.id,
            eyeColor: ey.id,
            accessory: ac.id,
            bgTheme: bg.id,
          },
        });
      }
    }
  }

  const SAVED_KEY = "azura_saved_characters";
  const PAGE_SIZE = 48;
  let state = { tab: "custom", cat: "Semua", q: "", page: 1, open: false };

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; }
  }
  function saveSaved(list) {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch {}
  }

  function applyThemeBg(themeId) {
    const t = BG_THEMES.find((x) => x.id === themeId) || BG_THEMES[0];
    const orb = document.getElementById("voice-orb");
    if (orb) orb.style.setProperty("--av-bg", t.css);
    const pv = document.getElementById("cl-preview-wrap");
    if (pv) pv.style.background = t.css;
  }

  function curStyle() {
    return window.AzuraAvatar ? window.AzuraAvatar.getStyle() : {
      skin: SKIN_TONES[1].id, hairColor: HAIR_COLORS[0].id, hairStyle: HAIR_STYLES[0].id,
      eyeColor: EYE_COLORS[2].id, outfitStyle: OUTFIT_STYLES[0].id, outfitColor: OUTFIT_COLORS[0].id,
      accentColor: ACCENT_COLORS[0].id, accessory: ACCESSORIES[3].id, bgTheme: BG_THEMES[0].id,
    };
  }

  function setStyle(patch) {
    if (window.AzuraAvatar) window.AzuraAvatar.applyStyle(patch);
    applyThemeBg((patch && patch.bgTheme) || curStyle().bgTheme);
    if (state.open && state.tab === "custom") renderCustomControls();
  }

  function renderChips(title, items, activeId, key, isColor) {
    return `<div class="cl-sec"><div class="cl-sec-title">${title}</div><div class="cl-grid">${
      items.map((it) => {
        const on = it.id === activeId ? " on" : "";
        const sw = isColor ? `<i class="cl-sw" style="background:${it.id}"></i>` : "";
        return `<button type="button" class="cl-chip${on}" data-k="${key}" data-v="${it.id}">${sw}<span>${it.n}</span></button>`;
      }).join("")
    }</div></div>`;
  }

  function renderCustomControls() {
    const s = curStyle();
    const body = document.getElementById("cl-body");
    if (!body) return;
    body.innerHTML =
      `<div class="cl-stat-bar">Total kombinasi pakaian: <b>${TOTAL_OUTFIT_COMBOS.toLocaleString("id-ID")}</b> · Preset Library: <b>${PRESETS.length.toLocaleString("id-ID")}</b></div>` +
      renderChips("Gaya Pakaian (16 Model)", OUTFIT_STYLES, s.outfitStyle, "outfitStyle", false) +
      renderChips("Warna Pakaian Utama (16)", OUTFIT_COLORS, s.outfitColor, "outfitColor", true) +
      renderChips("Warna Aksen / Trim (8)", ACCENT_COLORS, s.accentColor, "accentColor", true) +
      renderChips("Model Rambut (12)", HAIR_STYLES, s.hairStyle, "hairStyle", false) +
      renderChips("Warna Rambut (12)", HAIR_COLORS, s.hairColor, "hairColor", true) +
      renderChips("Aksesori (10)", ACCESSORIES, s.accessory, "accessory", false) +
      renderChips("Warna Kulit (6)", SKIN_TONES, s.skin, "skin", true) +
      renderChips("Warna Mata (8)", EYE_COLORS, s.eyeColor, "eyeColor", true) +
      renderChips("Tema Warna Latar (8)", BG_THEMES, s.bgTheme, "bgTheme", false);
  }

  function renderPresets() {
    const body = document.getElementById("cl-body");
    if (!body) return;
    const cats = ["Semua", "Formal", "Modern", "Kasual", "Streetwear", "Elegan", "Budaya", "Sporty"];
    const q = state.q.trim().toLowerCase();
    const filtered = PRESETS.filter((p) => {
      if (state.cat !== "Semua" && p.cat !== state.cat) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.cat.toLowerCase().includes(q)) return false;
      return true;
    });
    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    const slice = filtered.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    const cur = curStyle();

    body.innerHTML = `
      <div class="cl-filter-row">
        <input id="cl-search" class="cl-search" type="search" placeholder="Cari dari 1.024 pakaian & model..." value="${q.replace(/"/g, "&quot;")}" />
        <div class="cl-cats">${cats.map((c) => `<button type="button" class="cl-cat${c === state.cat ? " on" : ""}" data-cat="${c}">${c}</button>`).join("")}</div>
      </div>
      <div class="cl-stat-bar">Menampilkan <b>${slice.length}</b> dari <b>${filtered.length.toLocaleString("id-ID")}</b> preset (Halaman ${state.page}/${pages})</div>
      <div class="cl-preset-grid">
        ${slice.map((p) => {
          const active = p.style.outfitStyle === cur.outfitStyle && p.style.outfitColor === cur.outfitColor && p.style.accentColor === cur.accentColor;
          return `<button type="button" class="cl-card${active ? " on" : ""}" data-preset="${p.id}">
            <div class="cl-swatches">
              <i style="background:${p.style.outfitColor}"></i>
              <i style="background:${p.style.accentColor}"></i>
              <i style="background:${p.style.hairColor}"></i>
              <i style="background:${p.style.skin}"></i>
            </div>
            <div class="cl-card-name">#${p.num} · ${p.name}</div>
            <small class="cl-card-cat">${p.cat}</small>
          </button>`;
        }).join("")}
      </div>
      <div class="cl-pager">
        <button type="button" class="btn-mini" data-pg="prev" ${state.page <= 1 ? "disabled" : ""}>Sebelumnya</button>
        <span>Halaman ${state.page} / ${pages}</span>
        <button type="button" class="btn-mini" data-pg="next" ${state.page >= pages ? "disabled" : ""}>Berikutnya</button>
      </div>
    `;
    const inp = document.getElementById("cl-search");
    if (inp) {
      inp.addEventListener("input", () => {
        state.q = inp.value;
        state.page = 1;
        renderPresets();
        const ni = document.getElementById("cl-search");
        if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); }
      });
    }
  }

  function renderSaved() {
    const body = document.getElementById("cl-body");
    if (!body) return;
    const list = loadSaved();
    if (!list.length) {
      body.innerHTML = `<div class="cl-empty">Belum ada karakter tersimpan.<br>Kreasikan tampilan di tab <b>Kustomisasi</b> lalu tekan <b>Simpan ke Library</b>.</div>`;
      return;
    }
    body.innerHTML = `<div class="cl-preset-grid">${list.map((it, i) => `
      <div class="cl-card saved">
        <div class="cl-swatches">
          <i style="background:${it.style.outfitColor}"></i>
          <i style="background:${it.style.accentColor}"></i>
          <i style="background:${it.style.hairColor}"></i>
          <i style="background:${it.style.skin}"></i>
        </div>
        <div class="cl-card-name">${(it.name || "Kreasi Saya").replace(/</g, "&lt;")}</div>
        <div class="cl-saved-acts">
          <button type="button" class="btn-mini" data-load-saved="${i}">Pakai</button>
          <button type="button" class="btn-mini danger" data-del-saved="${i}">Hapus</button>
        </div>
      </div>`).join("")}</div>`;
  }

  function renderTab() {
    document.querySelectorAll("#cl-modal .cl-tab").forEach((b) => {
      b.classList.toggle("on", b.dataset.tab === state.tab);
    });
    if (state.tab === "custom") renderCustomControls();
    else if (state.tab === "presets") renderPresets();
    else renderSaved();
  }

  function randomize() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    setStyle({
      skin: pick(SKIN_TONES),
      eyeColor: pick(EYE_COLORS),
      hairStyle: pick(HAIR_STYLES),
      hairColor: pick(HAIR_COLORS),
      outfitStyle: pick(OUTFIT_STYLES),
      outfitColor: pick(OUTFIT_COLORS),
      accentColor: pick(ACCENT_COLORS),
      accessory: pick(ACCESSORIES),
      bgTheme: pick(BG_THEMES),
    });
    if (typeof toast === "function") toast("Gaya karakter diacak!");
    if (state.tab !== "custom") renderTab();
  }

  function saveCurrent() {
    const name = prompt("Beri nama untuk karakter / pakaian ini:", "Gaya Kustom Azura");
    if (!name || !name.trim()) return;
    const list = loadSaved();
    list.unshift({ name: name.trim().slice(0, 40), style: curStyle(), ts: Date.now() });
    saveSaved(list);
    if (typeof toast === "function") toast("Disimpan ke Library: " + name.trim());
    state.tab = "saved";
    renderTab();
  }

  function openModal() {
    const m = document.getElementById("cl-modal");
    if (!m) return;
    state.open = true;
    m.hidden = false;
    const pv = document.getElementById("cl-preview-canvas");
    if (window.AzuraAvatar && pv) window.AzuraAvatar.start(pv);
    applyThemeBg(curStyle().bgTheme);
    renderTab();
  }

  function closeModal() {
    const m = document.getElementById("cl-modal");
    if (!m) return;
    state.open = false;
    m.hidden = true;
    // Kembalikan canvas avatar ke Mode Suara jika sedang aktif
    const voiceOverlay = document.getElementById("voice");
    const voiceCanvas = document.getElementById("voice-avatar");
    if (window.AzuraAvatar && voiceOverlay && !voiceOverlay.hidden && voiceCanvas) {
      window.AzuraAvatar.start(voiceCanvas);
    } else if (window.AzuraAvatar) {
      window.AzuraAvatar.stop();
    }
  }

  function bind() {
    const m = document.getElementById("cl-modal");
    if (!m) return;
    document.querySelectorAll('[data-act="open-charlib"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof closeMenu === "function") closeMenu();
        openModal();
      });
    });
    const closeBtn = document.getElementById("cl-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    const randBtn = document.getElementById("cl-rand");
    if (randBtn) randBtn.addEventListener("click", randomize);
    const saveBtn = document.getElementById("cl-save");
    if (saveBtn) saveBtn.addEventListener("click", saveCurrent);

    m.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-tab]");
      if (tab) { state.tab = tab.dataset.tab; renderTab(); return; }
      const chip = e.target.closest("[data-k][data-v]");
      if (chip) { setStyle({ [chip.dataset.k]: chip.dataset.v }); return; }
      const cat = e.target.closest("[data-cat]");
      if (cat) { state.cat = cat.dataset.cat; state.page = 1; renderPresets(); return; }
      const pg = e.target.closest("[data-pg]");
      if (pg) { state.page += pg.dataset.pg === "next" ? 1 : -1; if (state.page < 1) state.page = 1; renderPresets(); return; }
      const pr = e.target.closest("[data-preset]");
      if (pr) {
        const found = PRESETS.find((x) => x.id === pr.dataset.preset);
        if (found) {
          setStyle(found.style);
          if (typeof toast === "function") toast("Dipakai: " + found.name);
          renderPresets();
        }
        return;
      }
      const ls = e.target.closest("[data-load-saved]");
      if (ls) {
        const list = loadSaved();
        const it = list[Number(ls.dataset.loadSaved)];
        if (it) { setStyle(it.style); if (typeof toast === "function") toast("Dipakai: " + it.name); }
        return;
      }
      const ds = e.target.closest("[data-del-saved]");
      if (ds) {
        const list = loadSaved();
        list.splice(Number(ds.dataset.delSaved), 1);
        saveSaved(list);
        renderSaved();
      }
    });
  }

  window.AzuraLibrary = {
    PRESETS,
    TOTAL_OUTFIT_COMBOS,
    applyThemeBg,
    open: openModal,
    close: closeModal,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
