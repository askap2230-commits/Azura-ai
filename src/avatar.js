/* ===== Azura 3D v1.2.0 — Smooth Stylized Full-Body Character (Studio Edition) =====
   PBR MeshStandardMaterial halus (kulit matte lembut, kain satin, logam berkilau),
   tanpa garis tinta kasar "AI slop", tubuh penuh dari kepala sampai sepatu,
   rotasi 360° (turntable) + preset kamera (Wajah / Setengah / Penuh). */
(function () {
  "use strict";
  const A = { ok: false, on: false, style: null, camMode: "full" };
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
    pantsColor: "#1f2937",
    shoeColor: "#f8fafc",
    accessory: "earrings",
    bgTheme: "ocean",
    heightScale: 1.0,
    shoulderScale: 1.0,
  };

  A.style = { ...DEFAULT_STYLE };

  const S = {
    state: "idle", mood: "santai", level: 0, lvl: 0, t: 0, px: 0, py: 0,
    blinkAt: 2.8, blinkT: -1,
    rotY: 0, targetRotY: 0, camY: 0.45, camZ: 7.4, lookY: 0.3,
    tCamY: 0.45, tCamZ: 7.4, tLookY: 0.3,
    dragging: false, lastX: 0,
  };
  const E = { smile: 0.36, brow: 0, asym: 0, eye: 1, squint: 0.92, open: 0, yaw: 0, pitch: 0, tilt: 0, lid: 0, lx: 0, ly: 0 };

  const MOOD = {
    senang:   { smile: 0.72, brow: 0,     asym: 0,    eye: 1.0,  squint: 0.88, open: 0,    pitch: 0 },
    semangat: { smile: 0.94, brow: -0.06, asym: 0,    eye: 1.06, squint: 0.94, open: 0.1,  pitch: -0.03 },
    peduli:   { smile: 0.3,  brow: 0.32,  asym: 0,    eye: 1.0,  squint: 0.96, open: 0,    pitch: 0.03 },
    sedih:    { smile: -0.4, brow: 0.72,  asym: 0,    eye: 0.92, squint: 0.9,  open: 0,    pitch: 0.07 },
    kaget:    { smile: 0,    brow: -0.22, asym: 0,    eye: 1.15, squint: 1.0,  open: 0.42, pitch: -0.04 },
    mikir:    { smile: 0.06, brow: 0.16,  asym: 0.5,  eye: 0.98, squint: 0.95, open: 0,    pitch: -0.04 },
    bangga:   { smile: 0.62, brow: -0.12, asym: 0,    eye: 1.0,  squint: 0.86, open: 0,    pitch: -0.06 },
    santai:   { smile: 0.36, brow: 0,     asym: 0,    eye: 1.0,  squint: 0.92, open: 0,    pitch: 0 },
    tawa:     { smile: 1.0,  brow: 0,     asym: 0,    eye: 1.0,  squint: 0.48, open: 0.38, pitch: -0.03 },
  };

  let T, renderer, scene, camera, root, charG, bodyG, headG, hairG, outfitG, legsG, accG, plinthG;
  let canvas, raf = 0, last = 0, ro = null;
  let eyeG = [], browM = [], mouthLine, mouthOpen, tongue, cheeks = [], tails = [];

  function shadeHex(hex, amt) {
    const c = parseInt(String(hex || "#888888").replace("#", ""), 16);
    const r = Math.max(0, Math.min(255, ((c >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((c >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (c & 255) + amt));
    return (r << 16) | (g << 8) | b;
  }

  // Material PBR halus & artistik (no harsh AI slop outlines)
  function skinMat(hex) {
    return new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: 0.68, metalness: 0.02 });
  }
  function fabricMat(hex, rough) {
    return new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: rough == null ? 0.62 : rough, metalness: 0.06 });
  }
  function hairMat(hex) {
    return new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: 0.38, metalness: 0.14 });
  }
  function metalMat(hex) {
    return new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: 0.22, metalness: 0.82 });
  }
  function clearGroup(g) {
    while (g.children.length) {
      const ch = g.children.pop();
      if (ch.geometry && ch.geometry.dispose) ch.geometry.dispose();
    }
  }
  function place(geo, mat, x, y, z, sx, sy, sz) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    return m;
  }

  function buildScene() {
    root = new T.Group();
    scene.add(root);

    charG = new T.Group();
    root.add(charG);

    bodyG = new T.Group();
    outfitG = new T.Group();
    legsG = new T.Group();
    bodyG.add(outfitG);
    bodyG.add(legsG);
    charG.add(bodyG);

    headG = new T.Group();
    headG.position.set(0, 1.56, 0);
    charG.add(headG);

    hairG = new T.Group();
    accG = new T.Group();
    headG.add(hairG);
    headG.add(accG);

    // Podium studio melingkar halus ala showcase karakter modern
    plinthG = new T.Group();
    plinthG.position.set(0, -1.86, 0);
    const base = place(new T.CylinderGeometry(1.18, 1.28, 0.12, 48), fabricMat("#1e293b", 0.35), 0, 0, 0);
    const ring = place(new T.TorusGeometry(1.19, 0.018, 12, 64), metalMat("#60a5fa"), 0, 0.06, 0);
    ring.rotation.x = Math.PI / 2;
    plinthG.add(base, ring);
    root.add(plinthG);

    // Studio 3-point + hemisphere lighting (halus, dimensional, hangat & bersih)
    scene.add(new T.HemisphereLight(0xf8fafc, 0x334155, 0.85));
    const key = new T.DirectionalLight(0xfff5e9, 1.1);
    key.position.set(3.2, 4.8, 5.0);
    scene.add(key);
    const fill = new T.DirectionalLight(0xbfdbfe, 0.55);
    fill.position.set(-3.5, 2.0, 2.8);
    scene.add(fill);
    const rim = new T.DirectionalLight(0x93c5fd, 0.72);
    rim.position.set(-2.0, 3.0, -4.2);
    scene.add(rim);

    rebuildCharacter();
  }

  function rebuildCharacter() {
    if (!T || !charG) return;
    const cfg = { ...DEFAULT_STYLE, ...(A.style || {}) };
    const hScale = Math.max(0.92, Math.min(1.12, Number(cfg.heightScale) || 1.0));
    const sScale = Math.max(0.9, Math.min(1.14, Number(cfg.shoulderScale) || 1.0));

    const M = {
      skin: skinMat(cfg.skin),
      skinShade: skinMat(shadeHex(cfg.skin, -18)),
      hair: hairMat(cfg.hairColor),
      hairD: hairMat(shadeHex(cfg.hairColor, -28)),
      cloth: fabricMat(cfg.outfitColor, 0.58),
      clothD: fabricMat(shadeHex(cfg.outfitColor, -24), 0.68),
      clothL: fabricMat(shadeHex(cfg.outfitColor, 26), 0.52),
      pants: fabricMat(cfg.pantsColor || shadeHex(cfg.outfitColor, -42), 0.66),
      shoe: fabricMat(cfg.shoeColor || "#f8fafc", 0.36),
      acc: fabricMat(cfg.accentColor, 0.42),
      white: fabricMat("#f8fafc", 0.52),
      dark: fabricMat("#1e293b", 0.5),
      metal: metalMat(cfg.accentColor),
    };

    const sph = new T.SphereGeometry(1, 36, 26);

    clearGroup(outfitG);
    clearGroup(legsG);
    clearGroup(hairG);
    clearGroup(accG);
    for (let i = bodyG.children.length - 1; i >= 0; i--) {
      if (bodyG.children[i] !== outfitG && bodyG.children[i] !== legsG) bodyG.remove(bodyG.children[i]);
    }
    for (let i = headG.children.length - 1; i >= 0; i--) {
      if (headG.children[i] !== hairG && headG.children[i] !== accG) headG.remove(headG.children[i]);
    }
    eyeG = []; browM = []; cheeks = []; tails = [];

    charG.scale.set(1, hScale, 1);

    /* ---- Leher halus & Torso proporsional remaja/dewasa ---- */
    bodyG.add(place(new T.CylinderGeometry(0.14, 0.17, 0.48, 28), M.skin, 0, 0.72, -0.02));
    // Bahu & dada sculpted
    outfitG.add(place(new T.CylinderGeometry(0.5 * sScale, 0.39, 0.92, 36), M.cloth, 0, 0.08, 0, 1.08, 1, 0.68));
    // Pinggang & pinggul
    outfitG.add(place(new T.CylinderGeometry(0.39, 0.46, 0.52, 36), M.clothD, 0, -0.58, 0, 1.06, 1, 0.7));

    // Lengan halus + tangan
    [-1, 1].forEach((sx) => {
      const shX = sx * 0.59 * sScale;
      outfitG.add(place(sph, M.cloth, shX, 0.44, 0, 0.21, 0.19, 0.2));
      const upperArm = place(new T.CylinderGeometry(0.135, 0.115, 0.64, 24), M.cloth, shX + sx * 0.08, 0.08, 0.01);
      upperArm.rotation.z = sx * 0.12;
      outfitG.add(upperArm);
      const foreArm = place(new T.CylinderGeometry(0.11, 0.09, 0.56, 24), M.cloth, shX + sx * 0.15, -0.44, 0.04);
      foreArm.rotation.z = sx * 0.06;
      foreArm.rotation.x = -0.08;
      outfitG.add(foreArm);
      // Manset aksen
      outfitG.add(place(new T.CylinderGeometry(0.098, 0.095, 0.06, 24), M.acc, shX + sx * 0.16, -0.7, 0.06));
      // Tangan halus
      outfitG.add(place(sph, M.skin, shX + sx * 0.17, -0.82, 0.07, 0.085, 0.11, 0.075));
    });

    /* ---- Kaki Penuh + Sepatu Modern (terlihat saat rotasi 360°!) ---- */
    [-1, 1].forEach((sx) => {
      const lx = sx * 0.22;
      // Celana / rok bawah
      legsG.add(place(new T.CylinderGeometry(0.18, 0.13, 0.92, 26), M.pants, lx, -1.08, 0));
      // Pergelangan / betis bawah
      legsG.add(place(new T.CylinderGeometry(0.115, 0.095, 0.24, 22), M.skin, lx, -1.58, 0));
      // Sepatu / sneaker stylish
      legsG.add(place(sph, M.shoe, lx, -1.72, 0.1, 0.135, 0.09, 0.25));
      legsG.add(place(new T.BoxGeometry(0.24, 0.055, 0.44), M.dark, lx, -1.79, 0.08));
      legsG.add(place(new T.BoxGeometry(0.25, 0.028, 0.18), M.acc, lx, -1.72, 0.06));
    });

    /* ---- Detail 16 Gaya Pakaian ---- */
    const os = cfg.outfitStyle || "blazer";
    if (os === "blazer" || os === "crop_blazer") {
      outfitG.add(place(new T.BoxGeometry(0.34, 0.62, 0.2), M.white, 0, 0.18, 0.24));
      [-1, 1].forEach((sx) => {
        const lapel = place(new T.BoxGeometry(0.13, 0.6, 0.08), M.clothL, sx * 0.17, 0.2, 0.3);
        lapel.rotation.z = sx * 0.24;
        outfitG.add(lapel);
      });
      [-0.08, -0.26].forEach((y) => outfitG.add(place(sph, M.metal, 0, y, 0.34, 0.036, 0.036, 0.024)));
      if (os === "crop_blazer") {
        outfitG.add(place(new T.CylinderGeometry(0.42, 0.42, 0.06, 28), M.acc, 0, -0.34, 0, 1.07, 1, 0.72));
      }
    } else if (os === "trench_coat") {
      const collar = place(new T.TorusGeometry(0.34, 0.065, 14, 32), M.clothL, 0, 0.52, -0.02, 1.1, 0.8, 0.86);
      collar.rotation.x = Math.PI / 2;
      outfitG.add(collar);
      outfitG.add(place(new T.BoxGeometry(0.9, 0.085, 0.64), M.acc, 0, -0.32, 0));
      [-0.12, 0.12].forEach((x) => {
        [0.14, -0.06].forEach((y) => outfitG.add(place(sph, M.metal, x, y, 0.34, 0.032, 0.032, 0.02)));
      });
    } else if (os === "hoodie" || os === "sporty") {
      const hood = place(new T.TorusGeometry(0.36, 0.11, 14, 32), M.clothL, 0, 0.5, -0.08, 1.05, 0.84, 0.92);
      hood.rotation.x = Math.PI / 2.2;
      outfitG.add(hood);
      [-1, 1].forEach((sx) => {
        outfitG.add(place(new T.CylinderGeometry(0.016, 0.016, 0.4, 10), M.acc, sx * 0.11, 0.24, 0.35));
      });
      if (os === "sporty") {
        outfitG.add(place(new T.BoxGeometry(0.045, 0.86, 0.06), M.white, 0, 0.06, 0.33));
      }
    } else if (os === "leather_jacket" || os === "bomber") {
      const collar = place(new T.TorusGeometry(0.3, 0.072, 12, 28), M.dark, 0, 0.52, 0, 1.06, 0.78, 0.82);
      collar.rotation.x = Math.PI / 2;
      outfitG.add(collar);
      outfitG.add(place(new T.BoxGeometry(0.04, 0.84, 0.06), M.metal, 0.05, 0.08, 0.34));
      outfitG.add(place(new T.BoxGeometry(0.28, 0.62, 0.14), M.acc, -0.03, 0.18, 0.27));
      if (os === "bomber") outfitG.add(place(new T.CylinderGeometry(0.42, 0.42, 0.1, 28), M.dark, 0, -0.34, 0, 1.06, 1, 0.72));
    } else if (os === "sweater" || os === "cardigan" || os === "tunic") {
      const neck = place(new T.TorusGeometry(0.28, 0.08, 14, 30), M.clothL, 0, 0.52, 0, 1.0, 0.88, 0.84);
      neck.rotation.x = Math.PI / 2;
      outfitG.add(neck);
      if (os === "cardigan") outfitG.add(place(new T.BoxGeometry(0.28, 0.82, 0.14), M.white, 0, 0.08, 0.28));
      else if (os === "tunic") outfitG.add(place(new T.BoxGeometry(0.9, 0.06, 0.64), M.acc, 0, -0.22, 0));
      else outfitG.add(place(new T.TorusGeometry(0.36, 0.036, 10, 28), M.acc, 0, 0.08, 0.02, 1.32, 0.82, 0.88));
    } else if (os === "oxford" || os === "vest_academy") {
      const collar = place(new T.TorusGeometry(0.28, 0.048, 10, 28), M.white, 0, 0.52, 0.02, 1.04, 0.84, 0.82);
      collar.rotation.x = Math.PI / 2;
      outfitG.add(collar);
      outfitG.add(place(new T.BoxGeometry(0.09, 0.48, 0.04), M.acc, 0, 0.2, 0.34));
      if (os === "vest_academy") outfitG.add(place(new T.BoxGeometry(0.46, 0.4, 0.1), M.white, 0, 0.3, 0.29));
    } else if (os === "kimono" || os === "hanbok") {
      [-1, 1].forEach((sx) => {
        const fold = place(new T.BoxGeometry(0.14, 0.72, 0.07), M.acc, sx * 0.12, 0.22, 0.31);
        fold.rotation.z = sx * 0.36;
        outfitG.add(fold);
      });
      outfitG.add(place(new T.CylinderGeometry(0.42, 0.44, 0.24, 32), M.acc, 0, -0.26, 0, 1.08, 1, 0.72));
      outfitG.add(place(sph, M.white, 0, -0.26, 0.34, 0.085, 0.065, 0.04));
    } else if (os === "satin_dress") {
      outfitG.add(place(new T.CylinderGeometry(0.38, 0.44, 0.28, 28), M.skin, 0, 0.44, 0, 1.04, 1, 0.68));
      const trim = place(new T.TorusGeometry(0.44, 0.028, 10, 32), M.acc, 0, 0.28, 0.02, 1.08, 0.7, 0.7);
      trim.rotation.x = Math.PI / 2;
      outfitG.add(trim);
      outfitG.add(place(new T.CylinderGeometry(0.44, 0.64, 0.78, 36), M.cloth, 0, -0.78, 0, 1.08, 1, 0.76));
    } else if (os === "techwear") {
      outfitG.add(place(new T.CylinderGeometry(0.28, 0.31, 0.24, 24), M.dark, 0, 0.52, 0.02, 1.06, 1, 0.9));
      [-1, 1].forEach((sx) => {
        const strap = place(new T.BoxGeometry(0.065, 0.84, 0.065), M.acc, sx * 0.2, 0.1, 0.33);
        strap.rotation.z = sx * -0.18;
        outfitG.add(strap);
      });
      outfitG.add(place(new T.BoxGeometry(0.28, 0.14, 0.07), M.dark, 0, -0.18, 0.35));
      outfitG.add(place(new T.BoxGeometry(0.24, 0.028, 0.08), M.acc, 0, -0.18, 0.36));
    }

    /* ---- Kepala Halus Sculpted (Proporsi Remaja/Dewasa) ---- */
    headG.add(place(sph, M.skin, 0, 0, 0, 0.64, 0.72, 0.62));
    // Telinga
    [-1, 1].forEach((sx) => headG.add(place(sph, M.skinShade, sx * 0.62, -0.05, -0.03, 0.085, 0.13, 0.055)));
    // Hidung halus
    headG.add(place(sph, M.skinShade, 0, -0.1, 0.61, 0.036, 0.052, 0.032));

    /* ---- Mata Almond Berwarna & Glossy ---- */
    [-1, 1].forEach((sx) => {
      const g = new T.Group();
      g.position.set(sx * 0.23, 0.035, 0.56);
      g.rotation.y = sx * 0.26;
      g.add(place(sph, new T.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 0, 0.125, 0.095, 0.03));
      g.add(place(sph, new T.MeshBasicMaterial({ color: new T.Color(cfg.eyeColor) }), 0, -0.006, 0.012, 0.078, 0.082, 0.03));
      g.add(place(sph, new T.MeshBasicMaterial({ color: 0x0f172a }), 0, -0.01, 0.02, 0.038, 0.044, 0.03));
      g.add(place(sph, new T.MeshBasicMaterial({ color: 0xffffff }), 0.032, 0.035, 0.028, 0.025, 0.025, 0.02));
      const lash = place(new T.BoxGeometry(0.25, 0.028, 0.032), new T.MeshBasicMaterial({ color: 0x1e1828 }), 0, 0.078, 0.018);
      lash.rotation.z = -sx * 0.07;
      g.add(lash);
      g.userData = { sx, bx: g.position.x, by: g.position.y };
      headG.add(g);
      eyeG.push(g);

      const br = place(new T.BoxGeometry(0.19, 0.025, 0.024), new T.MeshBasicMaterial({ color: shadeHex(cfg.hairColor, -24) }), sx * 0.23, 0.2, 0.55);
      br.rotation.y = sx * 0.26;
      br.userData = { sx, y: 0.2 };
      headG.add(br);
      browM.push(br);

      const ch = place(sph, new T.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.14 }), sx * 0.36, -0.15, 0.45, 0.1, 0.045, 0.02);
      ch.rotation.y = sx * 0.46;
      headG.add(ch);
      cheeks.push(ch);
    });

    /* ---- Mulut / Bibir Natural ---- */
    mouthLine = new T.Mesh(new T.TorusGeometry(0.072, 0.013, 10, 28, Math.PI), new T.MeshBasicMaterial({ color: 0xc96b76 }));
    mouthLine.position.set(0, -0.28, 0.56);
    mouthLine.rotation.z = Math.PI;
    headG.add(mouthLine);
    mouthOpen = new T.Mesh(sph, new T.MeshBasicMaterial({ color: 0x7a2737 }));
    mouthOpen.position.set(0, -0.29, 0.555);
    headG.add(mouthOpen);
    tongue = new T.Mesh(sph, new T.MeshBasicMaterial({ color: 0xe07c8b }));
    tongue.position.set(0, -0.31, 0.56);
    headG.add(tongue);

    /* ---- 12 Model Rambut Halus Sculpted ---- */
    const hs = cfg.hairStyle || "long_waves";
    hairG.add(place(sph, M.hairD, 0, 0.12, -0.1, 0.72, 0.7, 0.68));
    if (hs === "short_undercut") {
      [-1, 0, 1].forEach((i) => {
        const b = place(sph, M.hair, i * 0.2, 0.54 - Math.abs(i) * 0.04, 0.36, 0.2, 0.18, 0.16);
        b.rotation.z = -i * 0.22;
        hairG.add(b);
      });
    } else {
      [-2, -1, 1, 2].forEach((i) => {
        const b = place(sph, M.hair, i * 0.17, 0.46 - Math.abs(i) * 0.05, 0.45 - Math.abs(i) * 0.06, 0.16, 0.28, 0.11);
        b.rotation.z = i * 0.22;
        b.rotation.y = i * 0.15;
        hairG.add(b);
      });
    }
    if (hs !== "short_undercut" && hs !== "low_bun") {
      [-1, 1].forEach((sx) => {
        const len = (hs === "sleek_bob" || hs === "messy_fluffy") ? 0.46 : 0.68;
        const lock = place(sph, M.hair, sx * 0.59, -0.12, 0.16, 0.115, len, 0.18);
        lock.rotation.z = -sx * 0.06;
        hairG.add(lock);
      });
    }
    if (hs === "long_waves" || hs === "half_up" || hs === "layered_shag") {
      [-0.38, 0, 0.38].forEach((x, idx) => {
        const p = new T.Group();
        p.position.set(x, -0.18, -0.38);
        for (let j = 0; j < 4; j++) {
          p.add(place(sph, j % 2 === 0 ? M.hair : M.hairD, Math.sin(j * 1.4 + idx) * 0.05, -j * 0.32, -j * 0.03, 0.26 - j * 0.03, 0.28, 0.18));
        }
        p.userData = { sx: x < 0 ? -1 : 1, phase: idx * 1.3 };
        hairG.add(p);
        tails.push(p);
      });
      if (hs === "half_up") hairG.add(place(sph, M.acc, 0, 0.52, -0.56, 0.2, 0.09, 0.09));
    } else if (hs === "high_ponytail") {
      const p = new T.Group();
      p.position.set(0, 0.52, -0.62);
      p.add(place(sph, M.acc, 0, 0, 0.08, 0.14, 0.14, 0.1));
      for (let j = 0; j < 5; j++) p.add(place(sph, M.hair, 0, -j * 0.28, -0.08 - j * 0.06, 0.22 - j * 0.03, 0.26, 0.16));
      p.userData = { sx: 1, phase: 0.4 };
      hairG.add(p); tails.push(p);
    } else if (hs === "low_bun") {
      hairG.add(place(sph, M.hair, 0, -0.18, -0.68, 0.26, 0.24, 0.22));
      hairG.add(place(new T.TorusGeometry(0.22, 0.038, 10, 24), M.acc, 0, -0.18, -0.6));
    } else if (hs === "side_braid") {
      const p = new T.Group();
      p.position.set(0.52, -0.08, -0.08);
      for (let j = 0; j < 5; j++) p.add(place(sph, j % 2 === 0 ? M.hair : M.hairD, 0.03 * (j % 2 ? 1 : -1), -j * 0.22, j * 0.07, 0.14 - j * 0.014, 0.15, 0.13));
      p.add(place(sph, M.acc, 0, -1.04, 0.3, 0.08, 0.06, 0.06));
      p.userData = { sx: 1, phase: 0.8 };
      hairG.add(p); tails.push(p);
    } else if (hs === "twin_braids") {
      [-1, 1].forEach((sx, idx) => {
        const p = new T.Group();
        p.position.set(sx * 0.58, -0.04, -0.2);
        for (let j = 0; j < 4; j++) p.add(place(sph, j % 2 === 0 ? M.hair : M.hairD, sx * 0.03, -j * 0.24, j * 0.04, 0.12, 0.16, 0.12));
        p.add(place(sph, M.acc, sx * 0.03, -0.94, 0.14, 0.08, 0.06, 0.06));
        p.userData = { sx, phase: idx * 1.5 };
        hairG.add(p); tails.push(p);
      });
    } else {
      const hScale = hs === "shoulder_straight" ? 0.88 : hs === "wolf_cut" ? 0.78 : 0.62;
      hairG.add(place(new T.CylinderGeometry(0.68, hs === "wolf_cut" ? 0.78 : 0.7, hScale, 32), M.hairD, 0, -0.2 - (hScale - 0.6) * 0.3, -0.18, 1, 1, 0.72));
    }

    /* ---- 10 Aksesori ---- */
    const acc = cfg.accessory || "none";
    if (acc === "glasses" || acc === "sunglasses") {
      const lensMat = acc === "sunglasses" ? new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.88 }) : null;
      [-1, 1].forEach((sx) => {
        accG.add(place(new T.TorusGeometry(0.145, 0.018, 10, 26), M.metal, sx * 0.23, 0.035, 0.63, 1.15, 0.86, 1));
        if (lensMat) accG.add(place(sph, lensMat, sx * 0.23, 0.035, 0.62, 0.16, 0.115, 0.018));
      });
      accG.add(place(new T.BoxGeometry(0.14, 0.018, 0.018), M.metal, 0, 0.05, 0.63));
    } else if (acc === "earrings") {
      [-1, 1].forEach((sx) => {
        const hoop = place(new T.TorusGeometry(0.072, 0.015, 10, 22), M.metal, sx * 0.64, -0.21, -0.02);
        hoop.rotation.y = Math.PI / 2;
        accG.add(hoop);
      });
    } else if (acc === "pearl_necklace") {
      for (let i = -4; i <= 4; i++) {
        const a = (i / 4) * 0.9;
        outfitG.add(place(sph, M.white, Math.sin(a) * 0.28, 0.48 - Math.cos(a) * 0.06, Math.cos(a) * 0.24, 0.035, 0.035, 0.035));
      }
    } else if (acc === "choker") {
      const ch = place(new T.TorusGeometry(0.16, 0.026, 10, 28), M.dark, 0, 0.66, -0.01);
      ch.rotation.x = Math.PI / 2;
      bodyG.add(ch);
      bodyG.add(place(sph, M.metal, 0, 0.66, 0.16, 0.038, 0.038, 0.025));
    } else if (acc === "scarf") {
      const sc = place(new T.TorusGeometry(0.3, 0.1, 14, 30), M.acc, 0, 0.56, 0.02, 1.06, 0.9, 0.86);
      sc.rotation.x = Math.PI / 2;
      outfitG.add(sc);
      outfitG.add(place(new T.BoxGeometry(0.18, 0.56, 0.085), M.acc, 0.18, 0.2, 0.34));
    } else if (acc === "headset") {
      accG.add(place(new T.TorusGeometry(0.75, 0.035, 12, 42, Math.PI), M.dark, 0, 0.06, -0.05));
      [-1, 1].forEach((sx) => {
        const cup = place(new T.CylinderGeometry(0.2, 0.2, 0.14, 28), M.dark, sx * 0.75, 0.03, -0.05);
        cup.rotation.z = Math.PI / 2;
        accG.add(cup);
        const ring = place(new T.TorusGeometry(0.125, 0.022, 10, 24), M.metal, sx * 0.82, 0.03, -0.05);
        ring.rotation.y = Math.PI / 2;
        accG.add(ring);
      });
    } else if (acc === "hair_clip") {
      const clip = place(new T.BoxGeometry(0.22, 0.048, 0.042), M.metal, -0.37, 0.47, 0.48);
      clip.rotation.z = 0.26;
      accG.add(clip);
    } else if (acc === "beret") {
      const br = place(sph, M.acc, 0.14, 0.76, -0.03, 0.74, 0.2, 0.7);
      br.rotation.z = -0.18;
      accG.add(br);
      accG.add(place(new T.CylinderGeometry(0.025, 0.025, 0.1, 10), M.acc, 0.19, 0.95, -0.03));
    }

    if (window.AzuraLibrary && window.AzuraLibrary.applyThemeBg) {
      window.AzuraLibrary.applyThemeBg(cfg.bgTheme);
    }
  }

  const damp = (c, t, k, dt) => c + (t - c) * (1 - Math.exp(-k * dt));

  function update(dt) {
    const t = S.t, st = S.state, P = MOOD[S.mood] || MOOD.santai;
    S.lvl = damp(S.lvl, S.level, 18, dt);
    S.rotY = damp(S.rotY, S.targetRotY, 10, dt);
    S.camY = damp(S.camY, S.tCamY, 8, dt);
    S.camZ = damp(S.camZ, S.tCamZ, 8, dt);
    S.lookY = damp(S.lookY, S.tLookY, 8, dt);

    if (camera) {
      camera.position.set(0, S.camY, S.camZ);
      camera.lookAt(0, S.lookY, 0);
    }
    if (charG) charG.rotation.y = S.rotY;

    let open = P.open, yaw = S.px * 0.28, pitch = S.py * 0.12 + P.pitch, tilt = 0, lid = 0;
    let sm = P.smile, brow = P.brow, eyeS = P.eye, sq = P.squint, lookX = S.px, lookY = -S.py * 0.45;
    let nod = 0, bounce = 0;

    if (st === "speaking") {
      const l = Math.min(1, S.lvl * 1.55);
      open = Math.max(open, Math.min(0.9, l * 1.45 + (l > 0.05 ? 0.16 * Math.abs(Math.sin(t * 13)) : 0)));
      nod = Math.sin(t * 4.5) * 0.022 * l;
      bounce = l;
      yaw *= 0.4;
    } else if (st === "hearing") {
      tilt = 0.06 + Math.sin(t * 2.2) * 0.015;
      nod = Math.sin(t * 3.0) * 0.014;
      eyeS *= 1.04;
      sm = Math.max(sm, 0.34);
    } else if (st === "thinking") {
      tilt = -0.08; pitch = -0.06; yaw = -0.14; lookX = -0.7; lookY = 0.6; brow = Math.max(brow, 0.16);
    } else if (st === "muted") {
      lid = 0.88; pitch = 0.14; open = 0; yaw *= 0.25;
    }
    if (st !== "speaking") open = Math.min(open, P.open);

    if (S.blinkT < 0 && t > S.blinkAt) S.blinkT = 0;
    let blink = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt;
      blink = Math.sin(Math.min(1, S.blinkT / 0.16) * Math.PI);
      if (S.blinkT > 0.16) { S.blinkT = -1; S.blinkAt = t + 2.5 + Math.random() * 3.2; }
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

    headG.rotation.set(E.pitch + Math.sin(t * 0.75) * 0.01, E.yaw + Math.sin(t * 0.5) * 0.025, E.tilt + Math.sin(t * 0.65) * 0.008);
    bodyG.rotation.y = E.yaw * 0.16;
    charG.position.y = Math.sin(t * 1.3) * 0.018 - bounce * 0.008;

    const closed = Math.min(1, Math.max(blink, E.lid));
    eyeG.forEach((g) => {
      g.scale.set(E.eye, Math.max(0.08, E.eye * E.squint * (1 - closed)), 1);
      g.position.x = g.userData.bx + E.lx * 0.02;
      g.position.y = g.userData.by + E.ly * 0.014;
    });
    browM.forEach((b) => {
      const sx = b.userData.sx;
      const up = sx > 0 ? E.asym * 0.045 : 0;
      b.rotation.z = -sx * E.brow * 0.28;
      b.position.y = b.userData.y + up + (E.eye - 1) * 0.07;
    });
    if (mouthLine && mouthOpen && tongue) {
      const o = E.open;
      mouthLine.visible = o < 0.1;
      const s = E.smile;
      mouthLine.scale.set(1 + 0.32 * Math.abs(s), s >= 0 ? 0.16 + 0.8 * s : -(0.16 + 0.8 * -s), 1);
      mouthLine.position.y = -0.28 + (s < 0 ? -0.018 : 0);
      mouthOpen.visible = tongue.visible = o >= 0.06;
      mouthOpen.scale.set(0.055 + o * 0.032 + Math.max(0, s) * 0.02, 0.01 + o * 0.095, 0.025);
      mouthOpen.position.y = -0.27 - o * 0.036;
      tongue.scale.set(0.034 + o * 0.018, Math.max(0.001, o * 0.032), 0.025);
      tongue.position.y = -0.27 - o * 0.036 - o * 0.034;
    }
    cheeks.forEach((c) => { c.material.opacity = 0.1 + Math.max(0, E.smile) * 0.16; });
    tails.forEach((p) => {
      const { sx, phase } = p.userData;
      p.rotation.z = sx * (0.03 + Math.sin(t * 1.5 + phase) * 0.028 + bounce * Math.sin(t * 8 + phase) * 0.024) - E.tilt * 0.35;
      p.rotation.x = Math.sin(t * 1.2 + phase) * 0.018;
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

  function attachOrbit(el) {
    if (!el || el.dataset.orbitBound) return;
    el.dataset.orbitBound = "1";
    el.style.cursor = "grab";
    el.addEventListener("pointerdown", (e) => {
      S.dragging = true;
      S.lastX = e.clientX;
      el.style.cursor = "grabbing";
      if (el.setPointerCapture) try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener("pointermove", (e) => {
      if (!S.dragging) return;
      const dx = e.clientX - S.lastX;
      S.lastX = e.clientX;
      S.targetRotY += dx * 0.012;
    });
    const end = () => { S.dragging = false; el.style.cursor = "grab"; };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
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
    if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(28, 1, 0.1, 60);
    buildScene();
    A.setCameraMode(nextCanvas.id === "cl-preview-canvas" ? "full" : "bust");
    size();
    attachOrbit(nextCanvas);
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

  A.setCameraMode = function (mode) {
    A.camMode = mode || "full";
    if (mode === "face") {
      S.tCamY = 1.62; S.tCamZ = 3.05; S.tLookY = 1.54;
      if (plinthG) plinthG.visible = false;
    } else if (mode === "bust") {
      S.tCamY = 0.85; S.tCamZ = 5.4; S.tLookY = 0.72;
      if (plinthG) plinthG.visible = false;
    } else {
      S.tCamY = 0.25; S.tCamZ = 9.0; S.tLookY = 0.02;
      if (plinthG) plinthG.visible = true;
    }
  };
  A.resetView = function () { S.targetRotY = 0; };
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

  try {
    const saved = JSON.parse(localStorage.getItem("azura_avatar_style") || "null");
    if (saved && typeof saved === "object") A.style = { ...DEFAULT_STYLE, ...saved };
  } catch {}
})();
