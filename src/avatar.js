/* ===== Azura 3D v1.3.0 — True 3D Anime VTuber Character =====
   - Wajah anime tirus halus dengan mata bertekstur CanvasTexture resolusi tinggi
     (iris gradasi, pupil tajam, dual highlight berkilau, bulu mata melengkung).
   - Rambut anime berlapis dengan helaian poni/samping meruncing (bukan bola polos!).
   - Shader toon/cel anime lembut + cahaya pastel studio (bukan hitam-putih / garis kasar).
   - Tubuh penuh (kepala sampai sepatu/boots), putar 360°, & kompatibel 1.024+ outfit. */
(function () {
  "use strict";
  const A = { ok: false, on: false, style: null, camMode: "full" };
  window.AzuraAvatar = A;

  const DEFAULT_STYLE = {
    name: "Azura VTuber Anime",
    skin: "#fde3d2",
    hairColor: "#3b2c5a",
    hairShade: "#24193b",
    hairStyle: "long_waves",
    eyeColor: "#3b82f6",
    outfitStyle: "blazer",
    outfitColor: "#1e3a8a",
    accentColor: "#f472b6",
    pantsColor: "#1e293b",
    shoeColor: "#f8fafc",
    accessory: "headset",
    bgTheme: "sakura",
    heightScale: 1.0,
    shoulderScale: 1.0,
  };

  A.style = { ...DEFAULT_STYLE };

  const S = {
    state: "idle", mood: "santai", level: 0, lvl: 0, t: 0, px: 0, py: 0,
    blinkAt: 2.6, blinkT: -1,
    rotY: 0, targetRotY: 0, camY: 0.25, camZ: 8.6, lookY: 0.05,
    tCamY: 0.25, tCamZ: 8.6, tLookY: 0.05,
    dragging: false, lastX: 0,
  };
  const E = { smile: 0.42, brow: 0, asym: 0, eye: 1, squint: 0.96, open: 0, yaw: 0, pitch: 0, tilt: 0, lid: 0, lx: 0, ly: 0 };

  const MOOD = {
    senang:   { smile: 0.78, brow: 0,     asym: 0,    eye: 1.0,  squint: 0.92, open: 0,    pitch: 0 },
    semangat: { smile: 1.0,  brow: -0.06, asym: 0,    eye: 1.08, squint: 0.98, open: 0.14, pitch: -0.03 },
    peduli:   { smile: 0.34, brow: 0.34,  asym: 0,    eye: 1.0,  squint: 0.98, open: 0,    pitch: 0.03 },
    sedih:    { smile: -0.4, brow: 0.75,  asym: 0,    eye: 0.92, squint: 0.9,  open: 0,    pitch: 0.08 },
    kaget:    { smile: 0,    brow: -0.22, asym: 0,    eye: 1.16, squint: 1.0,  open: 0.46, pitch: -0.04 },
    mikir:    { smile: 0.08, brow: 0.16,  asym: 0.5,  eye: 0.98, squint: 0.96, open: 0,    pitch: -0.04 },
    bangga:   { smile: 0.68, brow: -0.12, asym: 0,    eye: 1.0,  squint: 0.88, open: 0,    pitch: -0.06 },
    santai:   { smile: 0.42, brow: 0,     asym: 0,    eye: 1.0,  squint: 0.96, open: 0,    pitch: 0 },
    tawa:     { smile: 1.0,  brow: 0,     asym: 0,    eye: 1.0,  squint: 0.42, open: 0.44, pitch: -0.03 },
  };

  let T, renderer, scene, camera, root, charG, bodyG, headG, hairG, outfitG, legsG, accG, plinthG;
  let canvas, raf = 0, last = 0, ro = null, toonGrad = null;
  let eyeG = [], browM = [], mouthLine, mouthOpen, tongue, cheeks = [], tails = [], ahoge = null;
  const texCache = new Map();

  function shadeHex(hex, amt) {
    const c = parseInt(String(hex || "#888888").replace("#", ""), 16);
    const r = Math.max(0, Math.min(255, ((c >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((c >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (c & 255) + amt));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // Tekstur mata anime resolusi tinggi (CanvasTexture)
  function getAnimeEyeTexture(eyeHex, isRight) {
    const key = eyeHex + (isRight ? "_R" : "_L");
    if (texCache.has(key)) return texCache.get(key);
    const cv = document.createElement("canvas");
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);

    // Sklera putih halus
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(128, 134, 102, 92, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#fffdfd";
    ctx.fill();
    ctx.clip();

    // Bayangan kelopak atas di sklera
    const topSh = ctx.createLinearGradient(0, 42, 0, 118);
    topSh.addColorStop(0, "rgba(130, 118, 155, 0.34)");
    topSh.addColorStop(1, "rgba(130, 118, 155, 0)");
    ctx.fillStyle = topSh;
    ctx.fillRect(0, 40, 256, 90);

    // Iris anime gradasi kaya
    const ig = ctx.createLinearGradient(128, 56, 128, 222);
    ig.addColorStop(0, shadeHex(eyeHex, -52));
    ig.addColorStop(0.55, eyeHex);
    ig.addColorStop(1, shadeHex(eyeHex, 85));
    ctx.beginPath();
    ctx.ellipse(128, 138, 66, 78, 0, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();

    // Garis luar iris
    ctx.lineWidth = 5;
    ctx.strokeStyle = shadeHex(eyeHex, -68);
    ctx.stroke();

    // Cincin glow bawah khas anime
    const glow = ctx.createRadialGradient(128, 184, 8, 128, 184, 52);
    glow.addColorStop(0, "rgba(255,255,255,0.88)");
    glow.addColorStop(0.5, shadeHex(eyeHex, 95) + "99");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(128, 178, 48, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil gelap lembut
    ctx.beginPath();
    ctx.ellipse(128, 136, 26, 33, 0, 0, Math.PI * 2);
    ctx.fillStyle = shadeHex(eyeHex, -85);
    ctx.fill();

    // Highlight kilau utama + sekunder khas VTuber
    const dir = isRight ? -1 : 1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(128 + dir * 24, 98, 22, 18, dir * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(128 - dir * 28, 166, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(128 + dir * 8, 182, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bulu mata atas tebal melengkung dengan sayap (winged eyeliner)
    ctx.beginPath();
    const s = isRight ? 1 : -1;
    ctx.moveTo(128 - s * 102, 106);
    ctx.quadraticCurveTo(128, 36, 128 + s * 116, 86);
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#22172e";
    ctx.stroke();

    // Aksen kelopak lipatan (double eyelid)
    ctx.beginPath();
    ctx.moveTo(128 - s * 66, 48);
    ctx.quadraticCurveTo(128, 26, 128 + s * 66, 44);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(120, 72, 80, 0.55)";
    ctx.stroke();

    // Garis bulu mata bawah tipis
    ctx.beginPath();
    ctx.moveTo(128 - s * 62, 212);
    ctx.quadraticCurveTo(128, 226, 128 + s * 62, 208);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(45, 30, 52, 0.45)";
    ctx.stroke();

    const tex = new T.CanvasTexture(cv);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    texCache.set(key, tex);
    return tex;
  }

  function getBlushTexture() {
    if (texCache.has("blush")) return texCache.get("blush");
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 64;
    const ctx = cv.getContext("2d");
    const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 54);
    g.addColorStop(0, "rgba(255, 130, 165, 0.72)");
    g.addColorStop(1, "rgba(255, 130, 165, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 64);
    // Garis blush anime tipis
    ctx.strokeStyle = "rgba(244, 114, 160, 0.35)";
    ctx.lineWidth = 2.5;
    [-18, 0, 18].forEach((ox) => {
      ctx.beginPath();
      ctx.moveTo(64 + ox - 5, 39);
      ctx.lineTo(64 + ox + 5, 25);
      ctx.stroke();
    });
    const tex = new T.CanvasTexture(cv);
    texCache.set("blush", tex);
    return tex;
  }

  function animeToon(hex) {
    if (!toonGrad) {
      toonGrad = new T.DataTexture(new Uint8Array([155, 215, 255]), 3, 1, T.RedFormat);
      toonGrad.minFilter = toonGrad.magFilter = T.NearestFilter;
      toonGrad.needsUpdate = true;
    }
    return new T.MeshToonMaterial({ color: new T.Color(hex), gradientMap: toonGrad });
  }
  function metalMat(hex) {
    return new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: 0.24, metalness: 0.75 });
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

  // Geometri helaian rambut anime meruncing (bukan bola!)
  function makeHairStrand(mat, len, width, curveZ) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(0, -len * 0.45, curveZ * 0.7),
      new T.Vector3(0, -len, curveZ * 0.15),
    ]);
    const g = new T.TubeGeometry(curve, 14, width, 10, false);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, -y / len));
      const taper = 1 - Math.pow(t, 1.35) * 0.86;
      pos.setX(i, pos.getX(i) * taper * 1.35);
      pos.setZ(i, pos.getZ(i) * (0.45 + 0.55 * taper));
    }
    g.computeVertexNormals();
    return new T.Mesh(g, mat);
  }

  // Geometri kepala anime tirus lembut (dagu halus)
  function createAnimeHeadGeo() {
    const pts = [
      new T.Vector2(0.01, -0.78),
      new T.Vector2(0.18, -0.70),
      new T.Vector2(0.39, -0.50),
      new T.Vector2(0.56, -0.22),
      new T.Vector2(0.64, 0.08),
      new T.Vector2(0.63, 0.34),
      new T.Vector2(0.54, 0.55),
      new T.Vector2(0.34, 0.69),
      new T.Vector2(0.01, 0.74),
    ];
    const g = new T.LatheGeometry(pts, 36);
    g.scale(1.0, 1.0, 0.92);
    g.computeVertexNormals();
    return g;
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

    // Podium studio VTuber bercahaya halus
    plinthG = new T.Group();
    plinthG.position.set(0, -1.86, 0);
    const base = place(new T.CylinderGeometry(1.16, 1.28, 0.1, 48), animeToon("#24293d"), 0, 0, 0);
    const ring = place(new T.TorusGeometry(1.18, 0.02, 12, 64), metalMat("#f472b6"), 0, 0.055, 0);
    ring.rotation.x = Math.PI / 2;
    plinthG.add(base, ring);
    root.add(plinthG);

    // Pencahayaan anime pastel bersih
    scene.add(new T.HemisphereLight(0xfff7fb, 0x4c4f7a, 0.92));
    const key = new T.DirectionalLight(0xfff4ea, 0.75);
    key.position.set(2.5, 4.5, 5.2);
    scene.add(key);
    const rim = new T.DirectionalLight(0xa5b4fc, 0.65);
    rim.position.set(-3.0, 2.5, -3.5);
    scene.add(rim);

    rebuildCharacter();
  }

  function rebuildCharacter() {
    if (!T || !charG) return;
    const cfg = { ...DEFAULT_STYLE, ...(A.style || {}) };
    const hScale = Math.max(0.92, Math.min(1.12, Number(cfg.heightScale) || 1.0));
    const sScale = Math.max(0.9, Math.min(1.14, Number(cfg.shoulderScale) || 1.0));

    const M = {
      skin: animeToon(cfg.skin),
      skinShade: animeToon(shadeHex(cfg.skin, -18)),
      hair: animeToon(cfg.hairColor),
      hairD: animeToon(shadeHex(cfg.hairColor, -26)),
      hairHi: animeToon(shadeHex(cfg.hairColor, 34)),
      cloth: animeToon(cfg.outfitColor),
      clothD: animeToon(shadeHex(cfg.outfitColor, -24)),
      clothL: animeToon(shadeHex(cfg.outfitColor, 26)),
      pants: animeToon(cfg.pantsColor || "#1e293b"),
      shoe: animeToon(cfg.shoeColor || "#f8fafc"),
      acc: animeToon(cfg.accentColor),
      white: animeToon("#ffffff"),
      dark: animeToon("#1f2433"),
      metal: metalMat(cfg.accentColor),
    };

    const sph = new T.SphereGeometry(1, 28, 20);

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
    eyeG = []; browM = []; cheeks = []; tails = []; ahoge = null;

    charG.scale.set(1, hScale, 1);

    /* ---- Leher & Tubuh Anime Remaja/Dewasa Proporsional ---- */
    bodyG.add(place(new T.CylinderGeometry(0.12, 0.155, 0.46, 24), M.skin, 0, 0.72, -0.02));
    outfitG.add(place(new T.CylinderGeometry(0.46 * sScale, 0.34, 0.88, 32), M.cloth, 0, 0.1, 0, 1.08, 1, 0.68));
    outfitG.add(place(new T.CylinderGeometry(0.34, 0.45, 0.5, 32), M.clothD, 0, -0.56, 0, 1.06, 1, 0.72));

    // Lengan ramping + tangan
    [-1, 1].forEach((sx) => {
      const shX = sx * 0.55 * sScale;
      outfitG.add(place(sph, M.cloth, shX, 0.44, 0, 0.19, 0.17, 0.18));
      const ua = place(new T.CylinderGeometry(0.12, 0.1, 0.62, 22), M.cloth, shX + sx * 0.08, 0.08, 0.01);
      ua.rotation.z = sx * 0.12;
      outfitG.add(ua);
      const fa = place(new T.CylinderGeometry(0.095, 0.078, 0.56, 22), M.cloth, shX + sx * 0.15, -0.44, 0.04);
      fa.rotation.z = sx * 0.06; fa.rotation.x = -0.08;
      outfitG.add(fa);
      outfitG.add(place(new T.CylinderGeometry(0.088, 0.085, 0.06, 22), M.acc, shX + sx * 0.16, -0.7, 0.06));
      outfitG.add(place(sph, M.skin, shX + sx * 0.17, -0.82, 0.07, 0.078, 0.1, 0.068));
    });

    /* ---- Kaki & Sepatu Platform Anime ---- */
    [-1, 1].forEach((sx) => {
      const lx = sx * 0.2;
      legsG.add(place(new T.CylinderGeometry(0.155, 0.115, 0.9, 24), M.pants, lx, -1.06, 0));
      legsG.add(place(new T.CylinderGeometry(0.1, 0.082, 0.28, 20), M.skin, lx, -1.56, 0));
      legsG.add(place(sph, M.shoe, lx, -1.72, 0.09, 0.128, 0.095, 0.24));
      legsG.add(place(new T.BoxGeometry(0.22, 0.06, 0.44), M.dark, lx, -1.8, 0.07));
      legsG.add(place(new T.BoxGeometry(0.23, 0.03, 0.16), M.acc, lx, -1.72, 0.05));
    });

    /* ---- Detail 16 Gaya Pakaian ---- */
    const os = cfg.outfitStyle || "blazer";
    if (os === "blazer" || os === "crop_blazer") {
      outfitG.add(place(new T.BoxGeometry(0.32, 0.6, 0.18), M.white, 0, 0.2, 0.22));
      [-1, 1].forEach((sx) => {
        const lapel = place(new T.BoxGeometry(0.12, 0.56, 0.07), M.clothL, sx * 0.16, 0.22, 0.28);
        lapel.rotation.z = sx * 0.24;
        outfitG.add(lapel);
      });
      // Pita VTuber rapi di kerah
      [-1, 1].forEach((sx) => {
        const rib = place(sph, M.acc, sx * 0.1, 0.36, 0.33, 0.11, 0.06, 0.035);
        rib.rotation.z = -sx * 0.38;
        outfitG.add(rib);
      });
      outfitG.add(place(sph, M.metal, 0, 0.36, 0.35, 0.045, 0.045, 0.03));
      if (os === "crop_blazer") outfitG.add(place(new T.CylinderGeometry(0.4, 0.4, 0.06, 28), M.acc, 0, -0.32, 0, 1.07, 1, 0.72));
    } else if (os === "trench_coat") {
      const collar = place(new T.TorusGeometry(0.31, 0.06, 12, 30), M.clothL, 0, 0.5, -0.02, 1.08, 0.8, 0.86);
      collar.rotation.x = Math.PI / 2; outfitG.add(collar);
      outfitG.add(place(new T.BoxGeometry(0.84, 0.08, 0.6), M.acc, 0, -0.32, 0));
    } else if (os === "hoodie" || os === "sporty") {
      const hood = place(new T.TorusGeometry(0.34, 0.1, 12, 30), M.clothL, 0, 0.48, -0.08, 1.05, 0.84, 0.9);
      hood.rotation.x = Math.PI / 2.2; outfitG.add(hood);
      [-1, 1].forEach((sx) => outfitG.add(place(new T.CylinderGeometry(0.015, 0.015, 0.38, 10), M.acc, sx * 0.1, 0.24, 0.33)));
      if (os === "sporty") outfitG.add(place(new T.BoxGeometry(0.042, 0.84, 0.06), M.white, 0, 0.08, 0.31));
    } else if (os === "leather_jacket" || os === "bomber") {
      const collar = place(new T.TorusGeometry(0.28, 0.068, 12, 28), M.dark, 0, 0.5, 0, 1.05, 0.78, 0.82);
      collar.rotation.x = Math.PI / 2; outfitG.add(collar);
      outfitG.add(place(new T.BoxGeometry(0.038, 0.8, 0.055), M.metal, 0.04, 0.08, 0.32));
      outfitG.add(place(new T.BoxGeometry(0.26, 0.6, 0.12), M.acc, -0.03, 0.18, 0.25));
    } else if (os === "sweater" || os === "cardigan" || os === "tunic") {
      const neck = place(new T.TorusGeometry(0.27, 0.075, 12, 28), M.clothL, 0, 0.5, 0, 1.0, 0.88, 0.84);
      neck.rotation.x = Math.PI / 2; outfitG.add(neck);
      if (os === "cardigan") outfitG.add(place(new T.BoxGeometry(0.26, 0.8, 0.13), M.white, 0, 0.08, 0.26));
      else if (os === "tunic") outfitG.add(place(new T.BoxGeometry(0.84, 0.06, 0.6), M.acc, 0, -0.22, 0));
    } else if (os === "oxford" || os === "vest_academy") {
      const collar = place(new T.TorusGeometry(0.27, 0.045, 10, 26), M.white, 0, 0.5, 0.02, 1.04, 0.84, 0.82);
      collar.rotation.x = Math.PI / 2; outfitG.add(collar);
      outfitG.add(place(new T.BoxGeometry(0.085, 0.46, 0.038), M.acc, 0, 0.2, 0.32));
      if (os === "vest_academy") outfitG.add(place(new T.BoxGeometry(0.42, 0.38, 0.09), M.white, 0, 0.3, 0.27));
    } else if (os === "kimono" || os === "hanbok") {
      [-1, 1].forEach((sx) => {
        const fold = place(new T.BoxGeometry(0.13, 0.68, 0.06), M.acc, sx * 0.11, 0.22, 0.29);
        fold.rotation.z = sx * 0.36; outfitG.add(fold);
      });
      outfitG.add(place(new T.CylinderGeometry(0.4, 0.42, 0.22, 30), M.acc, 0, -0.26, 0, 1.08, 1, 0.72));
    } else if (os === "satin_dress") {
      outfitG.add(place(new T.CylinderGeometry(0.36, 0.42, 0.26, 26), M.skin, 0, 0.44, 0, 1.04, 1, 0.68));
      outfitG.add(place(new T.CylinderGeometry(0.42, 0.64, 0.78, 34), M.cloth, 0, -0.78, 0, 1.08, 1, 0.76));
    } else if (os === "techwear") {
      outfitG.add(place(new T.CylinderGeometry(0.26, 0.29, 0.22, 22), M.dark, 0, 0.5, 0.02, 1.06, 1, 0.9));
      [-1, 1].forEach((sx) => {
        const strap = place(new T.BoxGeometry(0.06, 0.8, 0.06), M.acc, sx * 0.18, 0.1, 0.31);
        strap.rotation.z = sx * -0.18; outfitG.add(strap);
      });
    }

    /* ---- Kepala Anime Halus (Dagu Tirus!) ---- */
    headG.add(place(createAnimeHeadGeo(), M.skin, 0, 0, 0));
    // Telinga
    [-1, 1].forEach((sx) => headG.add(place(sph, M.skinShade, sx * 0.63, -0.04, -0.02, 0.08, 0.125, 0.055)));
    // Titik hidung mungil anime
    headG.add(place(sph, M.skinShade, 0, -0.16, 0.57, 0.024, 0.036, 0.022));

    /* ---- Mata Anime CanvasTexture Resolusi Tinggi ---- */
    const blushTex = getBlushTexture();
    [-1, 1].forEach((sx) => {
      const g = new T.Group();
      g.position.set(sx * 0.245, 0.02, 0.525);
      g.rotation.y = sx * 0.24;
      const eyePlane = new T.Mesh(
        new T.PlaneGeometry(0.32, 0.31),
        new T.MeshBasicMaterial({ map: getAnimeEyeTexture(cfg.eyeColor, sx > 0), transparent: true, depthWrite: false })
      );
      g.add(eyePlane);
      g.userData = { sx, bx: g.position.x, by: g.position.y };
      headG.add(g);
      eyeG.push(g);

      // Alis anime ramping ekspresif
      const br = place(new T.BoxGeometry(0.2, 0.02, 0.015), new T.MeshBasicMaterial({ color: shadeHex(cfg.hairColor, -28) }), sx * 0.245, 0.22, 0.53);
      br.rotation.y = sx * 0.24;
      br.userData = { sx, y: 0.22 };
      headG.add(br);
      browM.push(br);

      // Blush gradasi pipi anime
      const ch = new T.Mesh(
        new T.PlaneGeometry(0.22, 0.11),
        new T.MeshBasicMaterial({ map: blushTex, transparent: true, opacity: 0.45, depthWrite: false })
      );
      ch.position.set(sx * 0.34, -0.16, 0.49);
      ch.rotation.y = sx * 0.36;
      headG.add(ch);
      cheeks.push(ch);
    });

    /* ---- Mulut Anime Ekspresif ---- */
    mouthLine = new T.Mesh(new T.TorusGeometry(0.068, 0.011, 8, 26, Math.PI), new T.MeshBasicMaterial({ color: 0xc26576 }));
    mouthLine.position.set(0, -0.34, 0.505);
    mouthLine.rotation.z = Math.PI;
    headG.add(mouthLine);
    mouthOpen = new T.Mesh(sph, new T.MeshBasicMaterial({ color: 0x7c2338 }));
    mouthOpen.position.set(0, -0.35, 0.5);
    headG.add(mouthOpen);
    tongue = new T.Mesh(sph, new T.MeshBasicMaterial({ color: 0xf47292 }));
    tongue.position.set(0, -0.38, 0.504);
    headG.add(tongue);

    /* ---- Rambut Anime Berlapis dengan Helaian Meruncing ---- */
    hairG.add(place(sph, M.hairD, 0, 0.16, -0.1, 0.72, 0.72, 0.68));
    // Poni anime berlapis (5 helaian meruncing melengkung!)
    [-2, -1, 0, 1, 2].forEach((i) => {
      const s = makeHairStrand(i === 0 ? M.hairHi : M.hair, 0.58 - Math.abs(i) * 0.04, 0.105, 0.2);
      s.position.set(i * 0.17, 0.72 - Math.abs(i) * 0.04, 0.44 - Math.abs(i) * 0.06);
      s.rotation.z = i * 0.1;
      s.rotation.y = i * 0.16;
      hairG.add(s);
    });

    // Helaian framing wajah kanan-kiri (ciri khas VTuber anime!)
    [-1, 1].forEach((sx) => {
      const len = cfg.hairStyle === "short_undercut" ? 0.48 : 0.96;
      const side = makeHairStrand(M.hair, len, 0.115, 0.12);
      side.position.set(sx * 0.58, 0.46, 0.22);
      side.rotation.z = sx * -0.06;
      hairG.add(side);
    });

    // Ahoge kecil melengkung khas anime (hidup saat bicara!)
    ahoge = new T.Group();
    ahoge.position.set(0.06, 0.82, 0.05);
    const ah = makeHairStrand(M.hairHi, 0.36, 0.055, 0.28);
    ah.rotation.z = Math.PI - 0.5;
    ahoge.add(ah);
    hairG.add(ahoge);

    // Variasi belakang 12 Model Rambut
    const hs = cfg.hairStyle || "long_waves";
    if (hs === "long_waves" || hs === "half_up" || hs === "layered_shag") {
      [-0.4, -0.2, 0, 0.2, 0.4].forEach((x, idx) => {
        const p = new T.Group();
        p.position.set(x, 0.25, -0.52);
        const st = makeHairStrand(idx % 2 === 0 ? M.hair : M.hairD, 1.55 - Math.abs(x) * 0.4, 0.18, -0.15);
        p.add(st);
        p.userData = { sx: x < 0 ? -1 : 1, phase: idx * 0.9 };
        hairG.add(p); tails.push(p);
      });
      if (hs === "half_up") hairG.add(place(sph, M.acc, 0, 0.48, -0.58, 0.2, 0.09, 0.09));
    } else if (hs === "high_ponytail") {
      const p = new T.Group();
      p.position.set(0, 0.58, -0.62);
      p.add(place(sph, M.acc, 0, 0, 0.08, 0.14, 0.14, 0.1));
      const st = makeHairStrand(M.hair, 1.6, 0.22, -0.25);
      p.add(st);
      p.userData = { sx: 1, phase: 0.3 };
      hairG.add(p); tails.push(p);
    } else if (hs === "low_bun") {
      hairG.add(place(sph, M.hair, 0, -0.14, -0.7, 0.27, 0.25, 0.22));
      hairG.add(place(new T.TorusGeometry(0.23, 0.036, 10, 24), M.acc, 0, -0.14, -0.62));
    } else if (hs === "side_braid") {
      const p = new T.Group();
      p.position.set(0.56, 0.1, -0.05);
      p.add(makeHairStrand(M.hair, 1.25, 0.13, 0.24));
      p.add(place(sph, M.acc, 0, -1.12, 0.12, 0.08, 0.06, 0.06));
      p.userData = { sx: 1, phase: 0.7 };
      hairG.add(p); tails.push(p);
    } else if (hs === "twin_braids") {
      [-1, 1].forEach((sx, idx) => {
        const p = new T.Group();
        p.position.set(sx * 0.62, 0.36, -0.22);
        p.add(makeHairStrand(M.hair, 1.4, 0.15, 0.12));
        p.add(place(sph, M.acc, 0, 0.02, 0.06, 0.11, 0.11, 0.08));
        p.userData = { sx, phase: idx * 1.4 };
        hairG.add(p); tails.push(p);
      });
    } else {
      const len = hs === "shoulder_straight" ? 1.15 : hs === "wolf_cut" ? 1.05 : 0.72;
      [-0.36, 0, 0.36].forEach((x, idx) => {
        const p = new T.Group();
        p.position.set(x, 0.28, -0.5);
        p.add(makeHairStrand(idx === 1 ? M.hairD : M.hair, len, 0.19, -0.12));
        p.userData = { sx: x < 0 ? -1 : 1, phase: idx * 1.1 };
        hairG.add(p); tails.push(p);
      });
    }

    /* ---- 10 Aksesori ---- */
    const acc = cfg.accessory || "none";
    if (acc === "glasses" || acc === "sunglasses") {
      const lensMat = acc === "sunglasses" ? new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.88 }) : null;
      [-1, 1].forEach((sx) => {
        accG.add(place(new T.TorusGeometry(0.145, 0.016, 10, 26), M.metal, sx * 0.245, 0.02, 0.6, 1.15, 0.86, 1));
        if (lensMat) accG.add(place(sph, lensMat, sx * 0.245, 0.02, 0.59, 0.16, 0.115, 0.018));
      });
      accG.add(place(new T.BoxGeometry(0.14, 0.016, 0.016), M.metal, 0, 0.04, 0.6));
    } else if (acc === "earrings") {
      [-1, 1].forEach((sx) => {
        const hoop = place(new T.TorusGeometry(0.068, 0.014, 10, 22), M.metal, sx * 0.65, -0.2, -0.02);
        hoop.rotation.y = Math.PI / 2; accG.add(hoop);
      });
    } else if (acc === "pearl_necklace") {
      for (let i = -4; i <= 4; i++) {
        const a = (i / 4) * 0.9;
        outfitG.add(place(sph, M.white, Math.sin(a) * 0.26, 0.48 - Math.cos(a) * 0.06, Math.cos(a) * 0.23, 0.032, 0.032, 0.032));
      }
    } else if (acc === "choker") {
      const ch = place(new T.TorusGeometry(0.145, 0.024, 10, 26), M.dark, 0, 0.65, -0.01);
      ch.rotation.x = Math.PI / 2; bodyG.add(ch);
      bodyG.add(place(sph, M.metal, 0, 0.65, 0.145, 0.036, 0.036, 0.022));
    } else if (acc === "scarf") {
      const sc = place(new T.TorusGeometry(0.29, 0.095, 12, 28), M.acc, 0, 0.56, 0.02, 1.06, 0.9, 0.86);
      sc.rotation.x = Math.PI / 2; outfitG.add(sc);
      outfitG.add(place(new T.BoxGeometry(0.17, 0.54, 0.08), M.acc, 0.18, 0.2, 0.32));
    } else if (acc === "headset") {
      accG.add(place(new T.TorusGeometry(0.76, 0.034, 12, 42, Math.PI), M.dark, 0, 0.08, -0.04));
      [-1, 1].forEach((sx) => {
        const cup = place(new T.CylinderGeometry(0.2, 0.2, 0.13, 28), M.dark, sx * 0.76, 0.04, -0.04);
        cup.rotation.z = Math.PI / 2; accG.add(cup);
        const ring = place(new T.TorusGeometry(0.125, 0.022, 10, 24), M.metal, sx * 0.83, 0.04, -0.04);
        ring.rotation.y = Math.PI / 2; accG.add(ring);
      });
    } else if (acc === "hair_clip") {
      const clip = place(new T.BoxGeometry(0.22, 0.045, 0.04), M.metal, -0.36, 0.48, 0.46);
      clip.rotation.z = 0.26; accG.add(clip);
    } else if (acc === "beret") {
      const br = place(sph, M.acc, 0.14, 0.76, -0.03, 0.74, 0.2, 0.7);
      br.rotation.z = -0.18; accG.add(br);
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
      const l = Math.min(1, S.lvl * 1.6);
      open = Math.max(open, Math.min(0.95, l * 1.5 + (l > 0.05 ? 0.16 * Math.abs(Math.sin(t * 13)) : 0)));
      nod = Math.sin(t * 4.8) * 0.025 * l;
      bounce = l;
      yaw *= 0.4;
    } else if (st === "hearing") {
      tilt = 0.08 + Math.sin(t * 2.2) * 0.016;
      nod = Math.sin(t * 3.0) * 0.015;
      eyeS *= 1.05; sm = Math.max(sm, 0.36);
    } else if (st === "thinking") {
      tilt = -0.09; pitch = -0.06; yaw = -0.14; lookX = -0.7; lookY = 0.6; brow = Math.max(brow, 0.18);
    } else if (st === "muted") {
      lid = 0.9; pitch = 0.14; open = 0; yaw *= 0.25;
    }
    if (st !== "speaking") open = Math.min(open, P.open);

    if (S.blinkT < 0 && t > S.blinkAt) S.blinkT = 0;
    let blink = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt;
      blink = Math.sin(Math.min(1, S.blinkT / 0.15) * Math.PI);
      if (S.blinkT > 0.15) { S.blinkT = -1; S.blinkAt = t + 2.3 + Math.random() * 3.2; }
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

    headG.rotation.set(E.pitch + Math.sin(t * 0.8) * 0.012, E.yaw + Math.sin(t * 0.5) * 0.025, E.tilt + Math.sin(t * 0.65) * 0.01);
    bodyG.rotation.y = E.yaw * 0.16;
    charG.position.y = Math.sin(t * 1.4) * 0.018 - bounce * 0.01;

    const closed = Math.min(1, Math.max(blink, E.lid));
    eyeG.forEach((g) => {
      g.scale.set(E.eye, Math.max(0.08, E.eye * E.squint * (1 - closed)), 1);
      g.position.x = g.userData.bx + E.lx * 0.018;
      g.position.y = g.userData.by + E.ly * 0.012;
    });
    browM.forEach((b) => {
      const sx = b.userData.sx;
      b.rotation.z = -sx * E.brow * 0.28;
      b.position.y = b.userData.y + (sx > 0 ? E.asym * 0.045 : 0) + (E.eye - 1) * 0.06;
    });
    if (mouthLine && mouthOpen && tongue) {
      const o = E.open;
      mouthLine.visible = o < 0.09;
      const s = E.smile;
      mouthLine.scale.set(1 + 0.35 * Math.abs(s), s >= 0 ? 0.18 + 0.85 * s : -(0.18 + 0.85 * -s), 1);
      mouthOpen.visible = tongue.visible = o >= 0.06;
      mouthOpen.scale.set(0.056 + o * 0.035 + Math.max(0, s) * 0.02, 0.01 + o * 0.095, 0.025);
      mouthOpen.position.y = -0.33 - o * 0.036;
      tongue.scale.set(0.036 + o * 0.018, Math.max(0.001, o * 0.032), 0.025);
      tongue.position.y = -0.33 - o * 0.036 - o * 0.032;
    }
    cheeks.forEach((c) => { c.material.opacity = 0.26 + Math.max(0, E.smile) * 0.32; });
    tails.forEach((p) => {
      const { sx, phase } = p.userData;
      p.rotation.z = sx * (0.04 + Math.sin(t * 1.6 + phase) * 0.035 + bounce * Math.sin(t * 8 + phase) * 0.03) - E.tilt * 0.35;
      p.rotation.x = Math.sin(t * 1.3 + phase) * 0.022;
    });
    if (ahoge) ahoge.rotation.z = Math.sin(t * 2.5) * 0.12 + bounce * 0.15;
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
      S.dragging = true; S.lastX = e.clientX; el.style.cursor = "grabbing";
      if (el.setPointerCapture) try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener("pointermove", (e) => {
      if (!S.dragging) return;
      const dx = e.clientX - S.lastX; S.lastX = e.clientX;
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
    } catch { return false; }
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
      e.preventDefault(); A.stop();
      if (canvas && canvas.parentElement) canvas.parentElement.classList.remove("has3d");
    });
    A.ok = true;
    return true;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; S.t += dt;
    update(dt);
    renderer.render(scene, camera);
  }

  A.setCameraMode = function (mode) {
    A.camMode = mode || "full";
    if (mode === "face") {
      S.tCamY = 1.62; S.tCamZ = 2.95; S.tLookY = 1.54;
      if (plinthG) plinthG.visible = false;
    } else if (mode === "bust") {
      S.tCamY = 0.85; S.tCamZ = 5.1; S.tLookY = 0.78;
      if (plinthG) plinthG.visible = false;
    } else {
      S.tCamY = 0.2; S.tCamZ = 8.9; S.tLookY = 0.02;
      if (plinthG) plinthG.visible = true;
    }
  };
  A.resetView = function () { S.targetRotY = 0; };
  A.start = function (targetCanvas) {
    if (!init(targetCanvas)) return false;
    if (canvas && canvas.parentElement) canvas.parentElement.classList.add("has3d");
    if (A.on) { size(); return true; }
    A.on = true; last = performance.now(); size();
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
