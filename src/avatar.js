/* ===== Azura 3D v1.1.1 — Karakter Remaja/Dewasa Berwarna & Kustom =====
   Dibuat dari geometri three.js (offline, tanpa file model eksternal).
   API: AzuraAvatar.start(targetCanvas?) / stop() / setState(s) / setMood(k) / setLevel(0..1) / applyStyle(cfg) */
(function () {
  "use strict";
  const A = { ok: false, on: false, style: null };
  window.AzuraAvatar = A;

  const DEFAULT_STYLE = {
    name: "Azura Studio Classic",
    skin: "#f1c7b0",
    hairColor: "#2d2238",
    hairShade: "#1c1425",
    hairStyle: "long_waves",
    eyeColor: "#3b82f6",
    outfitStyle: "blazer",
    outfitColor: "#1e3a8a",
    accentColor: "#f59e0b",
    accessory: "earrings",
    bgTheme: "ocean",
  };

  A.style = { ...DEFAULT_STYLE };

  const S = { state: "idle", mood: "santai", level: 0, lvl: 0, t: 0, px: 0, py: 0, blinkAt: 2.6, blinkT: -1 };
  const E = { smile: 0.35, brow: 0, asym: 0, eye: 1, squint: 0.92, open: 0, yaw: 0, pitch: 0, tilt: 0, lid: 0, lx: 0, ly: 0 };

  const MOOD = {
    senang:   { smile: 0.72, brow: 0,     asym: 0,    eye: 1.0,  squint: 0.88, open: 0,    pitch: 0 },
    semangat: { smile: 0.95, brow: -0.08, asym: 0,    eye: 1.08, squint: 0.94, open: 0.12, pitch: -0.03 },
    peduli:   { smile: 0.3,  brow: 0.35,  asym: 0,    eye: 1.0,  squint: 0.96, open: 0,    pitch: 0.03 },
    sedih:    { smile: -0.45,brow: 0.8,   asym: 0,    eye: 0.92, squint: 0.9,  open: 0,    pitch: 0.08 },
    kaget:    { smile: 0,    brow: -0.25, asym: 0,    eye: 1.18, squint: 1.0,  open: 0.48, pitch: -0.04 },
    mikir:    { smile: 0.05, brow: 0.18,  asym: 0.55, eye: 0.98, squint: 0.95, open: 0,    pitch: -0.04 },
    bangga:   { smile: 0.62, brow: -0.14, asym: 0,    eye: 1.0,  squint: 0.84, open: 0,    pitch: -0.07 },
    santai:   { smile: 0.36, brow: 0,     asym: 0,    eye: 1.0,  squint: 0.92, open: 0,    pitch: 0 },
    tawa:     { smile: 1.0,  brow: 0,     asym: 0,    eye: 1.0,  squint: 0.45, open: 0.42, pitch: -0.03 },
  };

  let T, renderer, scene, camera, root, bodyG, headG, hairG, outfitG, accG, canvas, raf = 0, last = 0, ro = null;
  let eyeG = [], browM = [], mouthLine, mouthOpen, tongue, cheeks = [], tails = [];
  let gradTex = null;

  function shadeHex(hex, amt) {
    const c = parseInt(String(hex || "#888888").replace("#", ""), 16);
    const r = Math.max(0, Math.min(255, ((c >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((c >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (c & 255) + amt));
    return (r << 16) | (g << 8) | b;
  }

  function toon(hex, opts) {
    return new T.MeshToonMaterial(Object.assign({ color: new T.Color(hex), gradientMap: gradTex }, opts || {}));
  }
  function flat(hex, opts) {
    return new T.MeshBasicMaterial(Object.assign({ color: new T.Color(hex) }, opts || {}));
  }
  function clearGroup(g) {
    while (g.children.length) {
      const ch = g.children.pop();
      if (ch.geometry && ch.geometry.dispose) ch.geometry.dispose();
    }
  }

  function makeMesh(geo, mat, x, y, z, sx, sy, sz, inkMat, outline) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    const o = outline === undefined ? 0.022 : outline;
    if (o && inkMat) {
      const k = new T.Mesh(geo, inkMat);
      k.scale.setScalar(1 + o);
      m.add(k);
    }
    return m;
  }

  function buildScene() {
    if (!gradTex) {
      gradTex = new T.DataTexture(new Uint8Array([105, 185, 255]), 3, 1, T.RedFormat);
      gradTex.minFilter = gradTex.magFilter = T.NearestFilter;
      gradTex.needsUpdate = true;
    }

    root = new T.Group();
    root.position.y = -0.35;
    scene.add(root);

    bodyG = new T.Group();
    outfitG = new T.Group();
    bodyG.add(outfitG);
    root.add(bodyG);

    headG = new T.Group();
    // Proporsi remaja/dewasa: kepala lebih kecil & leher lebih jenjang dibanding chibi
    headG.position.set(0, 1.38, 0);
    root.add(headG);

    hairG = new T.Group();
    accG = new T.Group();
    headG.add(hairG);
    headG.add(accG);

    // Pencahayaan hangat & berwarna
    scene.add(new T.AmbientLight(0xffffff, 0.72));
    const key = new T.DirectionalLight(0xfff4e6, 0.85);
    key.position.set(2.8, 4.2, 5.2);
    scene.add(key);
    const fill = new T.DirectionalLight(0xc7d2fe, 0.45);
    fill.position.set(-3.2, 1.5, 2.5);
    scene.add(fill);
    const rim = new T.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-2.5, 2.8, -3.8);
    scene.add(rim);

    rebuildCharacter();
  }

  function rebuildCharacter() {
    if (!T || !root) return;
    const cfg = { ...DEFAULT_STYLE, ...(A.style || {}) };
    const skinHex = cfg.skin;
    const hairHex = cfg.hairColor;
    const hairDark = shadeHex(hairHex, -34);
    const clothHex = cfg.outfitColor;
    const clothDark = shadeHex(clothHex, -28);
    const clothLight = shadeHex(clothHex, 28);
    const accHex = cfg.accentColor;

    const ink = new T.MeshBasicMaterial({ color: 0x1b1624, side: T.BackSide, transparent: true, opacity: 0.42 });
    const M = {
      skin: toon(skinHex),
      skinShade: toon(shadeHex(skinHex, -22)),
      hair: toon(hairHex),
      hairD: toon(hairDark),
      cloth: toon(clothHex),
      clothD: toon(clothDark),
      clothL: toon(clothLight),
      acc: toon(accHex),
      white: toon("#f8fafc"),
      dark: toon("#1e293b"),
      metal: new T.MeshStandardMaterial({ color: new T.Color(accHex), roughness: 0.25, metalness: 0.7 }),
    };

    const sph = new T.SphereGeometry(1, 32, 24);

    // Bersihkan grup lama
    clearGroup(outfitG);
    clearGroup(hairG);
    clearGroup(accG);
    for (let i = bodyG.children.length - 1; i >= 0; i--) {
      if (bodyG.children[i] !== outfitG) bodyG.remove(bodyG.children[i]);
    }
    for (let i = headG.children.length - 1; i >= 0; i--) {
      if (headG.children[i] !== hairG && headG.children[i] !== accG) headG.remove(headG.children[i]);
    }
    eyeG = []; browM = []; cheeks = []; tails = [];

    /* ---- Leher & Bahu proporsional remaja/dewasa ---- */
    bodyG.add(makeMesh(new T.CylinderGeometry(0.16, 0.19, 0.56, 20), M.skin, 0, 0.46, -0.02, 1, 1, 1, ink, 0.018));
    // Torso dasar (lebih ramping & jenjang)
    outfitG.add(makeMesh(new T.CylinderGeometry(0.56, 0.46, 1.08, 28), M.cloth, 0, -0.22, 0, 1.12, 1, 0.72, ink, 0.02));
    // Pinggang / bawahan atas
    outfitG.add(makeMesh(new T.CylinderGeometry(0.46, 0.62, 0.72, 28), M.clothD, 0, -1.04, 0, 1.1, 1, 0.74, ink, 0.02));

    // Bahu & lengan proporsional
    [-1, 1].forEach((sx) => {
      outfitG.add(makeMesh(sph, M.cloth, sx * 0.68, 0.16, 0, 0.25, 0.23, 0.24, ink, 0.02));
      const arm = makeMesh(new T.CylinderGeometry(0.16, 0.13, 1.18, 18), M.cloth, sx * 0.82, -0.45, 0.02, 1, 1, 1, ink, 0.018);
      arm.rotation.z = sx * 0.11;
      outfitG.add(arm);
    });

    /* ---- Detail 16 Gaya Pakaian ---- */
    const os = cfg.outfitStyle || "blazer";
    if (os === "blazer" || os === "crop_blazer") {
      // Kemeja dalam + lapel V
      outfitG.add(makeMesh(new T.BoxGeometry(0.42, 0.72, 0.22), M.white, 0, -0.08, 0.3, 1, 1, 1, null, 0));
      [-1, 1].forEach((sx) => {
        const lapel = makeMesh(new T.BoxGeometry(0.16, 0.68, 0.1), M.clothL, sx * 0.21, -0.05, 0.37, 1, 1, 1, ink, 0.015);
        lapel.rotation.z = sx * 0.26;
        outfitG.add(lapel);
      });
      // Kancing aksen
      [-0.36, -0.56].forEach((y) => {
        outfitG.add(makeMesh(sph, M.metal, 0, y, 0.42, 0.045, 0.045, 0.03, null, 0));
      });
      if (os === "crop_blazer") {
        outfitG.add(makeMesh(new T.CylinderGeometry(0.48, 0.48, 0.08, 24), M.acc, 0, -0.7, 0, 1.09, 1, 0.75, null, 0));
      }
    } else if (os === "trench_coat") {
      const collar = makeMesh(new T.TorusGeometry(0.4, 0.08, 10, 26), M.clothL, 0, 0.26, -0.02, 1.12, 0.8, 0.9, ink, 0.018);
      collar.rotation.x = Math.PI / 2;
      outfitG.add(collar);
      outfitG.add(makeMesh(new T.BoxGeometry(1.06, 0.1, 0.76), M.acc, 0, -0.68, 0, 1, 1, 1, ink, 0.015));
      [-0.1, -0.35, -0.6].forEach((y) => {
        [-0.16, 0.16].forEach((x) => {
          outfitG.add(makeMesh(sph, M.metal, x, y, 0.41, 0.038, 0.038, 0.02, null, 0));
        });
      });
    } else if (os === "hoodie" || os === "sporty") {
      const hood = makeMesh(new T.TorusGeometry(0.44, 0.14, 12, 26), M.clothL, 0, 0.25, -0.1, 1.05, 0.85, 0.95, ink, 0.02);
      hood.rotation.x = Math.PI / 2.2;
      outfitG.add(hood);
      [-1, 1].forEach((sx) => {
        outfitG.add(makeMesh(new T.CylinderGeometry(0.02, 0.02, 0.48, 8), M.acc, sx * 0.14, -0.02, 0.42, 1, 1, 1, null, 0));
        outfitG.add(makeMesh(new T.BoxGeometry(0.06, 0.88, 0.06), M.acc, sx * 0.9, -0.4, 0.02, 1, 1, 1, null, 0));
      });
      if (os === "sporty") {
        outfitG.add(makeMesh(new T.BoxGeometry(0.05, 1.0, 0.08), M.white, 0, -0.25, 0.41, 1, 1, 1, null, 0));
      }
    } else if (os === "leather_jacket" || os === "bomber") {
      const collar = makeMesh(new T.TorusGeometry(0.36, 0.09, 10, 24), M.dark, 0, 0.24, 0, 1.1, 0.78, 0.85, ink, 0.015);
      collar.rotation.x = Math.PI / 2;
      outfitG.add(collar);
      outfitG.add(makeMesh(new T.BoxGeometry(0.05, 0.95, 0.08), M.metal, 0.06, -0.22, 0.41, 1, 1, 1, null, 0));
      outfitG.add(makeMesh(new T.BoxGeometry(0.34, 0.72, 0.16), M.acc, -0.04, -0.1, 0.34, 1, 1, 1, null, 0));
      if (os === "bomber") {
        outfitG.add(makeMesh(new T.CylinderGeometry(0.49, 0.49, 0.12, 24), M.dark, 0, -0.72, 0, 1.08, 1, 0.75, null, 0));
      }
    } else if (os === "sweater" || os === "cardigan" || os === "tunic") {
      const neck = makeMesh(new T.TorusGeometry(0.34, 0.1, 12, 26), M.clothL, 0, 0.26, 0, 1.02, 0.9, 0.88, ink, 0.015);
      neck.rotation.x = Math.PI / 2;
      outfitG.add(neck);
      if (os === "cardigan") {
        outfitG.add(makeMesh(new T.BoxGeometry(0.34, 0.95, 0.18), M.white, 0, -0.18, 0.33, 1, 1, 1, null, 0));
      } else if (os === "tunic") {
        outfitG.add(makeMesh(new T.BoxGeometry(1.06, 0.07, 0.76), M.acc, 0, -0.52, 0, 1, 1, 1, null, 0));
      } else {
        outfitG.add(makeMesh(new T.TorusGeometry(0.42, 0.045, 8, 24), M.acc, 0, -0.2, 0.02, 1.38, 0.85, 0.92, null, 0));
      }
    } else if (os === "oxford" || os === "vest_academy") {
      const collar = makeMesh(new T.TorusGeometry(0.34, 0.055, 8, 24), M.white, 0, 0.25, 0.02, 1.06, 0.85, 0.85, ink, 0.014);
      collar.rotation.x = Math.PI / 2;
      outfitG.add(collar);
      // Dasi / pita ramping
      outfitG.add(makeMesh(new T.BoxGeometry(0.11, 0.56, 0.05), M.acc, 0, -0.1, 0.42, 1, 1, 1, null, 0));
      if (os === "vest_academy") {
        outfitG.add(makeMesh(new T.BoxGeometry(0.56, 0.45, 0.12), M.white, 0, 0.05, 0.35, 1, 1, 1, null, 0));
      }
    } else if (os === "kimono" || os === "hanbok") {
      [-1, 1].forEach((sx) => {
        const fold = makeMesh(new T.BoxGeometry(0.16, 0.82, 0.08), M.acc, sx * 0.14, -0.05, 0.38, 1, 1, 1, null, 0);
        fold.rotation.z = sx * 0.38;
        outfitG.add(fold);
      });
      // Obi / sabuk lebar
      outfitG.add(makeMesh(new T.CylinderGeometry(0.5, 0.52, 0.3, 28), M.acc, 0, -0.58, 0, 1.12, 1, 0.76, ink, 0.015));
      outfitG.add(makeMesh(sph, M.white, 0, -0.58, 0.42, 0.11, 0.08, 0.05, null, 0));
    } else if (os === "satin_dress") {
      // Off-shoulder / sweetheart neckline
      outfitG.add(makeMesh(new T.CylinderGeometry(0.46, 0.52, 0.34, 24), M.skin, 0, 0.16, 0, 1.08, 1, 0.7, null, 0));
      const trim = makeMesh(new T.TorusGeometry(0.52, 0.035, 8, 28), M.acc, 0, -0.02, 0.02, 1.12, 0.72, 0.72, null, 0);
      trim.rotation.x = Math.PI / 2;
      outfitG.add(trim);
      outfitG.add(makeMesh(new T.BoxGeometry(0.9, 0.06, 0.68), M.acc, 0, -0.66, 0, 1.12, 1, 0.76, null, 0));
    } else if (os === "techwear") {
      outfitG.add(makeMesh(new T.CylinderGeometry(0.32, 0.36, 0.28, 20), M.dark, 0, 0.25, 0.02, 1.1, 1, 0.92, ink, 0.018));
      [-1, 1].forEach((sx) => {
        const strap = makeMesh(new T.BoxGeometry(0.08, 0.96, 0.08), M.acc, sx * 0.24, -0.22, 0.4, 1, 1, 1, null, 0);
        strap.rotation.z = sx * -0.18;
        outfitG.add(strap);
      });
      outfitG.add(makeMesh(new T.BoxGeometry(0.34, 0.16, 0.08), M.dark, 0, -0.46, 0.43, 1, 1, 1, null, 0));
      outfitG.add(makeMesh(new T.BoxGeometry(0.28, 0.035, 0.09), M.acc, 0, -0.46, 0.44, 1, 1, 1, null, 0));
    }

    /* ---- Kepala (proporsi dewasa/remaja: lebih oval & tirus) ---- */
    headG.add(makeMesh(sph, M.skin, 0, 0, 0, 0.78, 0.86, 0.76, ink, 0.018));
    // Telinga
    [-1, 1].forEach((sx) => {
      headG.add(makeMesh(sph, M.skinShade, sx * 0.76, -0.06, -0.04, 0.1, 0.16, 0.07, ink, 0.012));
    });
    // Hidung halus
    headG.add(makeMesh(sph, M.skinShade, 0, -0.12, 0.74, 0.045, 0.065, 0.04, null, 0));

    /* ---- Mata Almond Proporsional & Berwarna ---- */
    [-1, 1].forEach((sx) => {
      const g = new T.Group();
      g.position.set(sx * 0.29, 0.04, 0.69);
      g.rotation.y = sx * 0.28;
      // Sklera putih
      g.add(makeMesh(sph, flat("#ffffff"), 0, 0, 0, 0.155, 0.12, 0.035, null, 0));
      // Iris berwarna
      g.add(makeMesh(sph, flat(cfg.eyeColor), 0, -0.01, 0.012, 0.095, 0.1, 0.035, null, 0));
      // Pupil
      g.add(makeMesh(sph, flat("#0f172a"), 0, -0.015, 0.02, 0.048, 0.055, 0.035, null, 0));
      // Highlight mata
      g.add(makeMesh(sph, flat("#ffffff"), 0.04, 0.045, 0.032, 0.032, 0.032, 0.025, null, 0));
      // Bulu mata atas tegas
      const lash = makeMesh(new T.BoxGeometry(0.32, 0.036, 0.04), flat("#16111e"), 0, 0.095, 0.022, 1, 1, 1, null, 0);
      lash.rotation.z = -sx * 0.08;
      g.add(lash);
      g.userData = { sx, bx: g.position.x, by: g.position.y };
      headG.add(g);
      eyeG.push(g);

      // Alis rapi
      const br = makeMesh(new T.BoxGeometry(0.24, 0.032, 0.028), flat(hairDark), sx * 0.29, 0.24, 0.68, 1, 1, 1, null, 0);
      br.rotation.y = sx * 0.28;
      br.userData = { sx, y: 0.24 };
      headG.add(br);
      browM.push(br);

      // Perona pipi lembut
      const ch = makeMesh(sph, flat("#f472b6", { transparent: true, opacity: 0.18 }), sx * 0.44, -0.18, 0.56, 0.13, 0.055, 0.025, null, 0);
      ch.rotation.y = sx * 0.5;
      headG.add(ch);
      cheeks.push(ch);
    });

    /* ---- Bibir / Mulut Berwarna Natural ---- */
    mouthLine = new T.Mesh(new T.TorusGeometry(0.088, 0.015, 8, 24, Math.PI), flat("#c96b76"));
    mouthLine.position.set(0, -0.34, 0.68);
    mouthLine.rotation.z = Math.PI;
    headG.add(mouthLine);

    mouthOpen = new T.Mesh(sph, flat("#7a2737"));
    mouthOpen.position.set(0, -0.35, 0.675);
    headG.add(mouthOpen);

    tongue = new T.Mesh(sph, flat("#e07c8b"));
    tongue.position.set(0, -0.38, 0.68);
    headG.add(tongue);

    /* ---- 12 Model Rambut Remaja/Dewasa ---- */
    const hs = cfg.hairStyle || "long_waves";
    // Mahkota kepala dasar
    hairG.add(makeMesh(sph, M.hairD, 0, 0.14, -0.12, 0.86, 0.84, 0.82, ink, 0.018));

    // Poni elegan dewasa (belah samping/tirai)
    if (hs === "short_undercut") {
      [-1, 0, 1].forEach((i) => {
        const b = makeMesh(sph, M.hair, i * 0.24, 0.64 - Math.abs(i) * 0.05, 0.44, 0.24, 0.22, 0.2, ink, 0.015);
        b.rotation.z = -i * 0.25;
        hairG.add(b);
      });
    } else {
      [-2, -1, 1, 2].forEach((i) => {
        const x = i * 0.21;
        const b = makeMesh(sph, M.hair, x, 0.56 - Math.abs(i) * 0.06, 0.55 - Math.abs(i) * 0.07, 0.2, 0.34, 0.13, ink, 0.015);
        b.rotation.z = i * 0.22;
        b.rotation.y = i * 0.16;
        hairG.add(b);
      });
    }

    // Rambut samping framing wajah
    if (hs !== "short_undercut" && hs !== "low_bun") {
      [-1, 1].forEach((sx) => {
        const len = (hs === "sleek_bob" || hs === "messy_fluffy") ? 0.58 : 0.82;
        const lock = makeMesh(sph, M.hair, sx * 0.72, -0.16, 0.2, 0.14, len, 0.22, ink, 0.015);
        lock.rotation.z = -sx * 0.06;
        hairG.add(lock);
      });
    }

    if (hs === "long_waves" || hs === "half_up" || hs === "layered_shag") {
      [-0.48, 0, 0.48].forEach((x, idx) => {
        const p = new T.Group();
        p.position.set(x, -0.2, -0.46);
        for (let j = 0; j < 4; j++) {
          const w = 0.32 - j * 0.035;
          p.add(makeMesh(sph, j % 2 === 0 ? M.hair : M.hairD, Math.sin(j * 1.4 + idx) * 0.06, -j * 0.38, -j * 0.04, w, 0.34, 0.22, ink, 0.015));
        }
        p.userData = { sx: x < 0 ? -1 : 1, phase: idx * 1.3 };
        hairG.add(p);
        tails.push(p);
      });
      if (hs === "half_up") {
        hairG.add(makeMesh(sph, M.acc, 0, 0.62, -0.66, 0.24, 0.11, 0.1, null, 0));
      }
    } else if (hs === "high_ponytail") {
      const p = new T.Group();
      p.position.set(0, 0.62, -0.74);
      p.add(makeMesh(sph, M.acc, 0, 0, 0.1, 0.18, 0.18, 0.12, null, 0));
      for (let j = 0; j < 5; j++) {
        p.add(makeMesh(sph, M.hair, 0, -j * 0.34, -0.1 - j * 0.07, 0.26 - j * 0.035, 0.32, 0.2, ink, 0.015));
      }
      p.userData = { sx: 1, phase: 0.4 };
      hairG.add(p);
      tails.push(p);
    } else if (hs === "low_bun") {
      hairG.add(makeMesh(sph, M.hair, 0, -0.22, -0.82, 0.32, 0.3, 0.28, ink, 0.018));
      hairG.add(makeMesh(new T.TorusGeometry(0.28, 0.045, 8, 22), M.acc, 0, -0.22, -0.72, 1, 1, 1, null, 0));
    } else if (hs === "side_braid") {
      const p = new T.Group();
      p.position.set(0.64, -0.1, -0.1);
      for (let j = 0; j < 5; j++) {
        p.add(makeMesh(sph, j % 2 === 0 ? M.hair : M.hairD, 0.04 * (j % 2 ? 1 : -1), -j * 0.26, j * 0.08, 0.17 - j * 0.018, 0.18, 0.16, ink, 0.012));
      }
      p.add(makeMesh(sph, M.acc, 0, -1.26, 0.36, 0.1, 0.08, 0.08, null, 0));
      p.userData = { sx: 1, phase: 0.8 };
      hairG.add(p);
      tails.push(p);
    } else if (hs === "twin_braids") {
      [-1, 1].forEach((sx, idx) => {
        const p = new T.Group();
        p.position.set(sx * 0.72, -0.05, -0.25);
        for (let j = 0; j < 4; j++) {
          p.add(makeMesh(sph, j % 2 === 0 ? M.hair : M.hairD, sx * 0.04, -j * 0.3, j * 0.05, 0.15, 0.19, 0.15, ink, 0.012));
        }
        p.add(makeMesh(sph, M.acc, sx * 0.04, -1.16, 0.18, 0.1, 0.07, 0.07, null, 0));
        p.userData = { sx, phase: idx * 1.5 };
        hairG.add(p);
        tails.push(p);
      });
    } else if (hs === "sleek_bob" || hs === "shoulder_straight" || hs === "wolf_cut" || hs === "messy_fluffy") {
      const hScale = hs === "shoulder_straight" ? 1.05 : hs === "wolf_cut" ? 0.92 : 0.72;
      hairG.add(makeMesh(new T.CylinderGeometry(0.84, hs === "wolf_cut" ? 0.96 : 0.86, hScale, 28), M.hairD, 0, -0.24 - (hScale - 0.7) * 0.35, -0.22, 1, 1, 0.72, ink, 0.016));
    }

    /* ---- 10 Aksesori ---- */
    const acc = cfg.accessory || "none";
    if (acc === "glasses" || acc === "sunglasses") {
      const lensMat = acc === "sunglasses" ? flat("#0f172a", { transparent: true, opacity: 0.85 }) : flat("#e0f2fe", { transparent: true, opacity: 0.22 });
      [-1, 1].forEach((sx) => {
        const rim = makeMesh(new T.TorusGeometry(0.18, 0.022, 8, 24), M.metal, sx * 0.29, 0.04, 0.77, 1.15, 0.88, 1, null, 0);
        accG.add(rim);
        if (acc === "sunglasses") {
          accG.add(makeMesh(sph, lensMat, sx * 0.29, 0.04, 0.76, 0.2, 0.14, 0.02, null, 0));
        }
      });
      accG.add(makeMesh(new T.BoxGeometry(0.18, 0.022, 0.022), M.metal, 0, 0.06, 0.77, 1, 1, 1, null, 0));
    } else if (acc === "earrings") {
      [-1, 1].forEach((sx) => {
        const hoop = makeMesh(new T.TorusGeometry(0.085, 0.018, 8, 20), M.metal, sx * 0.78, -0.26, -0.02, 1, 1, 1, null, 0);
        hoop.rotation.y = Math.PI / 2;
        accG.add(hoop);
      });
    } else if (acc === "pearl_necklace") {
      for (let i = -4; i <= 4; i++) {
        const a = (i / 4) * 0.9;
        outfitG.add(makeMesh(sph, M.white, Math.sin(a) * 0.34, 0.23 - Math.cos(a) * 0.08, Math.cos(a) * 0.3, 0.042, 0.042, 0.042, null, 0));
      }
    } else if (acc === "choker") {
      const ch = makeMesh(new T.TorusGeometry(0.195, 0.032, 8, 24), M.dark, 0, 0.42, -0.01, 1, 1, 1, null, 0);
      ch.rotation.x = Math.PI / 2;
      bodyG.add(ch);
      bodyG.add(makeMesh(sph, M.metal, 0, 0.42, 0.19, 0.045, 0.045, 0.03, null, 0));
    } else if (acc === "scarf") {
      const sc = makeMesh(new T.TorusGeometry(0.36, 0.13, 12, 28), M.acc, 0, 0.3, 0.02, 1.08, 0.92, 0.9, ink, 0.018);
      sc.rotation.x = Math.PI / 2;
      outfitG.add(sc);
      outfitG.add(makeMesh(new T.BoxGeometry(0.22, 0.68, 0.1), M.acc, 0.22, -0.1, 0.42, 1, 1, 1, ink, 0.014));
    } else if (acc === "headset") {
      const band = makeMesh(new T.TorusGeometry(0.92, 0.042, 10, 38, Math.PI), M.dark, 0, 0.08, -0.06, 1, 1, 1, null, 0);
      accG.add(band);
      [-1, 1].forEach((sx) => {
        const cup = makeMesh(new T.CylinderGeometry(0.24, 0.24, 0.16, 24), M.dark, sx * 0.92, 0.04, -0.06, 1, 1, 1, null, 0);
        cup.rotation.z = Math.PI / 2;
        accG.add(cup);
        const ring = makeMesh(new T.TorusGeometry(0.15, 0.025, 8, 20), M.metal, sx * 1.01, 0.04, -0.06, 1, 1, 1, null, 0);
        ring.rotation.y = Math.PI / 2;
        accG.add(ring);
      });
    } else if (acc === "hair_clip") {
      const clip = makeMesh(new T.BoxGeometry(0.26, 0.06, 0.05), M.metal, -0.45, 0.56, 0.58, 1, 1, 1, null, 0);
      clip.rotation.z = 0.28;
      accG.add(clip);
    } else if (acc === "beret") {
      const br = makeMesh(sph, M.acc, 0.16, 0.92, -0.04, 0.88, 0.24, 0.84, ink, 0.016);
      br.rotation.z = -0.18;
      accG.add(br);
      accG.add(makeMesh(new T.CylinderGeometry(0.03, 0.03, 0.12, 8), M.acc, 0.22, 1.15, -0.04, 1, 1, 1, null, 0));
    }

    // Sinkronkan tema latar orb / preview
    if (window.AzuraLibrary && window.AzuraLibrary.applyThemeBg) {
      window.AzuraLibrary.applyThemeBg(cfg.bgTheme);
    }
  }

  const damp = (c, t, k, dt) => c + (t - c) * (1 - Math.exp(-k * dt));

  function update(dt) {
    const t = S.t, st = S.state, P = MOOD[S.mood] || MOOD.santai;
    S.lvl = damp(S.lvl, S.level, 18, dt);

    let open = P.open, yaw = S.px * 0.34, pitch = S.py * 0.16 + P.pitch, tilt = 0, lid = 0;
    let sm = P.smile, brow = P.brow, eyeS = P.eye, sq = P.squint, lookX = S.px, lookY = -S.py * 0.5;
    let nod = 0, bounce = 0;

    if (st === "speaking") {
      const l = Math.min(1, S.lvl * 1.55);
      open = Math.max(open, Math.min(0.95, l * 1.5 + (l > 0.05 ? 0.18 * Math.abs(Math.sin(t * 13)) : 0)));
      nod = Math.sin(t * 4.8) * 0.025 * l + Math.sin(t * 2.1) * 0.012;
      bounce = l;
      yaw *= 0.45;
    } else if (st === "hearing") {
      tilt = 0.08 + Math.sin(t * 2.2) * 0.018;
      nod = Math.sin(t * 3.0) * 0.016;
      eyeS *= 1.05;
      sm = Math.max(sm, 0.32);
    } else if (st === "thinking") {
      tilt = -0.1; pitch = -0.07; yaw = -0.16; lookX = -0.8; lookY = 0.7; brow = Math.max(brow, 0.18); sm = 0.05;
    } else if (st === "muted") {
      lid = 0.88; pitch = 0.16; sm = 0.18; open = 0; yaw *= 0.25; lookY = -0.5;
    }
    if (st !== "speaking") open = Math.min(open, P.open);

    if (S.blinkT < 0 && t > S.blinkAt) S.blinkT = 0;
    let blink = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt;
      blink = Math.sin(Math.min(1, S.blinkT / 0.16) * Math.PI);
      if (S.blinkT > 0.16) { S.blinkT = -1; S.blinkAt = t + 2.4 + Math.random() * 3.4; }
    }

    E.smile = damp(E.smile, sm, 7, dt);
    E.brow = damp(E.brow, brow, 7, dt);
    E.asym = damp(E.asym, P.asym, 6, dt);
    E.eye = damp(E.eye, eyeS, 9, dt);
    E.squint = damp(E.squint, sq, 9, dt);
    E.open = damp(E.open, open, 26, dt);
    E.yaw = damp(E.yaw, yaw, 5, dt);
    E.pitch = damp(E.pitch, pitch + nod, 6, dt);
    E.tilt = damp(E.tilt, tilt, 5, dt);
    E.lid = damp(E.lid, lid, 6, dt);
    E.lx = damp(E.lx, lookX, 8, dt);
    E.ly = damp(E.ly, lookY, 8, dt);

    headG.rotation.set(E.pitch + Math.sin(t * 0.75) * 0.012, E.yaw + Math.sin(t * 0.5) * 0.03, E.tilt + Math.sin(t * 0.65) * 0.01);
    bodyG.rotation.y = E.yaw * 0.22;
    root.position.y = -0.35 + Math.sin(t * 1.25) * 0.022 - bounce * 0.012;

    const closed = Math.min(1, Math.max(blink, E.lid));
    eyeG.forEach((g) => {
      g.scale.set(E.eye, Math.max(0.08, E.eye * E.squint * (1 - closed)), 1);
      g.position.x = g.userData.bx + E.lx * 0.024;
      g.position.y = g.userData.by + E.ly * 0.018;
    });
    browM.forEach((b) => {
      const sx = b.userData.sx;
      const up = sx > 0 ? E.asym * 0.055 : 0;
      b.rotation.z = -sx * E.brow * 0.3;
      b.position.y = b.userData.y + up + (E.eye - 1) * 0.09 + (st === "thinking" ? 0.025 : 0);
    });

    if (mouthLine && mouthOpen && tongue) {
      const o = E.open;
      mouthLine.visible = o < 0.1;
      const s = E.smile;
      mouthLine.scale.set(1 + 0.35 * Math.abs(s), s >= 0 ? 0.16 + 0.85 * s : -(0.16 + 0.85 * -s), 1);
      mouthLine.position.y = -0.34 + (s < 0 ? -0.02 : 0);
      mouthOpen.visible = tongue.visible = o >= 0.06;
      mouthOpen.scale.set(0.065 + o * 0.04 + Math.max(0, s) * 0.025, 0.012 + o * 0.115, 0.03);
      mouthOpen.position.y = -0.33 - o * 0.045;
      tongue.scale.set(0.042 + o * 0.02, Math.max(0.001, o * 0.04), 0.03);
      tongue.position.y = -0.33 - o * 0.045 - o * 0.042;
    }
    cheeks.forEach((c) => { c.material.opacity = 0.14 + Math.max(0, E.smile) * 0.22; });
    tails.forEach((p) => {
      const { sx, phase } = p.userData;
      p.rotation.z = sx * (0.04 + Math.sin(t * 1.6 + phase) * 0.035 + bounce * Math.sin(t * 8 + phase) * 0.03) - E.tilt * 0.4;
      p.rotation.x = Math.sin(t * 1.3 + phase) * 0.022;
    });
  }

  function size() {
    if (!canvas || !renderer) return;
    const w = canvas.clientWidth || 240, h = canvas.clientHeight || 240;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function init(targetCanvas) {
    T = window.THREE;
    const nextCanvas = targetCanvas || document.getElementById("voice-avatar");
    if (!T || !nextCanvas) return false;
    if (A.ok && canvas === nextCanvas) return true;
    if (renderer) {
      try { renderer.dispose(); } catch {}
      if (ro) try { ro.disconnect(); } catch {}
      A.ok = false;
    }
    canvas = nextCanvas;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (e) { return false; }
    renderer.setClearColor(0x000000, 0);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.65, 8.2);
    camera.lookAt(0, 0.55, 0);
    buildScene();
    size();
    if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(canvas); }
    const stage = document.getElementById("voice");
    if (stage && !stage.dataset.avBound) {
      stage.dataset.avBound = "1";
      stage.addEventListener("pointermove", (e) => {
        S.px = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
        S.py = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
      });
    }
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      A.stop();
      if (canvas && canvas.parentElement) canvas.parentElement.classList.remove("has3d");
    });
    A.ok = true;
    return true;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    S.t += dt;
    update(dt);
    renderer.render(scene, camera);
  }

  A.start = function (targetCanvas) {
    if (!init(targetCanvas)) return false;
    if (canvas && canvas.parentElement) canvas.parentElement.classList.add("has3d");
    if (A.on) { size(); return true; }
    A.on = true;
    last = performance.now();
    size();
    raf = requestAnimationFrame(frame);
    return true;
  };
  A.stop = function () { A.on = false; cancelAnimationFrame(raf); };
  A.setState = function (s) { S.state = s; };
  A.setMood = function (k) { if (MOOD[k]) S.mood = k; };
  A.setLevel = function (v) { S.level = Math.max(0, Math.min(1, v || 0)); };
  A.applyStyle = function (cfg) {
    A.style = { ...DEFAULT_STYLE, ...(A.style || {}), ...(cfg || {}) };
    try { localStorage.setItem("azura_avatar_style", JSON.stringify(A.style)); } catch {}
    if (A.ok) rebuildCharacter();
  };
  A.getStyle = function () { return { ...DEFAULT_STYLE, ...(A.style || {}) }; };
  A.DEFAULT_STYLE = DEFAULT_STYLE;

  // Muat gaya tersimpan jika ada
  try {
    const saved = JSON.parse(localStorage.getItem("azura_avatar_style") || "null");
    if (saved && typeof saved === "object") A.style = { ...DEFAULT_STYLE, ...saved };
  } catch {}
})();
