/* ===== Azura 3D — karakter VTuber chibi (hitam putih) untuk mode suara =====
   Dibuat dari bentuk dasar three.js (tanpa file model), jadi tetap jalan offline.
   API: AzuraAvatar.start() / stop() / setState(s) / setMood(k) / setLevel(0..1) */
(function () {
  "use strict";
  const A = { ok: false, on: false };
  window.AzuraAvatar = A;

  const S = { state: "idle", mood: "santai", level: 0, lvl: 0, t: 0, px: 0, py: 0, blinkAt: 2.2, blinkT: -1 };
  // ekspresi saat ini (diperhalus tiap frame)
  const E = { smile: 0.4, brow: 0, asym: 0, eye: 1, squint: 0.9, open: 0, yaw: 0, pitch: 0, tilt: 0, lid: 0, lx: 0, ly: 0 };

  // smile: -1 cemberut .. 1 senyum | brow: + alis khawatir, - alis kesal | squint: tinggi mata
  const MOOD = {
    senang:   { smile: 0.7,  brow: 0,    asym: 0,   eye: 1,    squint: 0.85, open: 0,    pitch: 0 },
    semangat: { smile: 1,    brow: -0.1, asym: 0,   eye: 1.1,  squint: 0.92, open: 0.15, pitch: -0.03 },
    peduli:   { smile: 0.25, brow: 0.4,  asym: 0,   eye: 1,    squint: 1,    open: 0,    pitch: 0.03 },
    sedih:    { smile: -0.5, brow: 0.9,  asym: 0,   eye: 0.95, squint: 0.9,  open: 0,    pitch: 0.1 },
    kaget:    { smile: 0,    brow: -0.2, asym: 0,   eye: 1.22, squint: 1,    open: 0.55, pitch: -0.04 },
    mikir:    { smile: 0,    brow: 0.15, asym: 0.6, eye: 1,    squint: 0.95, open: 0,    pitch: -0.05 },
    bangga:   { smile: 0.6,  brow: -0.15, asym: 0,  eye: 1,    squint: 0.8,  open: 0,    pitch: -0.08 },
    santai:   { smile: 0.4,  brow: 0,    asym: 0,   eye: 1,    squint: 0.88, open: 0,    pitch: 0 },
    tawa:     { smile: 1,    brow: 0,    asym: 0,   eye: 1,    squint: 0.42, open: 0.45, pitch: -0.04 },
  };

  let T, renderer, scene, camera, root, bodyG, headG, canvas, raf = 0, last = 0, ro = null;
  let eyeG = [], browM = [], mouthLine, mouthOpen, tongue, tails = [], ahoge, cheeks = [];

  function build() {
    const grad = new T.DataTexture(new Uint8Array([80, 165, 255]), 3, 1, T.RedFormat);
    grad.minFilter = grad.magFilter = T.NearestFilter;
    grad.needsUpdate = true;
    const toon = (c) => new T.MeshToonMaterial({ color: c, gradientMap: grad });
    const flat = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
    const ink = new T.MeshBasicMaterial({ color: 0x000000, side: T.BackSide });
    const M = { skin: toon(0xf2f2f2), hair: toon(0x8e8e8e), hairD: toon(0x5f5f5f), cloth: toon(0x262626), white: toon(0xfafafa), dark: toon(0x3a3a3a) };
    const sph = new T.SphereGeometry(1, 36, 26);

    const mesh = (geo, mat, x, y, z, sx, sy, sz, outline) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      const o = outline === undefined ? 0.035 : outline;
      if (o) { const k = new T.Mesh(geo, ink); k.scale.setScalar(1 + o); m.add(k); }
      return m;
    };

    root = new T.Group();
    scene.add(root);
    bodyG = new T.Group();
    root.add(bodyG);
    headG = new T.Group();
    headG.position.set(0, 1.25, 0);
    root.add(headG);

    /* ---- badan ---- */
    bodyG.add(mesh(new T.CylinderGeometry(0.17, 0.2, 0.45, 20), M.skin, 0, 0.12, 0, 1, 1, 1));
    bodyG.add(mesh(new T.CylinderGeometry(0.5, 0.82, 1.1, 28), M.cloth, 0, -0.5, 0, 1, 1, 0.82));
    const collar = mesh(new T.TorusGeometry(0.43, 0.075, 10, 30), M.white, 0, -0.02, 0, 1, 1, 0.9);
    collar.rotation.x = Math.PI / 2; bodyG.add(collar);
    [-1, 1].forEach((sx) => {
      bodyG.add(mesh(sph, M.cloth, sx * 0.72, -0.14, 0, 0.27, 0.27, 0.27));
      const arm = mesh(new T.CylinderGeometry(0.17, 0.15, 0.95, 18), M.cloth, sx * 0.86, -0.66, 0.03, 1, 1, 1);
      arm.rotation.z = sx * 0.14; bodyG.add(arm);
      const bow = mesh(sph, M.white, sx * 0.13, -0.12, 0.42, 0.16, 0.1, 0.06);
      bow.rotation.z = -sx * 0.5; bodyG.add(bow);
    });
    bodyG.add(mesh(sph, M.white, 0, -0.12, 0.45, 0.07, 0.07, 0.06));

    /* ---- rambut belakang & ekor ---- */
    headG.add(mesh(sph, M.hairD, 0, 0.08, -0.2, 1.1, 1.05, 1.0));
    [-1, 1].forEach((sx, i) => {
      const pivot = new T.Group();
      pivot.position.set(sx * 0.98, 0.62, -0.3);
      [[0.3, 0, 0], [0.26, -0.34, 0.06], [0.21, -0.64, 0.14], [0.15, -0.88, 0.22]].forEach(([r, y, dx]) => {
        pivot.add(mesh(sph, M.hair, sx * dx, y, 0, r, r * 1.15, r));
      });
      const tie = mesh(sph, M.cloth, 0, -0.02, 0.18, 0.13, 0.13, 0.13);
      pivot.add(tie);
      pivot.userData = { sx, phase: i * 1.7 };
      headG.add(pivot);
      tails.push(pivot);
    });

    /* ---- wajah ---- */
    headG.add(mesh(sph, M.skin, 0, 0, 0, 1, 0.93, 0.95));

    // poni
    [-2, -1, 0, 1, 2].forEach((i) => {
      const x = i * 0.34, y = 0.62 - Math.abs(i) * 0.05;
      const z = 0.95 * Math.sqrt(Math.max(0.05, 1 - x * x - (y / 0.93) * (y / 0.93))) + 0.06;
      const b = mesh(sph, M.hair, x, y, z, 0.27, 0.3, 0.13, 0.04);
      b.rotation.z = -i * 0.2; b.rotation.x = 0.3; b.rotation.y = i * 0.18;
      headG.add(b);
    });
    [-1, 1].forEach((sx) => {
      const lock = mesh(sph, M.hair, sx * 0.93, -0.22, 0.22, 0.16, 0.62, 0.22);
      lock.rotation.z = -sx * 0.08; headG.add(lock);
    });
    ahoge = new T.Group();
    ahoge.position.set(0.05, 1.0, 0.1);
    const ac = mesh(new T.ConeGeometry(0.07, 0.55, 10), M.hair, 0, 0.25, 0, 1, 1, 1);
    ahoge.add(ac); headG.add(ahoge);

    /* ---- mata ---- */
    [-1, 1].forEach((sx) => {
      const g = new T.Group();
      g.position.set(sx * 0.37, 0.0, 0.88);
      g.rotation.y = sx * 0.36;
      g.add(mesh(sph, flat(0x0b0b0b), 0, 0, 0, 0.17, 0.24, 0.04, 0));
      g.add(mesh(sph, flat(0x5a5a5a), 0, -0.07, 0.006, 0.12, 0.13, 0.04, 0));
      g.add(mesh(sph, flat(0xffffff), 0.06, 0.09, 0.02, 0.058, 0.07, 0.04, 0));
      g.add(mesh(sph, flat(0xffffff), -0.05, -0.1, 0.02, 0.026, 0.03, 0.04, 0));
      g.userData = { sx, bx: g.position.x, by: g.position.y };
      headG.add(g); eyeG.push(g);
      // alis
      const br = mesh(new T.BoxGeometry(0.27, 0.045, 0.035), flat(0x2a2a2a), sx * 0.37, 0.3, 0.86, 1, 1, 1, 0);
      br.rotation.y = sx * 0.36; br.userData = { sx, y: 0.3 };
      headG.add(br); browM.push(br);
      // pipi
      const ch = mesh(sph, flat(0xbdbdbd, { transparent: true, opacity: 0.3 }), sx * 0.58, -0.24, 0.74, 0.15, 0.075, 0.03, 0);
      ch.rotation.y = sx * 0.62; headG.add(ch); cheeks.push(ch);
    });

    /* ---- mulut ---- */
    mouthLine = new T.Mesh(new T.TorusGeometry(0.1, 0.014, 8, 24, Math.PI), flat(0x111111));
    mouthLine.position.set(0, -0.39, 0.865);
    mouthLine.rotation.z = Math.PI;
    headG.add(mouthLine);
    mouthOpen = new T.Mesh(sph, flat(0x141414));
    mouthOpen.position.set(0, -0.4, 0.862);
    headG.add(mouthOpen);
    tongue = new T.Mesh(sph, flat(0x8a8a8a));
    tongue.position.set(0, -0.43, 0.866);
    headG.add(tongue);

    /* ---- headset ---- */
    const band = mesh(new T.TorusGeometry(1.15, 0.05, 10, 44, Math.PI), M.cloth, 0, 0.02, -0.05, 1, 1, 1);
    headG.add(band);
    [-1, 1].forEach((sx) => {
      const cup = mesh(new T.CylinderGeometry(0.3, 0.3, 0.2, 28), M.cloth, sx * 1.15, 0.02, -0.05, 1, 1, 1);
      cup.rotation.z = Math.PI / 2; headG.add(cup);
      const face = mesh(new T.CylinderGeometry(0.19, 0.19, 0.03, 24), M.white, sx * 1.26, 0.02, -0.05, 1, 1, 1, 0.05);
      face.rotation.z = Math.PI / 2; headG.add(face);
    });
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(1.2, -0.12, 0.05), new T.Vector3(1.1, -0.5, 0.45), new T.Vector3(0.7, -0.62, 0.85), new T.Vector3(0.2, -0.5, 0.97),
    ]);
    const boom = new T.Mesh(new T.TubeGeometry(curve, 24, 0.022, 8, false), M.cloth);
    headG.add(boom);
    headG.add(mesh(sph, M.white, 0.2, -0.5, 0.98, 0.07, 0.07, 0.07, 0.05));

    // cahaya
    scene.add(new T.AmbientLight(0xffffff, 0.62));
    const key = new T.DirectionalLight(0xffffff, 0.55); key.position.set(2.5, 3.5, 5); scene.add(key);
    const rim = new T.DirectionalLight(0xffffff, 0.8); rim.position.set(-4, 2, -3); scene.add(rim);
  }

  const damp = (c, t, k, dt) => c + (t - c) * (1 - Math.exp(-k * dt));

  function update(dt) {
    const t = S.t, st = S.state, P = MOOD[S.mood] || MOOD.santai;
    S.lvl = damp(S.lvl, S.level, 18, dt);

    let open = P.open, yaw = S.px * 0.38, pitch = S.py * 0.2 + P.pitch, tilt = 0, lid = 0;
    let sm = P.smile, brow = P.brow, eyeS = P.eye, sq = P.squint, lookX = S.px, lookY = -S.py * 0.6;
    let nod = 0, bounce = 0;

    if (st === "speaking") {
      const l = Math.min(1, S.lvl * 1.5);
      open = Math.max(open, Math.min(1, l * 1.6 + (l > 0.05 ? 0.2 * Math.abs(Math.sin(t * 13)) : 0)));
      nod = Math.sin(t * 5.2) * 0.03 * l + Math.sin(t * 2.1) * 0.015;
      bounce = l;
      yaw *= 0.5;
    } else if (st === "hearing") {
      tilt = 0.1 + Math.sin(t * 2.4) * 0.02;
      nod = Math.sin(t * 3.4) * 0.02;
      eyeS *= 1.06; sm = Math.max(sm, 0.35);
    } else if (st === "thinking") {
      tilt = -0.14; pitch = -0.1; yaw = -0.18; lookX = -0.9; lookY = 0.9; brow = Math.max(brow, 0.2); sm = 0.05;
    } else if (st === "muted") {
      lid = 0.88; pitch = 0.2; sm = 0.2; open = 0; yaw *= 0.3; lookY = -0.6;
    }
    if (st !== "speaking") open = Math.min(open, P.open);

    // kedip
    if (S.blinkT < 0 && t > S.blinkAt) S.blinkT = 0;
    let blink = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt;
      blink = Math.sin(Math.min(1, S.blinkT / 0.17) * Math.PI);
      if (S.blinkT > 0.17) { S.blinkT = -1; S.blinkAt = t + 2.2 + Math.random() * 3.2; }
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

    // kepala & badan
    headG.rotation.set(E.pitch + Math.sin(t * 0.8) * 0.015, E.yaw + Math.sin(t * 0.55) * 0.035, E.tilt + Math.sin(t * 0.7) * 0.01);
    bodyG.rotation.y = E.yaw * 0.25;
    root.position.y = Math.sin(t * 1.3) * 0.028 - bounce * 0.015;
    bodyG.scale.y = 1 + Math.sin(t * 1.7) * 0.01;

    // mata
    const closed = Math.min(1, Math.max(blink, E.lid));
    eyeG.forEach((g) => {
      g.scale.set(E.eye, Math.max(0.07, E.eye * E.squint * (1 - closed)), 1);
      g.position.x = g.userData.bx + E.lx * 0.03;
      g.position.y = g.userData.by + E.ly * 0.02;
    });
    // alis
    browM.forEach((b) => {
      const sx = b.userData.sx;
      const up = sx > 0 ? E.asym * 0.07 : 0;
      b.rotation.z = -sx * E.brow * 0.35;
      b.position.y = b.userData.y + up + (E.eye - 1) * 0.12 + (st === "thinking" ? 0.03 : 0);
    });
    // mulut
    const o = E.open;
    mouthLine.visible = o < 0.1;
    const s = E.smile;
    mouthLine.scale.set(1 + 0.45 * Math.abs(s), s >= 0 ? 0.14 + 0.9 * s : -(0.14 + 0.9 * -s), 1);
    mouthLine.position.y = -0.39 + (s < 0 ? -0.03 : 0);
    mouthOpen.visible = tongue.visible = o >= 0.06;
    mouthOpen.scale.set(0.07 + o * 0.05 + Math.max(0, s) * 0.03, 0.012 + o * 0.15, 0.03);
    mouthOpen.position.y = -0.38 - o * 0.06;
    tongue.scale.set(0.045 + o * 0.025, Math.max(0.001, o * 0.05), 0.03);
    tongue.position.y = -0.38 - o * 0.06 - o * 0.06;
    cheeks.forEach((c) => { c.material.opacity = 0.18 + Math.max(0, E.smile) * 0.28; });

    // rambut
    tails.forEach((p) => {
      const { sx, phase } = p.userData;
      p.rotation.z = sx * (0.1 + Math.sin(t * 1.9 + phase) * 0.05 + bounce * Math.sin(t * 9 + phase) * 0.05) - E.tilt * 0.5;
      p.rotation.x = Math.sin(t * 1.4 + phase) * 0.03;
    });
    ahoge.rotation.z = -0.35 + Math.sin(t * 2.4) * 0.12 + bounce * 0.12;
  }

  function size() {
    if (!canvas || !renderer) return;
    const w = canvas.clientWidth || 240, h = canvas.clientHeight || 240;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function init() {
    if (A.ok) return true;
    T = window.THREE;
    canvas = document.getElementById("voice-avatar");
    if (!T || !canvas) return false;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (e) { return false; }
    renderer.setClearColor(0x000000, 0);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(24, 1, 0.1, 50);
    camera.position.set(0, 1.0, 7.9);
    camera.lookAt(0, 1.0, 0);
    build();
    size();
    if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(canvas); }
    const stage = document.getElementById("voice");
    if (stage) {
      stage.addEventListener("pointermove", (e) => {
        S.px = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
        S.py = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
      });
    }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); A.stop(); canvas.parentElement.classList.remove("has3d"); });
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

  A.start = function () {
    if (!init()) return false;
    canvas.parentElement.classList.add("has3d");
    if (A.on) return true;
    A.on = true; last = performance.now(); size();
    raf = requestAnimationFrame(frame);
    return true;
  };
  A.stop = function () { A.on = false; cancelAnimationFrame(raf); };
  A.setState = function (s) { S.state = s; };
  A.setMood = function (k) { if (MOOD[k]) S.mood = k; };
  A.setLevel = function (v) { S.level = Math.max(0, Math.min(1, v || 0)); };
  A._debug = { S, E };
})();
