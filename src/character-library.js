/* ===== Azura Roblox-Style Avatar Editor & Outfit Library (v1.4.2) =====
   Viewport 3D full-body putar 360° + kontrol kamera (Wajah/Setengah/Penuh),
   slider proporsi tubuh remaja/dewasa, 1.024+ preset pakaian & model siap pakai,
   dan total kombinasi > 1 miliar. */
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

  const PANTS_COLORS = [
    { id: "#1f2937", n: "Slate Dark" },
    { id: "#0f172a", n: "Hitam Denim" },
    { id: "#1e3a5f", n: "Indigo Jeans" },
    { id: "#475569", n: "Abu Cargo" },
    { id: "#78350f", n: "Cokelat Chino" },
    { id: "#d6c3a5", n: "Krem Khaki" },
    { id: "#3f6212", n: "Olive Army" },
    { id: "#f1f5f9", n: "Putih Bersih" },
  ];

  const SHOE_COLORS = [
    { id: "#f8fafc", n: "Putih" },
    { id: "#18181b", n: "Hitam" },
    { id: "#b91c1c", n: "Merah" },
    { id: "#2563eb", n: "Biru" },
    { id: "#d97706", n: "Cokelat Tan" },
    { id: "#64748b", n: "Abu" },
  ];

  const ACCESSORIES = [
    { id: "none", n: "Tanpa" },
    { id: "glasses", n: "Kacamata" },
    { id: "sunglasses", n: "Sun Glasses" },
    { id: "earrings", n: "Anting" },
    { id: "pearl_necklace", n: "Mutiara" },
    { id: "choker", n: "Choker" },
    { id: "scarf", n: "Syal" },
    { id: "headset", n: "Headset" },
    { id: "hair_clip", n: "Jepit" },
    { id: "beret", n: "Beret" },
  ];

  const BG_THEMES = [
    { id: "ocean", n: "Ocean Mist", css: "radial-gradient(circle at 30% 25%, #38bdf8 0%, #1d4ed8 48%, #0f172a 100%)" },
    { id: "sunset", n: "Sunset Glow", css: "radial-gradient(circle at 30% 25%, #fb923c 0%, #e11d48 50%, #3b0764 100%)" },
    { id: "sakura", n: "Sakura", css: "radial-gradient(circle at 30% 25%, #fbcfe8 0%, #ec4899 50%, #4c1d95 100%)" },
    { id: "aurora", n: "Aurora", css: "radial-gradient(circle at 30% 25%, #34d399 0%, #0284c7 48%, #1e1b4b 100%)" },
    { id: "lavender", n: "Lavender", css: "radial-gradient(circle at 30% 25%, #e9d5ff 0%, #8b5cf6 50%, #2e1065 100%)" },
    { id: "emerald", n: "Emerald", css: "radial-gradient(circle at 30% 25%, #6ee7b7 0%, #047857 52%, #052e16 100%)" },
    { id: "golden", n: "Golden", css: "radial-gradient(circle at 30% 25%, #fde68a 0%, #d97706 50%, #451a03 100%)" },
    { id: "studio", n: "Studio", css: "radial-gradient(circle at 30% 25%, #cbd5e1 0%, #475569 52%, #0f172a 100%)" },
  ];

  const TOTAL_OUTFIT_COMBOS = OUTFIT_STYLES.length * OUTFIT_COLORS.length * ACCENT_COLORS.length; // 2.048

  const PRESETS = [];
  let idx = 0;
  for (let o = 0; o < OUTFIT_STYLES.length; o++) {
    for (let c = 0; c < OUTFIT_COLORS.length; c++) {
      for (let a = 0; a < 4; a++) {
        const accIdx = (a * 2 + o + c) % ACCENT_COLORS.length;
        const hs = HAIR_STYLES[(o * 3 + c + a) % HAIR_STYLES.length];
        const hc = HAIR_COLORS[(c * 2 + a + o) % HAIR_COLORS.length];
        const sk = SKIN_TONES[(o + c + a) % SKIN_TONES.length];
        const ey = EYE_COLORS[(c + a * 3 + o) % EYE_COLORS.length];
        const ac = ACCESSORIES[(o * 2 + a + c) % ACCESSORIES.length];
        const pt = PANTS_COLORS[(o + c + a * 2) % PANTS_COLORS.length];
        const sh = SHOE_COLORS[(o * 2 + c + a) % SHOE_COLORS.length];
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
            pantsColor: pt.id,
            shoeColor: sh.id,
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
  let state = { tab: "character", cat: "Semua", q: "", page: 1, open: false, cam: "full" };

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
      accentColor: ACCENT_COLORS[0].id, pantsColor: PANTS_COLORS[0].id, shoeColor: SHOE_COLORS[0].id,
      accessory: ACCESSORIES[3].id, bgTheme: BG_THEMES[0].id, heightScale: 1.0, shoulderScale: 1.0,
    };
  }

  function setStyle(patch) {
    if (window.AzuraAvatar) window.AzuraAvatar.applyStyle(patch);
    applyThemeBg((patch && patch.bgTheme) || curStyle().bgTheme);
    if (state.open && state.tab !== "presets" && state.tab !== "saved") renderTab();
  }

  function renderTiles(title, items, activeId, key, isColor) {
    return `<div class="rbx-sec"><div class="rbx-sec-title">${title}</div><div class="rbx-grid">${
      items.map((it) => {
        const on = it.id === activeId ? " on" : "";
        const vis = isColor
          ? `<div class="rbx-swatch" style="background:${it.id}"></div>`
          : `<div class="rbx-icon">${it.n.slice(0, 2).toUpperCase()}</div>`;
        return `<button type="button" class="rbx-tile${on}" data-k="${key}" data-v="${it.id}">${vis}<span>${it.n}</span></button>`;
      }).join("")
    }</div></div>`;
  }

  function renderSliders(s) {
    const h = Math.round(((s.heightScale || 1.0) - 0.92) / 0.2 * 100);
    const sh = Math.round(((s.shoulderScale || 1.0) - 0.9) / 0.24 * 100);
    return `
      <div class="rbx-sec">
        <div class="rbx-sec-title">Proporsi Tubuh (Remaja – Dewasa)</div>
        <div class="rbx-sliders">
          <label><span>Tinggi Badan <b>${h}%</b></span>
            <input id="rbx-h" type="range" min="0.92" max="1.12" step="0.01" value="${s.heightScale || 1.0}" />
          </label>
          <label><span>Lebar Bahu <b>${sh}%</b></span>
            <input id="rbx-s" type="range" min="0.90" max="1.14" step="0.01" value="${s.shoulderScale || 1.0}" />
          </label>
        </div>
      </div>`;
  }

  function bindSliders() {
    const hEl = document.getElementById("rbx-h");
    const sEl = document.getElementById("rbx-s");
    if (hEl) hEl.addEventListener("input", () => {
      if (window.AzuraAvatar) window.AzuraAvatar.applyStyle({ heightScale: Number(hEl.value) });
    });
    if (sEl) sEl.addEventListener("input", () => {
      if (window.AzuraAvatar) window.AzuraAvatar.applyStyle({ shoulderScale: Number(sEl.value) });
    });
  }

  function renderCharacterTab() {
    const s = curStyle();
    const body = document.getElementById("cl-body");
    if (!body) return;
    body.innerHTML =
      renderSliders(s) +
      renderTiles("Warna Kulit (6)", SKIN_TONES, s.skin, "skin", true) +
      renderTiles("Model Rambut (12)", HAIR_STYLES, s.hairStyle, "hairStyle", false) +
      renderTiles("Warna Rambut (12)", HAIR_COLORS, s.hairColor, "hairColor", true) +
      renderTiles("Warna Mata (8)", EYE_COLORS, s.eyeColor, "eyeColor", true);
    bindSliders();
  }

  function renderOutfitTab() {
    const s = curStyle();
    const body = document.getElementById("cl-body");
    if (!body) return;
    body.innerHTML =
      `<div class="cl-stat-bar">Total kombinasi pakaian: <b>${TOTAL_OUTFIT_COMBOS.toLocaleString("id-ID")}</b> · Preset Library: <b>${PRESETS.length.toLocaleString("id-ID")}</b></div>` +
      renderTiles("Model Pakaian (16)", OUTFIT_STYLES, s.outfitStyle, "outfitStyle", false) +
      renderTiles("Warna Utama (16)", OUTFIT_COLORS, s.outfitColor, "outfitColor", true) +
      renderTiles("Warna Aksen (8)", ACCENT_COLORS, s.accentColor, "accentColor", true) +
      renderTiles("Warna Celana / Bawahan (8)", PANTS_COLORS, s.pantsColor, "pantsColor", true) +
      renderTiles("Warna Sepatu (6)", SHOE_COLORS, s.shoeColor, "shoeColor", true);
  }

  function renderAccessoryTab() {
    const s = curStyle();
    const body = document.getElementById("cl-body");
    if (!body) return;
    body.innerHTML =
      renderTiles("Aksesori (10)", ACCESSORIES, s.accessory, "accessory", false) +
      renderTiles("Tema Latar Studio (8)", BG_THEMES, s.bgTheme, "bgTheme", false);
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
              <i style="background:${p.style.pantsColor}"></i>
              <i style="background:${p.style.hairColor}"></i>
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
      body.innerHTML = `<div class="cl-empty">Belum ada avatar tersimpan.<br>Kreasikan karaktermu lalu tekan <b>Simpan Outfit</b>.</div>`;
      return;
    }
    body.innerHTML = `<div class="cl-preset-grid">${list.map((it, i) => `
      <div class="cl-card saved">
        <div class="cl-swatches">
          <i style="background:${it.style.outfitColor}"></i>
          <i style="background:${it.style.accentColor}"></i>
          <i style="background:${it.style.pantsColor || "#1f2937"}"></i>
          <i style="background:${it.style.hairColor}"></i>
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
    if (state.tab === "character") renderCharacterTab();
    else if (state.tab === "outfit") renderOutfitTab();
    else if (state.tab === "accessory") renderAccessoryTab();
    else if (state.tab === "presets") renderPresets();
    else renderSaved();
  }

  function setCam(mode) {
    state.cam = mode;
    if (window.AzuraAvatar && window.AzuraAvatar.setCameraMode) window.AzuraAvatar.setCameraMode(mode);
    document.querySelectorAll("#cl-modal [data-cam]").forEach((b) => {
      b.classList.toggle("on", b.dataset.cam === mode);
    });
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
      pantsColor: pick(PANTS_COLORS),
      shoeColor: pick(SHOE_COLORS),
      accessory: pick(ACCESSORIES),
      bgTheme: pick(BG_THEMES),
    });
    if (typeof toast === "function") toast("Gaya karakter diacak!");
    if (state.open) renderTab();
  }

  function saveCurrent() {
    const name = prompt("Beri nama untuk avatar / outfit ini:", "Outfit Kustom Azura");
    if (!name || !name.trim()) return;
    const list = loadSaved();
    list.unshift({ name: name.trim().slice(0, 40), style: curStyle(), ts: Date.now() });
    saveSaved(list);
    if (typeof toast === "function") toast("Disimpan ke Tersimpan: " + name.trim());
    state.tab = "saved";
    renderTab();
  }

  function openModal() {
    const m = document.getElementById("cl-modal");
    if (!m) return;
    state.open = true;
    m.hidden = false;
    const pv = document.getElementById("cl-preview-canvas");
    if (window.AzuraAvatar && pv) {
      window.AzuraAvatar.start(pv);
      setCam(state.cam || "full");
    }
    applyThemeBg(curStyle().bgTheme);
    renderTab();
  }

  function closeModal() {
    const m = document.getElementById("cl-modal");
    if (!m) return;
    state.open = false;
    m.hidden = true;
    const voiceOverlay = document.getElementById("voice");
    const voiceCanvas = document.getElementById("voice-avatar");
    if (window.AzuraAvatar && voiceOverlay && !voiceOverlay.hidden && voiceCanvas) {
      window.AzuraAvatar.start(voiceCanvas);
      window.AzuraAvatar.setCameraMode("bust");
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
      const camBtn = e.target.closest("[data-cam]");
      if (camBtn) { setCam(camBtn.dataset.cam); return; }
      if (e.target.closest("[data-cam-reset]")) {
        if (window.AzuraAvatar && window.AzuraAvatar.resetView) window.AzuraAvatar.resetView();
        return;
      }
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
    randomize,
    open: openModal,
    close: closeModal,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
