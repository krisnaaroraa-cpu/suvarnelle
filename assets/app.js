
(function(){
  'use strict';
  var T = window.THREE;
  var doc = document, body = doc.body, root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.innerWidth < 760;
  var DPR = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5);
  var BLOOM = !small;

  var pre = doc.getElementById('pre'), preBar = doc.getElementById('preBar');
  var opened = false;
  function openPre(){
    if (opened) return; opened = true;
    preBar.style.width = '100%';
    pre.classList.add('out');
    body.classList.remove('lock');
    setTimeout(function(){ if (pre && pre.parentNode) pre.parentNode.removeChild(pre); }, 1100);
  }
  body.classList.add('lock');
  setTimeout(openPre, 2400);           // failsafe: the page is never trapped

  if (!T) { root.classList.add('nogl'); openPre(); return; }

  /* ---------------- renderer ---------------- */
  var canvas = doc.getElementById('stage');
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { root.classList.add('nogl'); openPre(); return; }
  if (!renderer.getContext()) { root.classList.add('nogl'); openPre(); return; }
renderer.setPixelRatio(DPR);
  renderer.info.autoReset = false;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputEncoding = T.LinearEncoding;
  renderer.toneMapping = T.NoToneMapping;

  var scene = new T.Scene();
  scene.background = new T.Color(0x0b0908);
  scene.fog = new T.FogExp2(0x0b0908, 0.040);
  var cam = new T.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 160);

  /* ---------------- environment ---------------- */
  var ec = doc.createElement('canvas'); ec.width = 1024; ec.height = 512;
  var eg = ec.getContext('2d');
  eg.fillStyle = '#040404'; eg.fillRect(0, 0, 1024, 512);
  var flg = eg.createLinearGradient(0, 296, 0, 512);
  flg.addColorStop(0, '#050404'); flg.addColorStop(0.52, '#141009'); flg.addColorStop(0.70, '#241c12'); flg.addColorStop(1, '#060505');
  eg.fillStyle = flg; eg.fillRect(0, 296, 1024, 216);
  eg.filter = 'blur(6px)';
  eg.fillStyle = 'rgba(255,253,247,1)';
  eg.fillRect(306, 44, 30, 92);
  eg.fillStyle = 'rgba(212,226,250,.62)';
  eg.fillRect(604, 92, 300, 64);
  eg.fillStyle = 'rgba(255,242,220,.92)';
  eg.fillRect(60, 54, 34, 158);
  eg.fillStyle = 'rgba(255,238,208,.30)';
  eg.fillRect(872, 206, 40, 62);
  eg.filter = 'none';
  var envTex = new T.CanvasTexture(ec);
  envTex.mapping = T.EquirectangularReflectionMapping;
  var pmrem = new T.PMREMGenerator(renderer);
  var env = pmrem.fromEquirectangular(envTex).texture;
  scene.environment = env;

  /* diamond card: dozens of small hot sources all round, so every facet catches a different value */
  var dc = doc.createElement('canvas'); dc.width = 1024; dc.height = 512;
  var dgc = dc.getContext('2d');
  dgc.fillStyle = '#08080a'; dgc.fillRect(0, 0, 1024, 512);
  dgc.filter = 'blur(2px)';
  for (var di = 0; di < 130; di++) {
    var dv = 70 + Math.floor(Math.random() * 185);
    dgc.fillStyle = 'rgba(' + dv + ',' + dv + ',' + Math.min(255, dv + 12) + ',' + (0.18 + Math.random() * 0.62).toFixed(2) + ')';
    dgc.fillRect(Math.random() * 1024, 18 + Math.random() * 412, 6 + Math.random() * 44, 6 + Math.random() * 62);
  }
  dgc.filter = 'blur(9px)';
  dgc.fillStyle = 'rgba(255,255,255,1)'; dgc.fillRect(730, 168, 132, 168);
  dgc.fillStyle = 'rgba(238,244,255,.85)'; dgc.fillRect(220, 186, 104, 140);
  dgc.fillStyle = 'rgba(255,250,238,.75)'; dgc.fillRect(470, 330, 92, 84);
  dgc.filter = 'none';
  var dTex = new T.CanvasTexture(dc);
  dTex.mapping = T.EquirectangularReflectionMapping;
  var stoneEnv = pmrem.fromEquirectangular(dTex).texture;

  /* ---------------- the ring ---------------- */
  var R = 1.0, tube = 0.085;
  var ringWrap = new T.Group(), ring = new T.Group();
  ringWrap.add(ring); scene.add(ringWrap);

  var goldMat = new T.MeshPhysicalMaterial({ color: 0xdfa85c, metalness: 1, roughness: 0.142, envMapIntensity: 0.98, clearcoat: 0.0, clearcoatRoughness: 0.0 });
  var bandGrp = new T.Group(); ring.add(bandGrp);
  bandGrp.add(new T.Mesh(new T.TorusGeometry(R, tube, small ? 36 : 52, small ? 200 : 340), goldMat));

  var paveGeo = new T.IcosahedronGeometry(0.026, 0);
  var paveMat = new T.MeshPhysicalMaterial({ color: 0xc2beb2, metalness: 0.2, roughness: 0.22, envMapIntensity: 0.42, clearcoat: 0.35 });
  var rows = [0.42, -0.42], perRow = small ? 26 : 42;
  var inst = new T.InstancedMesh(paveGeo, paveMat, rows.length * perRow);
  var dummy = new T.Object3D(), n = 0;
  for (var r = 0; r < rows.length; r++) {
    for (var i = 0; i < perRow; i++) {
      var a = (i / perRow) * Math.PI * 2;
      var rr = R + Math.cos(rows[r]) * tube * 0.96;
      var yy = Math.sin(rows[r]) * tube * 0.96;
      dummy.position.set(Math.cos(a) * rr, Math.sin(a) * rr, yy);
      dummy.lookAt(dummy.position.clone().multiplyScalar(1.4).setZ(yy * 2.2));
      dummy.updateMatrix();
      inst.setMatrixAt(n++, dummy.matrix);
    }
  }
  /* pave rows removed from the hero band: a polished solitaire reads as a clean mirror */

  var seatMat = new T.MeshPhysicalMaterial({ color: 0xc9a259, metalness: 1, roughness: 0.12, envMapIntensity: 1.6 });
  var seat = new T.Mesh(new T.TorusGeometry(0.146, 0.037, 14, 40), seatMat);
  seat.position.set(0, R + 0.06, 0); seat.rotation.x = Math.PI / 2;
  ring.add(seat);
  var stoneMat = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.008, transmission: 1, thickness: 1.25,
    ior: 2.42, envMapIntensity: 2.6, clearcoat: 1, clearcoatRoughness: 0.01, flatShading: true, transparent: true,
    attenuationColor: new T.Color(0xfff0d6), attenuationDistance: 0.75, iridescence: 0.22, iridescenceIOR: 1.9 });
  function brilliantGeo(Rr, tableR, crownH, pavH) {
    var N = 8, v = [];
    function pt(r, y, i) { var a = i / N * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }
    function tri(a, b, c) { v.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
    var G = [], TB = [];
    var jit = [1.0, 0.86, 1.12, 0.92, 1.06, 0.88, 1.14, 0.95];
    for (var i = 0; i < N; i++) {
      G.push(pt(Rr, 0, i));
      TB.push(pt(tableR * jit[i % N], crownH * (0.80 + 0.42 * jit[i % N]), i));
    }
    var C = [0, crownH, 0];
    for (var i = 0; i < N; i++) tri(C, TB[i], TB[(i + 1) % N]);
    for (var i = 0; i < N; i++) {
      var j = (i + 1) % N;
      tri(TB[i], G[i], G[j]);
      tri(TB[i], G[j], TB[j]);
    }
    var CU = [0, -pavH, 0];
    for (var i = 0; i < N; i++) { var j = (i + 1) % N; tri(G[i], CU, G[j]); }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }
  var stoneMat2 = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.028, envMap: stoneEnv,
    ior: 2.42, envMapIntensity: 2.6, emissive: 0x3a1e0c, emissiveIntensity: 0.38, clearcoat: 1, clearcoatRoughness: 0.0, flatShading: true,
    transparent: false, side: T.DoubleSide, iridescence: 0.42, iridescenceIOR: 1.9, iridescenceThicknessRange: [140, 540] });
  function oeCut(Rr, tableR, crownH, pavH) {
    var N = 16, v = [];
    function pt(r, y, i, off) { var a = (i + (off || 0)) / N * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }
    function tri(a, b, c) { v.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
    var G = [], TB = [], MC = [], MP = [];
    var jit = [1, 0.88, 1.10, 0.94, 1.06, 0.90, 1.14, 0.96, 1.02, 0.86, 1.12, 0.92, 1.08, 0.90, 1.16, 0.94];
    for (var i = 0; i < N; i++) {
      var j = jit[i % N];
      G.push(pt(Rr, 0, i));
      MC.push(pt(Rr * 0.80 * j, crownH * 0.48 * j, i, 0.5));
      TB.push(pt(tableR * j, crownH * (0.94 + 0.14 * j), i));
      MP.push(pt(Rr * 0.56 * j, -pavH * 0.44 * j, i, 0.5));
    }
    var C = [0, crownH, 0], CU = [0, -pavH, 0];
    for (var i = 0; i < N; i++) {
      var j2 = (i + 1) % N;
      tri(C, TB[i], TB[j2]);
      tri(TB[i], MC[i], MC[j2]); tri(TB[i], MC[j2], TB[j2]);
      tri(MC[i], G[i], G[j2]); tri(MC[i], G[j2], MC[j2]);
      tri(G[i], MP[i], MP[j2]); tri(G[i], MP[j2], G[j2]);
      tri(MP[i], CU, MP[j2]);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }
  var stoneGeo = oeCut(0.196, 0.108, 0.057, 0.150);
  function facetTint(geo) {
    if (!geo || geo.getAttribute('color')) return geo;
    var pos = geo.getAttribute('position'), cnt = pos.count, col = new Float32Array(cnt * 3);
    var ymin = 1e9, ymax = -1e9;
    for (var q = 0; q < cnt; q++) { var yy = pos.getY(q); if (yy < ymin) ymin = yy; if (yy > ymax) ymax = yy; }
    var span = (ymax - ymin) || 1;
    function hsh(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    for (var t = 0; t < cnt / 3; t++) {
      var cy = (pos.getY(t * 3) + pos.getY(t * 3 + 1) + pos.getY(t * 3 + 2)) / 3;
      var u = (cy - ymin) / span;
      var r1 = hsh(t * 3.1 + 1), r2 = hsh(t * 7.7 + 5), base;
      if (u > 0.86) base = 0.93 + 0.07 * r1;
      else if (u > 0.56) base = 0.54 + 0.34 * r1;
      else if (u > 0.30) base = 0.36 + 0.28 * r1;
      else if (u > 0.10) base = 0.24 + 0.34 * r2;
      else base = 0.10 + 0.18 * r2;
      if (r1 > 0.93) base = Math.min(1, base + 0.28);
      var warm = r2 > 0.5;
      var cr = base * (warm ? 1.0 : 0.87), cg = base * 0.95, cb = base * (warm ? 0.79 : 1.0);
      for (var k2 = 0; k2 < 3; k2++) { var i2 = (t * 3 + k2) * 3; col[i2] = cr; col[i2 + 1] = cg; col[i2 + 2] = cb; }
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return geo;
  }
  facetTint(stoneGeo);
  var CABR = 1, cabCap = 0.6, cabTheta = Math.acos(1 - cabCap / CABR), cabG = Math.sin(cabTheta);
  var cabGeo = new T.SphereGeometry(CABR, 64, 40, 0, Math.PI * 2, 0, cabTheta);
  cabGeo.scale(1 / cabG, 1 / cabG, 1 / cabG);
  cabGeo.translate(0, -cabCap / cabG, 0);
  cabGeo.scale(0.166, 0.166, 0.166);
  (function () {
    var pos = cabGeo.getAttribute('position'), cnt = pos.count, col = new Float32Array(cnt * 3);
    var C0 = new T.Color(0x08301f), C1 = new T.Color(0x051e14), C2 = new T.Color(0x02100a);
    for (var i = 0; i < cnt; i++) {
      var cx = pos.getX(i), cz = pos.getZ(i);
      var rr2 = Math.min(1, Math.sqrt(cx * cx + cz * cz));
      var cc = rr2 < 0.55 ? C0.clone().lerp(C1, rr2 / 0.55)
        : C1.clone().lerp(C2, Math.pow((rr2 - 0.55) / 0.45, 0.8));
      col[i * 3] = cc.r * 0.30; col[i * 3 + 1] = cc.g * 0.34; col[i * 3 + 2] = cc.b * 0.30;
    }
    cabGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  })();
  var cabMat = new T.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0,
    roughness: 0.16, clearcoat: 0.12, clearcoatRoughness: 0.06, envMap: stoneEnv, envMapIntensity: 0.22,
    emissive: new T.Color(0x03120c), emissiveIntensity: 0.05, side: T.DoubleSide });
  var cabBezelMat = new T.MeshPhysicalMaterial({ color: 0xdfa85c, metalness: 1, roughness: 0.142,
    envMap: stoneEnv, envMapIntensity: 1.0, clearcoat: 0.0, side: T.DoubleSide });
  var stone = new T.Mesh(cabGeo, cabMat);
  (function () {
    var prof = [[1.004, -0.095], [1.042, -0.070], [1.048, -0.020], [1.048, 0.028], [1.030, 0.062], [1.004, 0.072]];
    var pts = [];
    for (var i = 0; i < prof.length; i++) pts.push(new T.Vector2(prof[i][0], prof[i][1]));
    stone.add(new T.Mesh(new T.LatheGeometry(pts, 80), cabBezelMat));
    var ln = new T.Mesh(new T.TorusGeometry(1.006, 0.0035, 8, 96),
      new T.MeshBasicMaterial({ color: 0xfff0d2, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false }));
    ln.rotation.x = Math.PI / 2; ln.position.y = 0.006;
    stone.add(ln);
    for (var ci = 0; ci < stone.children.length; ci++) stone.children[ci].scale.setScalar(0.166);
  })();
  stone.position.set(0, R + 0.075, 0);
  stone.rotation.set(0.20, 0.4, 0.06);
  stone.scale.setScalar(1.0);
  ring.add(stone);
  ring.rotation.set(1.16, 0, 0.18);
  var SEAT0 = new T.Vector3(0, R + 0.06, 0), STONE0 = new T.Vector3(0, R + 0.145, 0);

  /* ---------------- the other two pieces ---------------- */
  var pendantWrap = new T.Group(), pendant = new T.Group();
  pendantWrap.add(pendant); scene.add(pendantWrap);
  (function () {
    var chain = new T.Mesh(new T.TorusGeometry(1.02, 0.014, 6, 64, Math.PI), goldMat);
    chain.rotation.z = Math.PI;
    pendant.add(chain);
    var bail = new T.Mesh(new T.TorusGeometry(0.072, 0.021, 8, 20), goldMat);
    bail.position.set(0, -1.02, 0);
    pendant.add(bail);
    var prof = [[0, -0.34], [0.07, -0.24], [0.135, -0.10], [0.165, 0.02], [0.155, 0.12], [0.115, 0.20], [0.055, 0.26], [0, 0.30]];
    var pts = [];
    for (var i = 0; i < prof.length; i++) pts.push(new T.Vector2(prof[i][0], prof[i][1]));
    var drop = new T.Mesh(new T.LatheGeometry(pts, 10), stoneMat2);
    drop.position.set(0, -1.44, 0);
    pendant.add(drop);
    pendant.position.y = 0.46;
  })();

  var hoopWrap = new T.Group(), hoop = new T.Group();
  hoopWrap.add(hoop); scene.add(hoopWrap);
  (function () {
    var tor = new T.Mesh(new T.TorusGeometry(0.62, 0.05, 16, 84), goldMat);
    tor.scale.set(1, 1.16, 1);
    hoop.add(tor);
    var pi = new T.InstancedMesh(new T.IcosahedronGeometry(0.024, 0), paveMat, 30);
    var d2 = new T.Object3D(), m2 = 0;
    for (var i = 0; i < 30; i++) {
      var a = (i / 30) * Math.PI * 2;
      d2.position.set(Math.cos(a) * 0.63, Math.sin(a) * 0.63 * 1.16, 0.042);
      d2.lookAt(d2.position.clone().multiplyScalar(2).setZ(0.7));
      d2.updateMatrix(); pi.setMatrixAt(m2++, d2.matrix);
    }
    hoop.add(pi);
    var hinge = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.14, 8), goldMat);
    hinge.position.set(0.6, 0.74, 0);
    hoop.add(hinge);
  })();

  var LX = small ? 1.75 : 3.2;
  pendantWrap.visible = false; hoopWrap.visible = false;
  var pieces = [
    { wrap: ringWrap, lineup: new T.Vector3(-LX, -0.05, 0), f: 0 }
  ];
  var sel = 0, asmA = 0, shake = 0;

  var flashMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, depthTest: false });
  var flash = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), flashMat);
  flash.position.copy(STONE0); flash.renderOrder = 6;
  ring.add(flash);

  var ptrLight = new T.PointLight(0xfff2da, 1.9, 6.0);
  scene.add(ptrLight);
  var ptr = { x: 0.62, y: 0.40, last: 0 }, pv3 = new T.Vector3();
  window.addEventListener('pointermove', function (e) {
    ptr.x = e.clientX / window.innerWidth; ptr.y = e.clientY / window.innerHeight; ptr.last = performance.now();
  }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    var tp = e.touches && e.touches[0]; if (!tp) return;
    ptr.x = tp.clientX / window.innerWidth; ptr.y = tp.clientY / window.innerHeight; ptr.last = performance.now();
  }, { passive: true });

  function layoutPieces(pp, dtMs) {
    if (cfg.on) {
      for (var ci = 0; ci < pieces.length; ci++) {
        var CW = pieces[ci].wrap;
        pieces[ci].f = ci === 0 ? 1 : 0;
        CW.visible = ci === 0;
        if (ci === 0) { CW.position.set(0, 0, 0); CW.scale.setScalar(small ? 0.72 : 1); }
      }
      return;
    }
    var hb = Math.max(0, Math.min(1, (0.095 - pp) / 0.03));
    var fb = Math.max(0, Math.min(1, (pp - 0.250) / 0.032));
    var show = pp > 0.152 && pp < 0.556 && !(pp > 0.354 && pp < 0.440);
    var k = 1 - Math.exp(-dtMs / 150);
    for (var i = 0; i < pieces.length; i++) {
      var P = pieces[i];
      var want = (pp > 0.250 && i === sel) ? 1 : 0;
      P.f += (want - P.f) * k;
      var f = P.f, w = P.wrap;
      var g = fb * f;
      var fx = (i === 0 && pp > 0.44) ? 1.7 : 0;
      var px = lerp(P.lineup.x, fx, g), py = P.lineup.y * (1 - g);
      if (i === 0) { px = lerp(small ? 0.0 : 0.02, px, 1 - hb); py = lerp(small ? 0.45 : 0.46, py, 1 - hb); }
      w.position.set(px, py, 0);
      var sc = (1 - fb) + fb * ((i === sel) ? Math.max(0.001, f) : 0);
      if (i === 0) sc = Math.max(sc, hb) * (1 + (small ? 0.32 : 0.22) * hb);
      w.scale.setScalar(Math.max(0.0001, sc));
      w.visible = (i === 0) ? (pp < 0.098 || show) : (show && sc > 0.03);
    }
  }

  function assembly(pp, t) {
    var s0 = 0.442, e0 = 0.522, a = 0, fl = 0;
    if (pp > s0) {
      var q = Math.max(0, Math.min(1.0001, (pp - s0) / (e0 - s0)));
      if (q < 0.40) a = 1 - Math.pow(1 - q / 0.40, 3);
      else if (q < 0.64) a = 1;
      else if (q < 0.90) a = 1 - Math.pow((q - 0.64) / 0.26, 0.62);
      else a = 0;
      if (q >= 0.90) fl = Math.max(0, 1 - (q - 0.90) / 0.10);
    }
    asmA = a;
    bandGrp.position.set(-0.95 * a, -0.30 * a, 0.28 * a);
    bandGrp.rotation.z = 0.34 * a;
    seat.position.set(0, SEAT0.y + 0.62 * a, 0.30 * a);
    seat.rotation.x = Math.PI / 2 + a * 1.05;
    stone.position.set(0, STONE0.y + 1.22 * a, 0.06 * a);
    stone.rotation.y = t * 0.35 + a * 2.2;
    flash.position.set(0, stone.position.y, stone.position.z + 0.18);
    flashMat.opacity = fl * 0.85;
    flash.visible = fl > 0.01;
    if (fl > 0.02) shake = Math.max(shake, fl * 0.06);
  }

  function pointer() {
    pv3.set(ptr.x * 2 - 1, -(ptr.y * 2 - 1), 0.5).unproject(cam);
    pv3.sub(cam.position).normalize().multiplyScalar(3.4).add(cam.position);
    ptrLight.position.copy(pv3);
    var hot = Math.max(0, 1 - (performance.now() - ptr.last) / 1100);
    ptrLight.intensity = 1.9 + hot * 2.4;
  }

  /* ---------------- extruded wordmark ---------------- */
  var WORD = 'SUVARNELLE', wordHero = null, wordClose = null;
  try {
    if (window.__FONT && T.Font && T.TextGeometry) {
      var font = new T.Font(window.__FONT);
      var makeWord = function (targetW, color, envI, lyr) {
        var grp = new T.Group(), letters = [], x = 0, track = 0.06;
        var mat = new T.MeshStandardMaterial({ color: color, metalness: 0.85, roughness: 0.38, envMapIntensity: envI * 1.6 });
        for (var i = 0; i < WORD.length; i++) {
          var g = new T.TextGeometry(WORD.charAt(i), { font: font, size: 0.52, height: 0.05, curveSegments: 5, bevelEnabled: false });
          g.computeBoundingBox();
          var bb = g.boundingBox, wdt = bb.max.x - bb.min.x;
          g.translate(-bb.min.x, -bb.min.y, 0);
          var m = new T.Mesh(g, mat);
          if (lyr) m.layers.set(lyr);
          m.position.set(x, 0, 0);
          x += wdt + track;
          var SC = small ? { sx: 0.32, sz: 0.9, rot: 0.22 } : { sx: 9, sz: 10, rot: 1 };
          letters.push({ m: m, bx: 0, sx: (Math.random() - 0.5) * SC.sx, sy: (Math.random() - 0.5) * 6,
            sz: (Math.random() - 0.5) * SC.sz, rx: (Math.random() - 0.5) * 6 * SC.rot, ry: (Math.random() - 0.5) * 6 * SC.rot, rz: (Math.random() - 0.5) * 4 * SC.rot });
          grp.add(m);
        }
        var total = x - track, s2 = targetW / total;
        for (var j = 0; j < letters.length; j++) { letters[j].m.position.x -= total / 2; letters[j].bx = letters[j].m.position.x; }
        grp.scale.set(s2, s2, s2);
        return { grp: grp, letters: letters, mat: mat };
      };
      wordHero = makeWord(small ? 3.3 : 4.7, 0x4a3816, 0.15, 1);
      wordHero.grp.position.set(small ? 0.0 : 1.9, small ? 4.20 : 2.12, -7.6);
      scene.add(wordHero.grp);
      var closeW = small ? 7.83 * (window.innerWidth / window.innerHeight) : 6.2;
      wordClose = makeWord(closeW, 0x9c7c3c, 0.30, 0);
      wordClose.grp.position.set(0, 0.50, -36);
      wordClose.grp.visible = false;
      scene.add(wordClose.grp);
    }
  } catch (e) { wordHero = null; wordClose = null; }

  function wordmark(pp, t) {
    if (wordHero) {
      wordHero.grp.visible = false;
      wordHero.grp.position.y = 2.12 + Math.sin(t * 0.4) * 0.035;
    }
    if (wordClose) {
      var on = (pp > 0.775) && !doc.body.classList.contains('cfgOpen');
      wordClose.grp.visible = on;
      if (on) {
        var k = Math.max(0, Math.min(1, (pp - 0.800) / 0.090));
        var e2 = 1 - Math.pow(1 - k, 3), r = 1 - e2;
        for (var i = 0; i < wordClose.letters.length; i++) {
          var L = wordClose.letters[i], m = L.m;
          m.position.x = L.bx + L.sx * r;
          m.position.y = L.sy * r;
          m.position.z = L.sz * r;
          m.rotation.set(L.rx * r, L.ry * r, L.rz * r);
        }
        wordClose.mat.envMapIntensity = 0.55 + 0.95 * Math.max(0, Math.min(1, (k - 0.84) / 0.16));
      }
    }
  }

  /* ---------------- glow card behind the ring ---------------- */
  var gc = doc.createElement('canvas'); gc.width = gc.height = 256;
  var gg = gc.getContext('2d');
  var rg = gg.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255,240,214,.85)'); rg.addColorStop(0.25, 'rgba(255,214,150,.34)');
  rg.addColorStop(0.6, 'rgba(198,161,91,.08)'); rg.addColorStop(1, 'rgba(198,161,91,0)');
  gg.fillStyle = rg; gg.fillRect(0, 0, 256, 256);
  var glowTex = new T.CanvasTexture(gc);
  flashMat.map = glowTex; flashMat.needsUpdate = true;
  var coreMat = new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, depthTest: false });
  var core = new T.Mesh(new T.PlaneGeometry(0.24, 0.24), coreMat);
  core.position.copy(STONE0); core.renderOrder = 7; ring.add(core);
  var glow = new T.Mesh(new T.PlaneGeometry(5.4, 5.4), new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false }));
  glow.position.set(0, 0.1, -1.9);
  glow.scale.setScalar(0.78);
  ringWrap.add(glow);
  glow.visible = false;

  /* ---------------- stone field ---------------- */
  var fieldN = small ? 9 : 22;
  var stoneField = new T.InstancedMesh(new T.OctahedronGeometry(0.3, 0), new T.MeshPhysicalMaterial({
    color: 0xa88a4e, metalness: 1, roughness: 0.26, envMapIntensity: 0.95 }), fieldN);
  var fd = new T.Object3D();
  for (var k = 0; k < fieldN; k++) {
    var ang = Math.random() * Math.PI * 2, rad = 2.4 + Math.random() * 6.2;
    fd.position.set(Math.cos(ang) * rad, (Math.random() - 0.5) * 6.4, -13 - Math.random() * 24);
    fd.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    var sc = 0.11 + Math.random() * 0.30;
    fd.scale.set(sc * (0.7 + Math.random() * 0.7), sc * (0.35 + Math.random() * 0.4), sc * (0.7 + Math.random() * 0.7));
    fd.updateMatrix();
    stoneField.setMatrixAt(k, fd.matrix);
  }
  scene.add(stoneField); stoneField.visible = false;

  /* ---------------- gold dust ---------------- */
  var COUNT = small ? 90 : 520;
  var pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT), siz = new Float32Array(COUNT);
  for (var p = 0; p < COUNT; p++) {
    pos[p * 3] = (Math.random() - 0.5) * 18;
    pos[p * 3 + 1] = (Math.random() - 0.5) * 10;
    pos[p * 3 + 2] = 5 - Math.random() * 44;
    seed[p] = Math.random() * 6.283;
    siz[p] = 0.6 + Math.random() * 2.2;
  }
  var pgeo = new T.BufferGeometry();
  pgeo.setAttribute('position', new T.BufferAttribute(pos, 3));
  pgeo.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  pgeo.setAttribute('aSize', new T.BufferAttribute(siz, 1));
  var pmat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: DPR }, uGold: { value: new T.Color(0xe8cf9a) } },
    vertexShader: 'attribute float aSeed;attribute float aSize;uniform float uTime;uniform float uDpr;varying float vA;' +
      'void main(){vec3 p=position;p.x+=sin(uTime*0.18+aSeed)*0.35;p.y+=cos(uTime*0.13+aSeed*1.7)*0.4;' +
      'vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uDpr*(16.0/max(0.6,-mv.z));' +
      'vA=clamp(1.0-(-mv.z)/34.0,0.05,1.0);}',
    fragmentShader: 'uniform vec3 uGold;varying float vA;void main(){vec2 d=gl_PointCoord-0.5;float r=length(d);' +
      'float a=smoothstep(0.5,0.0,r);gl_FragColor=vec4(uGold,a*a*vA*0.85);}'
  });
  var dust = new T.Points(pgeo, pmat);
  scene.add(dust);

  /* ---------------- liquid gold wall ---------------- */
  var liquidMat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGold: { value: new T.Color(0xc6a15b) }, uGoldL: { value: new T.Color(0xf0dcb4) }, uRes: { value: new T.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: [
      'varying vec2 vUv;uniform float uTime;uniform vec3 uGold;uniform vec3 uGoldL;',
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
      ' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
      'float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=0.5;}return v;}',
      'void main(){',
      ' vec2 uv=vUv*5.0;uv.x*=1.7;',
      ' float t=uTime*0.09;',
      ' vec2 q=vec2(fbm(uv*1.4+vec2(0.0,t)),fbm(uv*1.4+vec2(5.2,-t)));',
      ' float f=fbm(uv*2.2+q*2.4+vec2(t*0.7,-t*0.5));',
      ' float band=smoothstep(0.40,0.70,f);',
      ' vec3 col=mix(uGold*0.008,uGoldL*0.26,pow(band,2.2));',
      ' col+=pow(band,9.0)*0.30;',
      ' float spec=pow(smoothstep(0.80,0.94,f),9.0);',
      ' col+=spec*vec3(1.0,0.97,0.90)*0.75;',
      ' float sweep=pow(max(0.0,1.0-abs(fract(vUv.y*0.42+t*0.5)-0.5)*4.2),6.0);',
      ' col+=sweep*vec3(1.0,0.95,0.84)*0.22;',
      ' float vein=pow(max(0.0,1.0-abs(f-0.615)*16.0),3.0);',
      ' col+=vein*vec3(1.0,0.965,0.88)*2.1;',
      ' float vein2=pow(max(0.0,1.0-abs(f-0.52)*30.0),4.0);',
      ' col+=vein2*vec3(1.0,0.98,0.92)*0.9;',
      ' col*=vec3(1.14,0.99,0.78);',
      ' col*=0.75+0.15*uv.y;',
      ' gl_FragColor=vec4(col,1.0);}'
    ].join('\n')
  });
  var liquid = new T.Mesh(new T.PlaneGeometry(260, 150, 1, 1), liquidMat);
  liquid.position.set(0, 0, -50);
  liquid.visible = false;
  scene.add(liquid);

  /* ---------------- lights ---------------- */
  var key = new T.PointLight(0xffe9c4, 8, 18); key.position.set(2.6, 3.0, 3.4); scene.add(key);
  var rim = new T.PointLight(0xffd08a, 6, 16); rim.position.set(-3.2, 1.0, -1.6); scene.add(rim);
  var back = new T.PointLight(0xfff2d8, 4.5, 12); back.position.set(0.2, 0.4, -1.4); scene.add(back);
  var bounce = new T.PointLight(0xffa860, 3.0, 6); bounce.position.set(-0.5, -1.15, 2.0); scene.add(bounce);
  scene.add(new T.AmbientLight(0x2a1d12, 1.2));
  scene.traverse(function (o) { if (o.isLight) o.layers.enable(1); });

  /* ---------------- the world behind the piece: a lit jaali screen, workshop air ---------------- */
  var jaliMat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGold: { value: new T.Color(0xff9a3c) }, uDeep: { value: new T.Color(0x2a0f04) } },
    depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: [
      'uniform float uTime;uniform vec3 uGold;uniform vec3 uDeep;varying vec2 vUv;',
      'float arch(vec2 p){float w=0.30*(1.0-pow(clamp(p.y,0.0,1.0),1.9));return abs(p.x-0.5)-w;}',
      'void main(){',
      ' vec2 uv=vUv; uv.x+=uTime*0.010;',
      ' vec2 g=uv*vec2(7.0,1.0); vec2 c=fract(g);',
      ' float a=arch(c);',
      ' float open=smoothstep(0.015,-0.075,a);',
      ' float bar=smoothstep(0.030,0.0,abs(a));',
      ' float frame=step(0.955,fract(g.y))*0.6;',
      ' float glow=open*0.90+bar*0.30+frame*0.25;',
      ' vec2 q=(vUv-vec2(0.5,0.52))*vec2(1.30,1.05);',
      ' float halo=pow(smoothstep(1.05,0.0,length(q)),1.9);',
      ' float flick=0.94+0.06*sin(uTime*1.7)+0.03*sin(uTime*4.3+1.7);',
      ' float vig=smoothstep(1.25,0.15,length((vUv-vec2(0.5,0.52))*vec2(1.0,1.35)));'
      +' vec3 col=uGold*(bar*0.26)*vig*flick + uGold*halo*0.09*smoothstep(0.06,0.0,abs(a));'
      +' col*=vig;',
      ' gl_FragColor=vec4(col,1.0);}'
    ].join('\n')
  });
  var jali = new T.Mesh(new T.PlaneGeometry(64, 40), jaliMat);
  jali.position.set(0, 1.6, -13);
  jali.renderOrder = -10;
  scene.add(jali);

  var hazeMat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new T.Color(0xffb268) } },
    transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform float uTime;uniform vec3 uCol;varying vec2 vUv;' +
      'void main(){vec2 d=(vUv-0.5)*vec2(1.0,1.9);float r=length(d);' +
      'float a=smoothstep(0.62,0.0,r);a*=0.30+0.10*sin(uTime*0.7+vUv.x*3.0);' +
      'gl_FragColor=vec4(uCol,a*0.016);}'
  });
  var haze = new T.Mesh(new T.PlaneGeometry(30, 18), hazeMat);
  haze.position.set(0.6, 0.9, -6.2);
  haze.renderOrder = -9;
  scene.add(haze);

  var floorMat = new T.MeshStandardMaterial({ color: 0x1d130c, roughness: 0.52, metalness: 0.25, envMapIntensity: 0.35 });
  var floor = new T.Mesh(new T.PlaneGeometry(420, 420), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.35, -6); floor.visible = false; scene.add(floor);
  window.__W = { jali: jali, haze: haze, floor: floor, ring: ringWrap, scene: scene };

  /* ---------------- post chain ---------------- */
  var half = renderer.capabilities.isWebGL2 ? T.HalfFloatType : T.UnsignedByteType;
  var rtOpts = { type: half, minFilter: T.LinearFilter, magFilter: T.LinearFilter, encoding: T.LinearEncoding };
  var W0 = window.innerWidth, H0 = window.innerHeight;
  var rtScene = new T.WebGLRenderTarget(W0, H0, rtOpts);
  var bw = Math.max(1, Math.floor(W0 / 4)), bh = Math.max(1, Math.floor(H0 / 4));
  var rtA = new T.WebGLRenderTarget(bw, bh, rtOpts);
  var rtB = new T.WebGLRenderTarget(bw, bh, rtOpts);
  var quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var quadScene = new T.Scene();
  var quadMesh = new T.Mesh(new T.PlaneGeometry(2, 2), null);
  quadScene.add(quadMesh);
  var VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';

  var brightMat = new T.ShaderMaterial({ uniforms: { tDiffuse: { value: rtScene.texture }, uThreshold: { value: 5.5 }, uKnee: { value: 0.40 }, uTexel: { value: new T.Vector2(1 / bw, 1 / bh) } },
    vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: 'varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uThreshold;uniform float uKnee;uniform vec2 uTexel;' +
      'void main(){vec2 o=vec2(uTexel.x*1.7,0.0);' +
      'vec3 c=texture2D(tDiffuse,vUv-o*2.0).rgb*0.12+texture2D(tDiffuse,vUv-o).rgb*0.22' +
      '+texture2D(tDiffuse,vUv).rgb*0.32+texture2D(tDiffuse,vUv+o).rgb*0.22+texture2D(tDiffuse,vUv+o*2.0).rgb*0.12;' +
      'float l=max(c.r,max(c.g,c.b));float s=smoothstep(uThreshold,uThreshold+uKnee,l);gl_FragColor=vec4(c*s,1.0);}' });

  var blurMat = new T.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uDir: { value: new T.Vector2(1, 0) }, uTexel: { value: new T.Vector2(1 / bw, 1 / bh) } },
    vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: 'varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 uDir;uniform vec2 uTexel;' +
      'void main(){vec2 o=uDir*uTexel;vec3 c=texture2D(tDiffuse,vUv).rgb*0.227027;' +
      'c+=texture2D(tDiffuse,vUv+o*1.3846).rgb*0.316216;c+=texture2D(tDiffuse,vUv-o*1.3846).rgb*0.316216;' +
      'c+=texture2D(tDiffuse,vUv+o*3.2308).rgb*0.070270;c+=texture2D(tDiffuse,vUv-o*3.2308).rgb*0.070270;' +
      'gl_FragColor=vec4(c,1.0);}' });

  var finalMat = new T.ShaderMaterial({
    uniforms: { tScene: { value: rtScene.texture }, tBloom: { value: rtB.texture }, uBloom: { value: small ? 0.05 : 0.07 },
      uTime: { value: 0 }, uCA: { value: 0.0013 }, uRes: { value: new T.Vector2(W0, H0) }, uVig: { value: 0.8 }, uGrain: { value: 0.05 } },
    vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: 'varying vec2 vUv;uniform sampler2D tScene;uniform sampler2D tBloom;uniform float uBloom;uniform float uTime;' +
      'uniform float uCA;uniform vec2 uRes;uniform float uVig;uniform float uGrain;' +
      'vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}' +
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uTime*0.4)*43758.5453);}' +
      'void main(){vec2 uv=vUv;vec2 d=uv-0.5;float r2=dot(d,d);vec2 off=d*r2*uCA;vec3 col;' +
      'col.r=texture2D(tScene,uv+off).r;col.g=texture2D(tScene,uv).g;col.b=texture2D(tScene,uv-off).b;' +
      'col+=texture2D(tBloom,uv).rgb*uBloom;' +
      'col=aces(col);col=pow(col,vec3(1.0/2.2));' +
      'float v=smoothstep(1.2,0.3,length(d)*1.42);col*=mix(1.0,v,uVig);' +
      'col+=(hash(uv*uRes)-0.5)*uGrain;gl_FragColor=vec4(col,1.0);}' });

  function blit(mat, target) { quadMesh.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

  /* ---------------- camera path ---------------- */
  var PATH = [
    { p: 0.00, pos: [0.06, 0.26, 5.35], look: [0.03, 0.10, 0], fov: 34 },
    { p: 0.09, pos: [0.95, 0.88, 5.2], look: [0.50, 0.26, 0], fov: 35 },
    { p: 0.150, pos: [0.2, 1.05, 11.4], look: [0, 0.30, -1.0], fov: 40 },
    { p: 0.172, pos: [0.0, 1.00, 10.6], look: [0.0, -2.45, 0], fov: 38 },
    { p: 0.240, pos: [0.4, 1.00, 10.2], look: [0.15, -2.45, 0], fov: 38 },
    { p: 0.262, pos: [0.9, 1.00, 10.4], look: [0.2, 0.20, -0.6], fov: 40 },
    { p: 0.262, pos: [0, 0.85, 9.6], look: [0, 0.10, -0.6], fov: 40 },
    { p: 0.288, pos: [0, 0.50, 7.6], look: [-1.35, 0.02, 0], fov: 40 },
    { p: 0.345, pos: [0.9, 0.60, 7.4], look: [-1.30, 0.02, 0], fov: 40 },
    { p: 0.375, pos: [0, 0.80, 10.4], look: [2.9, 0.05, -1.0], fov: 40 },
    { p: 0.432, pos: [0.2, 0.70, 8.8], look: [2.5, 0.05, -1.0], fov: 40 },
    { p: 0.458, pos: [0.1, 0.55, 9.4], look: [0.42, 0.62, 0], fov: 42 },
    { p: 0.522, pos: [0.3, 0.60, 9.2], look: [0.42, 0.60, 0], fov: 42 },
    { p: 0.560, pos: [0.6, 1.85, 0.15], look: [0.2, 0.6, -7], fov: 44 },
    { p: 0.610, pos: [0, 0.75, -7.5], look: [0, 0.1, -17], fov: 46 },
    { p: 0.680, pos: [0, 0.40, -20], look: [0, 0.3, -34], fov: 44 },
    { p: 0.780, pos: [0, 0.45, -27], look: [0, 0.50, -36], fov: 42 },
    { p: 1.000, pos: [0, 0.45, -27.5], look: [0, 0.50, -36], fov: 40 }
  ];
  function smooth(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var camPos = new T.Vector3(0, 0.28, 6.6), camLook = new T.Vector3(0, 0.18, 0);
  function applyCam(pp) {
    if (cfg.on) {
      if (small) { camPos.set(0, 0.95, 10.4); camLook.set(0, -0.72, 0); }
      else { camPos.set(0, 1.50, 6.6); camLook.set(0, 0.62, 0); }
      if (Math.abs(cam.fov - 34) > 0.01) { cam.fov = 34; cam.updateProjectionMatrix(); }
      cam.position.copy(camPos); cam.lookAt(camLook);
      return;
    }
    var i = 0;
    while (i < PATH.length - 2 && pp > PATH[i + 1].p) i++;
    var a = PATH[i], b = PATH[i + 1];
    var t = smooth(Math.max(0, Math.min(1, (pp - a.p) / (b.p - a.p))));
    camPos.set(lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t));
    camLook.set(lerp(a.look[0], b.look[0], t), lerp(a.look[1], b.look[1], t), lerp(a.look[2], b.look[2], t));
    if (cam.aspect < 1.02) {
      var fit = Math.min(2.15, 0.92 / cam.aspect);
      if (pp > 0.155 && pp < 0.268) fit = 2.05;
      else if (pp > 0.268) fit = 1.45;
      camPos.sub(camLook).multiplyScalar(fit).add(camLook);
      if (pp < 0.16) { fit = 1.0; camLook.y += 0.24; }
      else if (pp > 0.75) camLook.y += 0.20;
      else camLook.y -= 2.10;
    }
    var fov = lerp(a.fov, b.fov, t);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(camPos);
    cam.lookAt(camLook);
  }

  /* ---------------- scroll state ---------------- */
  var acts = [].slice.call(doc.querySelectorAll('#overlay > section.panel'));
  var pnum = doc.getElementById('pnum');
  var chapters = [].slice.call(doc.querySelectorAll('#chapters div'));
  var progress = 0, targetProgress = 0;
  var maxScroll = 1;
  function measure() {
    maxScroll = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
  }
  function readScroll() {
    dirty = true; lastActive = performance.now();
    if (maxScroll < 20) measure();
    targetProgress = Math.max(0, Math.min(1, (window.pageYOffset || doc.documentElement.scrollTop) / maxScroll));
  }
  window.addEventListener('scroll', readScroll, { passive: true });

  function syncActs(pp) {
    for (var i = 0; i < acts.length; i++) {
      var a = acts[i];
      var s = parseFloat(a.dataset.start), e = parseFloat(a.dataset.end);
      var o = 0;
      if (pp >= s && pp < e) {
        var fade = Math.max(0.012, (e - s) * 0.14);
        var fadeOut = (e > 1.0) ? 1 : (e - pp) / fade;
        o = Math.min(1, Math.min(s <= 0.0001 ? 1 : (pp - s) / fade, fadeOut));
        o = Math.max(0, o);
      }
      a.style.opacity = o.toFixed(3);
      var shift = (pp - (s + e) / 2) * 90;
      a.style.transform = 'translate3d(0,' + shift.toFixed(1) + 'px,0)';
      if (o > 0.55) a.classList.add('on'); else a.classList.remove('on');
    }
    var n = acts.length, idx = 1, bestO = -1;
    for (var q = 0; q < n; q++) {
      var qo = parseFloat(acts[q].style.opacity || '0');
      if (qo > bestO + 1e-6) { bestO = qo; idx = q + 1; }
    }
    if (pnum) pnum.textContent = (idx < 10 ? '0' : '') + idx + ' / ' + (n < 10 ? '0' : '') + n;
    for (var c = 0; c < chapters.length; c++) {
      var cs = 0.532 + c * 0.0095;
      if (pp > cs && pp < cs + 0.0115) chapters[c].classList.add('on'); else chapters[c].classList.remove('on');
    }
  }

  /* ---------------- hero char shatter ---------------- */
  var heroChars = [];
  (function () {
    var h1 = doc.getElementById('heroH1');
    if (!h1) return;
    var spans = [].slice.call(h1.querySelectorAll('span'));
    spans.forEach(function (sp) {
      var txt = sp.textContent, frag = doc.createDocumentFragment();
      for (var i = 0; i < txt.length; i++) {
        var ch = doc.createElement('span');
        ch.textContent = txt[i] === ' ' ? '\u00A0' : txt[i];
        ch.style.display = 'inline-block';
        ch.dataset.rx = (Math.random() - 0.5) * 220;
        ch.dataset.ry = (Math.random() - 0.5) * 160;
        ch.dataset.rz = (Math.random() - 0.5) * 90;
        frag.appendChild(ch);
        heroChars.push(ch);
      }
      sp.textContent = '';
      sp.appendChild(frag);
    });
  })();
  function shatter(pp) {
    if (!heroChars.length) return;
    var k = Math.max(0, Math.min(1, (pp - 0.005) / 0.115));
    var e = k * k;
    for (var i = 0; i < heroChars.length; i++) {
      var c = heroChars[i];
      if (reduce) { c.style.transform = 'none'; c.style.opacity = 1; continue; }
      var rx = parseFloat(c.dataset.rx) * e, ry = parseFloat(c.dataset.ry) * e, rz = parseFloat(c.dataset.rz) * e;
      c.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0) rotate(' + rz.toFixed(1) + 'deg)';
      c.style.opacity = (1 - k * 1.05).toFixed(3);
    }
  }

  /* ---------------- product viewer ---------------- */
  var drag = { on: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, tilt: 0, target: 0, targetTilt: 0 };
  var metals = [
    { name: 'Yellow gold', color: 0xc9a259, rough: 0.17 },
    { name: 'White gold', color: 0xd8d8d2, rough: 0.10 },
    { name: 'Rose gold', color: 0xc98d76, rough: 0.15 },
    { name: 'Platinum', color: 0xcfd3d8, rough: 0.14 }
  ];
  var metalIdx = 0, metalTurns = 0;
  var metalRow = doc.getElementById('metalRow');
  var viewerState = doc.getElementById('viewerState');
  function setMetal(i) {
    metalIdx = (i + metals.length) % metals.length;
    var m = metals[metalIdx];
    goldMat.color.setHex(m.color); goldMat.roughness = m.rough;
    seatMat.color.setHex(m.color);
    if (metalRow) [].slice.call(metalRow.children).forEach(function (b, j) { b.className = j === metalIdx ? 'on' : ''; });
    if (viewerState) viewerState.textContent = m.name + ' \u00B7 drag to turn';
  }
  function chime() {
    if (!audioOn || !ctx) return;
    try {
      var o = ctx.createOscillator(), g2 = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g2.gain.setValueAtTime(0, ctx.currentTime);
      g2.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.02);
      g2.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
      o.connect(g2); g2.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 1.2);
    } catch (e) {}
  }
  var heroActive = function (pp) { return pp > 0.26 && pp < 0.44; };
  var pieceMeta = [
    { name: 'The Emerald Cabochon', desc: 'One emerald, cut en cabochon and set in a plain band of eighteen-karat gold. Turn it.' }
  ];
  var pieceRow = doc.getElementById('pieceRow');
  function selectPiece(i) {
    sel = Math.max(0, Math.min(pieces.length - 1, i));
    var m = pieceMeta[sel];
    var n1 = doc.getElementById('pieceName'), d1 = doc.getElementById('pieceDesc');
    if (n1) n1.textContent = m.name;
    if (d1) d1.textContent = m.desc;
    if (pieceRow) [].slice.call(pieceRow.children).forEach(function (b, j) { b.className = j === sel ? 'on' : ''; });
    var lineup = doc.getElementById('lineup');
    if (lineup) [].slice.call(lineup.children).forEach(function (b, j) { b.classList.toggle('on', j === sel); });
    if (viewerState) viewerState.textContent = metals[metalIdx].name + ' - drag to turn';
  }
  function goTo(p) {
    window.scrollTo({ top: Math.round(maxScroll * p), behavior: reduce ? 'auto' : 'smooth' });
  }

  function bindDrag() {
    canvas.style.pointerEvents = 'auto';
    canvas.addEventListener('pointerdown', function (e) {
      if (!heroActive(progress) && !cfg.on) return;
      drag.on = true; drag.x = e.clientX; drag.y = e.clientY; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      if (viewerState) viewerState.textContent = 'Turning \u00B7 ' + metals[metalIdx].name;
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag.on) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      drag.vx = dx * 0.006; drag.vy = dy * 0.004;
      drag.target += dx * 0.008; drag.targetTilt = Math.max(-0.5, Math.min(0.5, drag.targetTilt + dy * 0.003));
    });
    var up = function () {
      if (!drag.on) return;
      drag.on = false;
      metalTurns += Math.abs(drag.target) > 1.1 ? 1 : 0;
      drag.target = 0;
      if (viewerState) viewerState.textContent = metals[metalIdx].name + ' gold \u00B7 drag to turn';
      chime();
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    if (metalRow) [].slice.call(metalRow.children).forEach(function (b, j) {
      b.style.pointerEvents = 'auto'; b.style.cursor = 'pointer';
      b.addEventListener('click', function () { setMetal(j); });
    });
    if (pieceRow) [].slice.call(pieceRow.children).forEach(function (b, j) {
      b.style.pointerEvents = 'auto'; b.style.cursor = 'pointer';
      b.addEventListener('click', function () { selectPiece(j); });
    });
    var filtersEl = doc.getElementById('filters'), gridEl = doc.getElementById('grid');
    if (filtersEl) [].slice.call(filtersEl.children).forEach(function (b) {
      b.style.cursor = 'pointer';
      b.addEventListener('click', function () {
        [].slice.call(filtersEl.children).forEach(function (x) { x.className = ''; });
        b.className = 'on';
        var cat = b.dataset.cat;
        [].slice.call(gridEl.children).forEach(function (c) {
          c.classList.toggle('hide', cat !== 'all' && c.dataset.cat !== cat);
        });
      });
    });
    if (gridEl) [].slice.call(gridEl.children).forEach(function (c) {
      c.addEventListener('click', function () {
        selectPiece(parseInt(c.dataset.piece, 10));
        setMetal(parseInt(c.dataset.metal || '0', 10));
        goTo(0.300);
      });
    });
    var cta = doc.getElementById('ctaBtn');
    if (cta) cta.addEventListener('click', function (e) { e.preventDefault(); goTo(0.700); });
  }

  /* ---------------- sound ---------------- */
  var audioOn = false, ctx = null, ambGain = null;
  var soundBtn = doc.getElementById('soundBtn');
  function startAudio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (ambGain) return true;
    ambGain = ctx.createGain(); ambGain.gain.value = 0;
    var filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 720; filt.Q.value = 0.6;
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
    o1.type = 'sine'; o1.frequency.value = 110;
    o2.type = 'sine'; o2.frequency.value = 164.8;
    o3.type = 'triangle'; o3.frequency.value = 329.6;
    var g3 = ctx.createGain(); g3.gain.value = 0.16;
    o1.connect(filt); o2.connect(filt); o3.connect(g3); g3.connect(filt);
    filt.connect(ambGain); ambGain.connect(ctx.destination);
    var lfo = ctx.createOscillator(), lg2 = ctx.createGain();
    lfo.frequency.value = 0.08; lg2.gain.value = 220;
    lfo.connect(lg2); lg2.connect(filt.frequency);
    o1.start(); o2.start(); o3.start(); lfo.start();
    ambGain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 2.2);
    return true;
  }
  if (soundBtn) soundBtn.addEventListener('click', function () {
    audioOn = !audioOn;
    soundBtn.setAttribute('aria-pressed', audioOn ? 'true' : 'false');
    soundBtn.querySelector('span:last-child').textContent = audioOn ? 'Sound on' : 'Sound off';
    if (audioOn) { if (!startAudio()) { audioOn = false; soundBtn.setAttribute('aria-pressed', 'false'); } }
    else if (ambGain && ctx) ambGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
  });

  /* ---------------- form ---------------- */
  var form = doc.getElementById('appt');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true;
    function check(wrapId, inputId, test, msg) {
      var w = doc.getElementById(wrapId), inp = doc.getElementById(inputId);
      var err = w.querySelector('.err');
      if (!test(inp.value.trim())) { w.classList.add('bad'); err.textContent = msg; ok = false; }
      else { w.classList.remove('bad'); err.textContent = ''; }
    }
    check('fName', 'nName', function (v) { return v.length > 1; }, 'A name, please');
    check('fMail', 'nMail', function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }, 'A working email, please');
    check('fAbout', 'nAbout', function (v) { return !!v; }, 'Choose one');
    if (!ok) return;
    doc.getElementById('okMsg').classList.add('show');
    chime();
  });

  /* ---------------- resize ---------------- */
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    small = w < 760;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5));
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    rtScene.setSize(w, h);
    bw = Math.max(1, Math.floor(w / 4)); bh = Math.max(1, Math.floor(h / 4));
    rtA.setSize(bw, bh); rtB.setSize(bw, bh);
    blurMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    brightMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    finalMat.uniforms.uRes.value.set(w, h);
    measure(); readScroll();
  }
  window.__info = function () {
    try { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
      geos: renderer.info.memory.geometries, texs: renderer.info.memory.textures,
      progs: renderer.info.programs ? renderer.info.programs.length : -1,
      frameAvg: window.__frameAvg || null, degraded: !!window.__degraded }; } catch (e) { return { err: '' + e }; }
  };
  window.addEventListener('resize', resize, function () {});


  /* ---------------- loop ---------------- */
  var govStart = performance.now(), govFrames = 0, govDone = false, govAvg = 0;
  var clock0 = performance.now(), frames = 0, lastScroll = -1, lastFrame = performance.now(), dirty = true;
  var lastDrawn = 0, lastPtr = 0, settleAt = 0, lastActive = 0;
  function loop() {
    if (doc.hidden) { requestAnimationFrame(loop); return; }
    if (window.__s2paused && window.__s2paused()) { requestAnimationFrame(loop); return; }
    if (reduce && !dirty) { requestAnimationFrame(loop); return; }
    var stillAct = (progress > 0.650) || (progress > 0.356 && progress < 0.440);
    if (stillAct && !dirty && Math.abs(targetProgress - progress) < 0.0004 && !drag.on &&
        (performance.now() - Math.max(ptr.last, lastActive)) > 450) {
      requestAnimationFrame(loop);
      return;
    }
    dirty = false;
    lastDrawn = performance.now();
    var now = performance.now(), t = (now - clock0) / 1000;
    var dtMs = Math.max(1, Math.min(250, now - lastFrame)); lastFrame = now;
    progress += (targetProgress - progress) * (1 - Math.exp(-dtMs / 95));
    if (Math.abs(targetProgress - progress) < 0.0006) progress = targetProgress;

    var pp = reduce ? 0 : progress;
    applyCam(pp);

    if (typeof inst !== 'undefined') inst.visible = pp > 0.105;

    if (!reduce && !window.__calm) {
      var heroB = Math.max(0, Math.min(1, (0.098 - pp) / 0.03));
      var free = 1 - heroB;
      ring.rotation.z = 0.18 + free * (Math.sin(t * 0.24) * 0.05 + drag.target) - asmA * 0.18;
      ring.rotation.x = 1.16 + free * (Math.sin(t * 0.19) * 0.045 + drag.targetTilt) - asmA * 0.95;
      ringWrap.rotation.y = heroB * (small ? 0.80 : 1.05) + (1 - heroB) * (Math.sin(t * 0.23) * 0.42 + Math.sin(t * 0.07) * 0.10);
      drag.target *= 0.94; drag.targetTilt *= 0.94;
      stoneField.rotation.y = t * 0.02; stoneField.visible = false;
      pmat.uniforms.uTime.value = t;
      liquidMat.uniforms.uTime.value = t;
      liquid.visible = pp > 0.58 && pp < 0.655;
      finalMat.uniforms.uTime.value = t;
      dust.position.x = Math.sin(t * 0.06) * 0.4; dust.visible = pp > 0.03;
      stone.visible = true; seat.visible = true; core.visible = false;
      if (pp <= 0.05) { flash.visible = false; flashMat.opacity = 0; }
      jaliMat.uniforms.uTime.value = t;
      hazeMat.uniforms.uTime.value = t;
      if (glow) glow.material.opacity = 0;
    } else {
      ring.rotation.set(1.16, 0, 0.18);
      liquidMat.uniforms.uTime.value = 3.0;
      liquid.visible = false;
      if (glow) glow.material.opacity = 0;
    }

    if (cfg.on) {
      if (!reduce && !window.__calm) cfg.turn += 0.0034;
      ring.rotation.set(0.98, cfg.turn + drag.target, 0.05);
      stone.rotation.set(0.62, 0.4 + Math.sin(t * 0.7) * 0.22, 0.06);
      if (wordHero) wordHero.grp.visible = false;
      if (wordClose) wordClose.grp.visible = false;
    }
    layoutPieces(pp, dtMs);
    /* framing of the hero ring, applied after the piece layout sets it */
    var hw2 = Math.max(0, Math.min(1, Math.min((pp - 0.100) / 0.012, (0.146 - pp) / 0.008)));
    if (hw2 > 0) ringWrap.position.x += (small ? 1.38 : 1.70) * hw2;
    if (small) {
      var hw7 = Math.max(0, Math.min(1, Math.min((pp - 0.512) / 0.033, (0.602 - pp) / 0.020)));
      if (hw7 > 0) ringWrap.position.y -= 0.62 * hw7;
    }
    var inColl = (pp >= 0.150 && pp <= 0.262);
    pendantWrap.visible = hoopWrap.visible = false;
    ringWrap.visible = !inColl && !(small && pp > 0.345 && pp < 0.448);
    haze.visible = !(pp > 0.345 && pp < 0.448);
    assembly(pp, t);
    wordmark(pp, t);
    if (!reduce && !cfg.on && performance.now() - ptr.last > 1800) {
      ptr.x = 0.5 + 0.24 * Math.sin(t * 0.21);
      ptr.y = 0.42 + 0.10 * Math.cos(t * 0.17);
    }
    pointer();
    if (shake > 0.0006) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; shake *= 0.84; }

    syncActs(pp);
    if (!reduce) shatter(pp);

    renderer.info.reset();
    renderer.setRenderTarget(rtScene);
    renderer.render(scene, cam);
    if (BLOOM) {
      brightMat.uniforms.tDiffuse.value = rtScene.texture;
      blit(brightMat, rtA);
      blurMat.uniforms.tDiffuse.value = rtA.texture; blurMat.uniforms.uDir.value.set(0, 1); blit(blurMat, rtB);
    }
    blit(finalMat, null);
    var wOn = !doc.body.classList.contains('cfgOpen') && ((wordHero && wordHero.grp.visible) || (wordClose && wordClose.grp.visible));
    if (wOn) {
      renderer.autoClear = false;
      renderer.clearDepth();
      var bgSave = scene.background; scene.background = null;
      cam.layers.set(1);
      renderer.render(scene, cam);
      cam.layers.set(0);
      scene.background = bgSave;
      renderer.autoClear = true;
    }

    govFrames++;
    if (!govDone && t > 2.6) {
      govDone = true;
      govAvg = (performance.now() - govStart) / Math.max(1, govFrames);
      window.__frameAvg = Math.round(govAvg * 10) / 10;
      if (govAvg > 22) {
        window.__degraded = true;
        renderer.setPixelRatio(Math.min(1, DPR));
        rtScene.setSize(Math.round(window.innerWidth * 0.78), Math.round(window.innerHeight * 0.78));
        try { dust.geometry.setDrawRange(0, Math.floor(dust.geometry.attributes.position.count * 0.4)); } catch (e) {}
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      }
    }
    frames++;
    if (frames === 2) { preBar.style.width = '70%'; openPre(); body.classList.add('ready'); }
    requestAnimationFrame(loop);
  }

  /* ============================================================
     STAGE TWO : shell, routing, reading panels
     ============================================================ */
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  function inr(n) {
    var s = String(Math.round(n)), neg = s.charAt(0) === '-'; if (neg) s = s.slice(1);
    var last = s.slice(-3), rest = s.slice(0, -3);
    if (rest) { rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); s = rest + ',' + last; }
    return (neg ? '\u2212' : '') + '\u20B9' + s;
  }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('suv.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('suv.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var toastEl = $('#toast'), toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  /* ---------- overlay stack ---------- */
  var stack = [], scrim = $('#scrim'), lastFocus = null;
  var BTN = { menuOv: 'menuBtn', searchOv: 'searchBtn', bagDrawer: 'bagBtn', wishDrawer: 'wishBtn' };
  function topSheet() { return stack.length ? doc.getElementById(stack[stack.length - 1]) : null; }
  function openOv(id) {
    var el = doc.getElementById(id); if (!el) return;
    if (!stack.length) lastFocus = doc.activeElement;
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    if (BTN[id]) { var b = doc.getElementById(BTN[id]); if (b) b.setAttribute('aria-expanded', 'true'); }
    if (id === 'bagDrawer' || id === 'wishDrawer') scrim.classList.add('open');
    dirty = true;
    if (stack.indexOf(id) < 0) stack.push(id);
    body.classList.add('lock'); body.classList.add('sheetOpen');
    if (id !== 'cfg') setTimeout(function () {
      if (el.classList.contains('open')) { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex','-1'); try { el.focus({ preventScroll: true }); } catch (e) {} }
    }, 430);
  }
  function closeOv(id) {
    var el = doc.getElementById(id); if (!el) return;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
    if (BTN[id]) { var b = doc.getElementById(BTN[id]); if (b) b.setAttribute('aria-expanded', 'false'); }
    var i = stack.indexOf(id); if (i >= 0) stack.splice(i, 1);
    if (!stack.length) {
      scrim.classList.remove('open'); body.classList.remove('lock'); body.classList.remove('sheetOpen');
      dirty = true;
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      if (location.hash.indexOf('#/') === 0) history.replaceState(null, '', location.pathname + location.search);
    }
    if (id === 'cfg') cfgClose();
  }
  function closeTop() { var t = topSheet(); if (t) closeOv(t.id); }
  scrim.addEventListener('click', function () { closeTop(); });
  doc.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-close]');
    if (c) { e.preventDefault(); closeOv(c.getAttribute('data-close')); }
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var t = topSheet(); if (t) { e.preventDefault(); closeOv(t.id); }
      return;
    }
    if (e.key === 'Tab') {
      var t = topSheet(); if (!t) return;
      var f = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', t)
        .filter(function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/input|textarea|select/i.test((doc.activeElement || {}).tagName || '')) {
      e.preventDefault(); openSearch();
    }
  });

  /* ---------- content ---------- */
  var IMG = window.__IMG || {};
  var CARDIMG = ['th-emerald','th-pave','th-ruby','th-signet','th-pendant'];
  $$('#grid .card').forEach(function (c, i) { var t = c.querySelector('.thumb'), k = CARDIMG[i]; if (t && IMG[k]) { t.innerHTML = '<img src="' + IMG[k] + '" alt="" width="480" height="208" loading="lazy" decoding="async">'; } });
  var LOOK = [
    { k: 'emerald1', t: 'The emerald', s: 'Cabochon emerald, 18k gold' },
    { k: 'pave1', t: 'The eternity band', s: 'Old-cut stones, set the whole way round' },
    { k: 'ruby1', t: 'The ruby', s: 'One ruby, four claws' },
    { k: 'signet1', t: 'The signet', s: 'Flat oval face, unengraved' },
    { k: 'pendant1', t: 'The pendant', s: 'Sapphire in a low bezel' }
  ];
  var JOURNAL = [
    {
      id: 'old-cuts', date: 'November 2026', title: 'On old cuts',
      stand: 'A diamond cut before 1930 was cut for candlelight. It is worse at brilliance and better at everything else.',
      body: [
        'A modern round brilliant is an engineering answer to a physics question: how do you return the most white light from the top of a stone. It was worked out in the 1910s, refined by machines in the 1950s, and it is very good at what it does.',
        'An old cut is the answer to a different question, asked by people who were lit by flame. The table is small, the crown is high, the facets are big and few, and there is a large flat culet at the bottom of the pavilion. Look into one and you see the candle through the stone, not a mirror.',
        'We buy old cuts because they behave like objects rather than like mirrors. They go dark in low light and then catch, all at once, when a hand moves. A stone that is always bright is a stone you stop looking at.',
        'There is a cost. Old cuts are not calibrated, so every seat is cut for one stone, and a pave run of them takes three times as long as a run of moderns. That is why the house sets them by hand, and why eleven pieces a year is not a marketing decision.'
      ]
    },
    {
      id: 'north-window', date: 'October 2026', title: 'The north window',
      stand: 'In Jaipur, the useful light is not the bright light. It is the light that does not change.',
      body: [
        'A stone graded under a bulb is a stone graded by the bulb. A stone graded under a south window in the afternoon is a stone graded by the sun, which is a different stone at four o clock than it was at noon.',
        'The bench has two windows facing north. The light that comes through them is reflected sky, indirect, cool, and roughly the same from ten in the morning until four in the afternoon. That is the whole reason the table has not been moved in fifty years.',
        'Every stone that enters the house is graded there, at eleven, by the person who will set it. If it is a stone we cannot grade that way, we do not buy it, because we cannot promise what it will look like in a room we have never seen.',
        'Clients sometimes ask for a photograph of a stone. We send one, and then we say the same thing every time: the photograph is a picture of the stone in a light you will not be standing in.'
      ]
    },
    {
      id: 'hallmark', date: 'September 2026', title: 'What a hallmark does not say',
      stand: 'A stamp tells you the metal is what it claims. It does not tell you who made the piece, or whether they were in a hurry.',
      body: [
        'A hallmark is an assay. It says that the metal in this object is 750 parts gold per thousand, or 950 platinum. It is a good thing, it is legally required, and it is the least interesting fact about a piece.',
        'What it does not say: how thick the shank is at the bottom, where a band always wears first. Whether the seats were cut to the stones or the stones chosen to the seats. Whether the joint under the setting was filed or filled.',
        'The house keeps a ledger. Drawing number, stones, carats, hours, the hand that raised it, the hand that set it, the day it was finished. If a piece comes back in twenty years, we open the book and know exactly what we are looking at.',
        'This is not romance. It is the only way to service something properly. A jeweller who cannot tell you who made a ring cannot tell you how it was made, and will guess, and the guess will cost you a stone.'
      ]
    }
  ];
  var LEGAL = {
    privacy: {
      kicker: 'Privacy', title: 'Privacy',
      body: '<h4>What this site keeps</h4><p>Nothing leaves your device. The bag, the saved pieces, your reading mode and your appointment draft are stored in this browser only, under a key that begins with <b>suv.</b>. There is no account, no analytics, no cookie set by a third party, and no server to send anything to.</p><h4>What the forms do</h4><p>The enquiry, commission and appointment forms validate your input in the browser and then show a confirmation. They do not transmit. Clearing your browser data removes every trace of what you entered.</p><h4>If this were a real house</h4><p>It would keep what you sent, for as long as the ledger needs it, and would not sell it. That is the policy the copy on this page describes, because a concept study should still be honest about the shape of the thing.</p>'
    },
    terms: {
      kicker: 'Terms', title: 'Terms',
      body: '<h4>The short version</h4><p>Suvarnelle is an invented house, built as a design study. No piece shown here exists, nothing is for sale, no payment is taken, and no order placed on this site creates an obligation for anyone.</p><h4>Prices</h4><p>Prices are illustrative and in Indian rupees. They are computed live by the configurator from a base price and the options you choose, to show how a real house prices a commission. They are not quotes.</p><h4>Content</h4><p>All copy, drawings and renders were made for this study. The addresses, telephone number and email address are placeholders; the lane in the drawn plan is real, the haveli is not.</p><h4>Liability</h4><p>None accepted, none needed. Nothing here is advice about buying jewellery, and no stone described here can be bought from us.</p>'
    },
    a11y: {
      kicker: 'Accessibility', title: 'Accessibility',
      body: '<h4>What was built in</h4><p>Every control is reachable by keyboard, and the overlays trap focus while open and return it when closed. Escape closes the topmost layer. The search opens on <b>/</b>. Text meets a 4.5:1 contrast ratio against its background, including the muted copy, which was raised from 62 per cent to 70 per cent opacity for exactly this reason.</p><h4>Motion</h4><p>The film stops when the system asks for reduced motion: no camera drift, no liquid, no particles, and a still frame instead of an animation. Ambient motion can also be switched off by hand in the menu, and reading mode removes the 3D scene entirely for low-power devices.</p><h4>Known limits</h4><p>The piece can be dragged with a pointer but cannot yet be turned with the keyboard alone; the configurator exposes every option as a button, so nothing is only reachable by dragging. The drawn plan in Visit is decorative and has a text alternative in the addresses beside it.</p>'
    }
  };
  var KICK = { atelier: 'Atelier', lookbook: 'Lookbook', journal: 'Journal', sizes: 'Sizing', care: 'Materials', shipping: 'Shipping', commission: 'Commission', visit: 'Visit', gift: 'Gift finder', legal: 'Legal', article: 'Journal', testimonials: 'Testimonials' };

  /* ---------- panel rendering ---------- */
  var panel = $('#panel'), panelBody = $('#panelBody'), panelKicker = $('#panelKicker');
  var currentView = null;
  function renderPanel(name, extra) {
    var t = doc.getElementById('t-' + name);
    if (!t) return notFound();
    currentView = name;
    panelKicker.textContent = KICK[name] || 'Suvarnelle';
    panelBody.innerHTML = '<div class="load"><i></i><i></i><i></i></div>';
    panel.scrollTop = 0;
    openOv('panel');
    setTimeout(function () {
      if (!panel.classList.contains('open')) return;
      panelBody.innerHTML = '';
      panelBody.appendChild(t.content.cloneNode(true));
      if (name === 'lookbook') fillLook();
      if (name === 'atelier') fillPlates('#atelierPlates', LOOK.slice(0, 3));
      if (name === 'journal') fillJournal();
      if (name === 'sizes') fillSizes();
      if (name === 'visit') initAppt();
      if (name === 'commission') bindComm();
      if (name === 'gift') bindGift();
      if (name === 'legal') fillLegal(extra && extra.legal);
      if (name === 'article') fillArticle(extra && extra.article);
      panel.scrollTop = 0;
      var h = panelBody.querySelector('h2');
      if (h) h.setAttribute('tabindex', '-1');
    }, 170);
  }
  function fillPlates(sel, list) {
    var el = $(sel); if (!el) return;
    el.innerHTML = list.map(function (p) {
      var src = IMG[p.k];
      return '<figure class="plate">' + (src ? '<img src="' + src + '" alt="' + p.s + '" decoding="async">' : '') +
        '<figcaption>' + p.t + '</figcaption></figure>';
    }).join('');
  }
  function fillLook() {
    var el = $('#lookPlates'); if (!el) return;
    el.innerHTML = LOOK.map(function (p) {
      var src = IMG[p.k];
      return '<figure class="plate">' + (src ? '<img src="' + src + '" alt="' + p.s + '" decoding="async">' : '') +
        '<figcaption>' + p.t + '</figcaption></figure>';
    }).join('');
  }
  function fillJournal() {
    var el = $('#journalList'); if (!el) return;
    el.innerHTML = JOURNAL.map(function (a, i) {
      return '<button class="jrow" data-article="' + i + '"><i>' + a.date + '</i><div><b>' + a.title + '</b><em>' + a.stand + '</em></div><span>Read</span></button>';
    }).join('');
  }
  function fillArticle(i) {
    var a = JOURNAL[i]; if (!a) return;
    var k = $('#artKicker'), t = $('#artTitle'), s = $('#artStand'), b = $('#artBody');
    if (k) k.textContent = 'Journal \u00B7 ' + a.date;
    if (t) t.textContent = a.title;
    if (s) s.textContent = a.stand;
    if (b) b.innerHTML = a.body.map(function (p, j) { return '<p class="' + (j === 0 ? 'drop' : '') + '">' + p + '</p>'; }).join('');
    panelKicker.textContent = 'Journal';
  }
  function fillSizes() {
    var el = $('#sizeRows'); if (!el) return;
    var rows = '', d = [15.3, 15.9, 16.5, 17.1, 17.8, 18.4, 19.0, 19.7, 20.3, 20.9, 21.6];
    var us = ['4\u00BD', '5\u00BD', '6', '7', '7\u00BD', '8', '8\u00BD', '9\u00BD', '10', '10\u00BD', '11\u00BD'];
    var uk = ['I', 'K', 'L', 'N', 'O', 'P', 'Q', 'R', 'T', 'U', 'V'];
    for (var i = 0; i < d.length; i++) {
      rows += '<tr' + (i === 5 ? ' class="me"' : '') + '><td>' + (6 + i) + '</td><td>' + d[i].toFixed(1) + ' mm</td><td>' + (d[i] * Math.PI).toFixed(1) + ' mm</td><td>' + us[i] + '</td><td>' + uk[i] + '</td></tr>';
    }
    el.innerHTML = rows;
  }
  function fillLegal(key) {
    var l = LEGAL[key] || LEGAL.privacy;
    var k = $('#legalKicker'), t = $('#legalTitle'), b = $('#legalBody');
    if (k) k.textContent = l.kicker;
    if (t) t.textContent = l.title;
    if (b) b.innerHTML = l.body;
    panelKicker.textContent = l.kicker;
  }
  function notFound() {
    openOv('state');
    if (location.hash.indexOf('#/') === 0) { /* keep the bad hash so the state is honest */ }
  }

  /* ---------- delegated navigation ---------- */
  doc.addEventListener('click', function (e) {
    var n = e.target.closest && e.target.closest('[data-view],[data-open],[data-go],[data-article],[data-legal],[data-piecego]');
    if (!n) return;
    e.preventDefault();
    var v = n.getAttribute('data-view'), o = n.getAttribute('data-open'),
        g = n.getAttribute('data-go'), a = n.getAttribute('data-article'), lg = n.getAttribute('data-legal');
    if (o === 'cfg') { if (stack.length) closeTop(); setTimeout(openCfg, 220); return; }
    if (stack.indexOf('menuOv') >= 0) closeOv('menuOv');
    if (v) {
      renderPanel(v, { legal: lg || (n.getAttribute('data-legal')), article: a !== null ? +a : null });
      history.replaceState(null, '', '#/' + v);
      return;
    }
    if (a !== null && a !== undefined) { renderPanel('article', { article: +a }); history.replaceState(null, '', '#/journal/' + a); return; }
    if (n && n.getAttribute && n.getAttribute('data-piecego') !== null) {
      var pgk = +n.getAttribute('data-piecego');
      if (stack.length) closeTop();
      setTimeout(function () { if (window.__collShow) window.__collShow(pgk); goTo(0.205); }, 240);
      return;
    }
    if (g) { if (stack.length) closeTop(); setTimeout(function () { goTo(parseFloat(g)); }, 220); }
  });

  /* ---------- hash routes ---------- */
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (!h || h === 'top') { if (stack.length) closeTop(); return; }
    var parts = h.split('/');
    var known = ['atelier', 'lookbook', 'journal', 'sizes', 'care', 'shipping', 'commission', 'visit', 'gift', 'legal', 'testimonials', 'article', 'configure'];
    if (known.indexOf(parts[0]) < 0) { notFound(); return; }
    if (parts[0] === 'configure') { openCfg(); return; }
    if (parts[0] === 'journal' && parts[1]) renderPanel('article', { article: +parts[1] });
    else renderPanel(parts[0], { legal: parts[1] });
  }
  window.addEventListener('hashchange', route);

  /* ---------- nav buttons ---------- */
  $('#menuBtn').addEventListener('click', function () { openOv('menuOv'); });
  $('#brandHome').addEventListener('click', function (e) {
    e.preventDefault(); if (stack.length) closeTop(); setTimeout(function () { goTo(0); }, 200);
  });

  /* ============================================================
     STAGE TWO : configurator
     ============================================================ */
  var cfg = window.__cfg = { on: false, turn: 0.5, metal: 0, cut: 'old', set: 'solo', size: 11, eng: '', piece: 0 };
  var cfgEl = $('#cfg');
  var CUTS = {
    old: { n: 'Cabochon', d: 0, wk: 0, geo: stone.geometry },
    step: { n: 'Step cut', d: 42000, wk: 1, geo: null },
    oval: { n: 'Oval', d: 28000, wk: 0, geo: null }
  };
  (function () {
    var v = [], N = 8, vp = [];
    function tri(a, b, c) { v.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
    function quad(a, b, c, d) { tri(a, b, c); tri(a, c, d); }
    function oct(r, y, i) { var a = i / N * Math.PI * 2 + Math.PI / 8; return [Math.cos(a) * r, y, Math.sin(a) * r]; }
    var Rr = 0.25, tR = 0.152, cH = 0.072, pH = 0.20;
    var t0 = [], g0 = [], g1 = [], p1 = [], i;
    for (i = 0; i < N; i++) {
      t0.push(oct(tR, cH, i)); g0.push(oct(Rr * 0.95, cH * 0.36, i));
      g1.push(oct(Rr, 0, i)); p1.push(oct(Rr * 0.66, -pH * 0.46, i));
    }
    for (i = 1; i < N - 1; i++) tri(t0[0], t0[i], t0[i + 1]);
    for (i = 0; i < N; i++) { var j = (i + 1) % N; quad(t0[i], g0[i], g0[j], t0[j]); }
    for (i = 0; i < N; i++) { var k = (i + 1) % N; quad(g0[i], g1[i], g1[k], g0[k]); }
    for (i = 0; i < N; i++) { var m = (i + 1) % N; quad(g1[i], p1[i], p1[m], g1[m]); }
    var C = [0, -pH, 0];
    for (i = 0; i < N; i++) { var q = (i + 1) % N; tri(p1[i], C, p1[q]); }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    CUTS.step.geo = g;
    var o = CUTS.old.geo.clone(); o.scale(1.28, 1, 0.84); CUTS.oval.geo = o;
  })();

  /* setting variants */
  var settingGrp = new T.Group();
  settingGrp.position.copy(STONE0);
  settingGrp.rotation.copy(stone.rotation);
  ring.add(settingGrp);
  var haloGrp = new T.Group(), bezelGrp = new T.Group();
  settingGrp.add(haloGrp); settingGrp.add(bezelGrp);
  (function () {
    var hs = new T.InstancedMesh(new T.IcosahedronGeometry(0.042, 0), stoneMat2, 14);
    var d = new T.Object3D();
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2;
      d.position.set(Math.cos(a) * 0.315, Math.sin(a) * 0.315, 0.012);
      d.rotation.set(0, 0, a);
      d.updateMatrix(); hs.setMatrixAt(i, d.matrix);
    }
    haloGrp.add(hs);
    var frame = new T.Mesh(new T.TorusGeometry(0.315, 0.026, 8, 40), seatMat);
    haloGrp.add(frame);
    haloGrp.visible = false;

    var collar = new T.Mesh(new T.TorusGeometry(0.282, 0.056, 12, 40), seatMat);
    bezelGrp.add(collar);
    var cup = new T.Mesh(new T.CylinderGeometry(0.20, 0.13, 0.16, 24, 1, true), seatMat);
    cup.position.z = -0.07; bezelGrp.add(cup);
    bezelGrp.visible = false;
  })();

  /* engraving plate */
  var engCv = doc.createElement('canvas'); engCv.width = 1024; engCv.height = 200;
  var engCx = engCv.getContext('2d');
  var engTex = new T.CanvasTexture(engCv);
  engTex.anisotropy = 4;
  var engMesh = new T.Mesh(new T.PlaneGeometry(1.46, 0.285), new T.MeshBasicMaterial({
    map: engTex, transparent: true, depthWrite: false, opacity: 0.92, side: T.DoubleSide
  }));
  engMesh.position.set(0, -0.19, 0.24);
  engMesh.scale.setScalar(0.88);
  ringWrap.add(engMesh);
  function drawEngraving(txt) {
    engCx.clearRect(0, 0, 1024, 200);
    if (!txt) { engTex.needsUpdate = true; engMesh.visible = false; return; }
    engMesh.visible = true;
    engCx.textAlign = 'center'; engCx.textBaseline = 'middle';
    engCx.fillStyle = 'rgba(231,207,160,.92)';
    engCx.font = 'italic 74px "Cormorant Garamond", Georgia, serif';
    engCx.fillText(txt, 512, 96, 940);
    engCx.strokeStyle = 'rgba(231,207,160,.28)'; engCx.lineWidth = 2;
    engCx.beginPath(); engCx.moveTo(352, 150); engCx.lineTo(672, 150); engCx.stroke();
    engTex.needsUpdate = true;
  }
  engMesh.visible = false;

  /* price */
  var PRICE = { base: 840000, engrave: 4500, perSize: 9000 };
  var METALD = [0, 18000, 12000, 96000];
  var SETD = { solo: 0, halo: 78000, bezel: 36000 };
  var SETN = { solo: 'Solitaire', halo: 'Halo', bezel: 'Bezel' };
  var shownPrice = PRICE.base;
  function priceNow() {
    return PRICE.base + METALD[cfg.metal] + CUTS[cfg.cut].d + SETD[cfg.set] + Math.max(0, cfg.size - 11) * PRICE.perSize + (cfg.eng ? PRICE.engrave : 0);
  }
  function setPrice(n) {
    var el = $('#cfgPrice'), from = shownPrice, t0 = performance.now();
    shownPrice = n;
    function step() {
      var k = Math.min(1, (performance.now() - t0) / 340), e = 1 - Math.pow(1 - k, 3);
      el.textContent = inr(from + (n - from) * e);
      if (k < 1) requestAnimationFrame(step);
    }
    step();
  }
  function applyCfg() {
    var m = metals[cfg.metal];
    setMetal(cfg.metal);
    stone.geometry = facetTint(CUTS[cfg.cut].geo);
    haloGrp.visible = cfg.set === 'halo';
    bezelGrp.visible = cfg.set === 'bezel';
    var f = 1 + (cfg.size - 11) * 0.0125;
    bandGrp.scale.setScalar(f);
    seat.position.y = R * f + 0.06;
    stone.position.y = R * f + 0.19;
    settingGrp.position.y = R * f + 0.19;
    engMesh.position.y = -0.19 * f;
    drawEngraving(cfg.eng);
    var total = priceNow();
    setPrice(total);
    var n1 = $('#metalName'), n2 = $('#cutName'), n3 = $('#setName');
    if (n1) n1.textContent = m.name;
    if (n2) n2.textContent = CUTS[cfg.cut].n;
    if (n3) n3.textContent = SETN[cfg.set];
    var kind = $('#cfgKind');
    if (kind) kind.textContent = m.name + ' \u00B7 ' + CUTS[cfg.cut].n.toLowerCase() + ' \u00B7 ' + SETN[cfg.set].toLowerCase() + ' \u00B7 size ' + cfg.size;
    var lead = $('#cfgLead');
    if (lead) lead.textContent = (6 + (cfg.set === 'halo' ? 2 : 0) + CUTS[cfg.cut].wk) + ' to ' + (8 + (cfg.set === 'halo' ? 2 : 0) + CUTS[cfg.cut].wk) + ' weeks at the bench';
    var brk = $('#cfgBrk');
    if (brk) {
      var rows = [['Bench work, 18k ' + (cfg.metal === 3 ? 'platinum' : 'gold'), PRICE.base]];
      if (METALD[cfg.metal]) rows.push(['Metal, ' + m.name.toLowerCase(), METALD[cfg.metal]]);
      if (CUTS[cfg.cut].d) rows.push(['Stone, ' + CUTS[cfg.cut].n.toLowerCase(), CUTS[cfg.cut].d]);
      if (SETD[cfg.set]) rows.push(['Setting, ' + SETN[cfg.set].toLowerCase(), SETD[cfg.set]]);
      if (cfg.size > 11) rows.push(['Band, size ' + cfg.size + ' (extra metal)', (cfg.size - 11) * PRICE.perSize]);
      if (cfg.eng) rows.push(['Engraving, inside the band', PRICE.engrave]);
      brk.innerHTML = rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + inr(r[1]) + '</b></div>'; }).join('') +
        '<div class="mute"><span>Insured delivery, sizing for life</span><b>Included</b></div>';
    }
    var mini = $('#cfgMini');
    if (mini) mini.textContent = 'Hand-set in 18k ' + m.name.toLowerCase() + '. ' + (cfg.eng ? 'Engraved \u201C' + cfg.eng + '\u201D. ' : '') + 'Free sizing for life. Insured delivery in India.';
    var save = $('#cfgSave');
    if (save) save.classList.toggle('on', !!wishHas(cfgKey()));
    $$('#cfgMetal button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.metal === cfg.metal)); });
    $$('#cfgCut button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cut === cfg.cut)); });
    $$('#cfgSet button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.set === cfg.set)); });
    var so = $('#cfgSizeOut'); if (so) so.textContent = cfg.size;
    var sr = $('#cfgSize'); if (sr) sr.value = cfg.size;
  }
  var CARDPRICE = [{ b: 840000, m: 0 }, { b: 480000, m: 0 }, { b: 540000, m: 0 }, { b: 360000, m: 0 }, { b: 620000, m: 0 }];
  $$('#grid .card').forEach(function (c, i) { var d = CARDPRICE[i], b = c.querySelector('b'); if (d && b) b.textContent = inr(d.b + METALD[d.m]); });
  function openCfg() {
    cfg.on = true;
    body.classList.add('cfgOpen');
    cfgEl.classList.add('open'); cfgEl.setAttribute('aria-hidden', 'false');
    openOv('cfg');
    applyCfg();
    setTimeout(function () { var b = $('#cfgMetal button'); if (b) b.focus({ preventScroll: true }); }, 460);
    history.replaceState(null, '', '#/configure');
  }
  function cfgClose() {
    cfg.on = false;
    body.classList.remove('cfgOpen');
    cfgEl.classList.remove('open'); cfgEl.setAttribute('aria-hidden', 'true');
    dirty = true;
  }
  $$('#cfgMetal button').forEach(function (b) { b.addEventListener('click', function () { cfg.metal = +b.dataset.metal; applyCfg(); chime(); }); });
  $$('#cfgCut button').forEach(function (b) { b.addEventListener('click', function () { cfg.cut = b.dataset.cut; applyCfg(); chime(); }); });
  $$('#cfgSet button').forEach(function (b) { b.addEventListener('click', function () { cfg.set = b.dataset.set; applyCfg(); chime(); }); });
  (function () {
    var s = $('#cfgSize'); if (s) s.addEventListener('input', function () { cfg.size = +s.value; applyCfg(); });
    var e = $('#cfgEng'); if (e) e.addEventListener('input', function () {
      cfg.eng = e.value.replace(/[<>]/g, '').slice(0, 18);
      var c = $('#cfgEngCt'); if (c) c.textContent = cfg.eng.length + '/18';
      applyCfg();
    });
  })();

  /* ============================================================
     STAGE TWO : bag, saved pieces, commerce
     ============================================================ */
  var bag = store.get('bag', []), wish = store.get('wish', []);
  function cfgKey() { return 'emerald|' + cfg.metal + '|' + cfg.cut + '|' + cfg.set + '|' + cfg.size + '|' + cfg.eng; }
  function cfgItem() {
    return {
      key: cfgKey(), name: 'The Emerald Cabochon', qty: 1, price: priceNow(),
      opts: metals[cfg.metal].name + ' \u00B7 ' + CUTS[cfg.cut].n.toLowerCase() + ' \u00B7 ' + SETN[cfg.set].toLowerCase() + ' \u00B7 size ' + cfg.size +
        (cfg.eng ? ' \u00B7 \u201C' + cfg.eng + '\u201D' : '')
    };
  }
  function bagTotal() { return bag.reduce(function (a, b) { return a + b.price * b.qty; }, 0); }
  function counts() {
    var bc = $('#bagCt'), wc = $('#wishCt');
    if (bc) { bc.textContent = bag.length; bc.classList.toggle('zero', !bag.length); }
    if (wc) { wc.textContent = wish.length; wc.classList.toggle('zero', !wish.length); }
    var wb = $('#wishBtn'); if (wb) wb.setAttribute('aria-label', 'Saved pieces, ' + wish.length);
  }
  function renderBag() {
    var el = $('#bagBody'); if (!el) return;
    if (!bag.length) {
      el.innerHTML = '<p class="empty">Nothing in the bag yet. Configure a piece, or start from the collection.</p>';
    } else {
      el.innerHTML = bag.map(function (it, i) {
        return '<div class="line"><div><h4>' + it.name + '</h4><p>' + it.opts + '</p></div><b>' + inr(it.price) + '</b>' +
          '<button class="rm" data-rm="' + i + '">Remove</button></div>';
      }).join('');
    }
    var t = $('#bagTot'); if (t) t.textContent = inr(bagTotal());
    counts(); store.set('bag', bag);
  }
  function renderWish() {
    var el = $('#wishBody'); if (!el) return;
    if (!wish.length) {
      el.innerHTML = '<p class="empty">Nothing saved. The heart on a piece keeps it here, on this device, for later.</p>';
    } else {
      el.innerHTML = wish.map(function (it, i) {
        return '<div class="line"><div><h4>' + it.name + '</h4><p>' + it.opts + '</p></div><b>' + inr(it.price) + '</b>' +
          '<button class="rm" data-rmw="' + i + '">Remove</button></div>';
      }).join('');
    }
    counts(); store.set('wish', wish);
  }
  function wishHas(k) { return wish.some(function (w) { return w.key === k; }); }
  function addBag(it) {
    var ex = null;
    for (var i = 0; i < bag.length; i++) if (bag[i].key === it.key) ex = bag[i];
    if (ex) ex.qty++;
    else bag.push(it);
    renderBag(); toast(it.name + ' added to the bag'); chime();
  }
  doc.addEventListener('click', function (e) {
    var r = e.target.closest && e.target.closest('[data-rm]');
    if (r) { bag.splice(+r.getAttribute('data-rm'), 1); renderBag(); return; }
    var rw = e.target.closest && e.target.closest('[data-rmw]');
    if (rw) { wish.splice(+rw.getAttribute('data-rmw'), 1); renderWish(); return; }
    var h = e.target.closest && e.target.closest('[data-heart]');
    if (h) { toggleWish(h); }
  });
  var PIECE_LIST = [
    { n: 'The Emerald Cabochon', p: 840000, o: 'Emerald cabochon, 18k gold' },
    { n: 'The Eternity Band', p: 480000, o: 'Old-cut pav\u00e9, 18k gold' },
    { n: 'The Ruby Solitaire', p: 540000, o: 'Ruby on four claws, 18k gold' },
    { n: 'The Jaipur Signet', p: 360000, o: 'Flat oval face, 18k gold' },
    { n: 'The Sapphire Pendant', p: 620000, o: 'Sapphire in a low bezel, 18k gold' }
  ];
  function pieceByKey(k) { return PIECE_LIST[k] || PIECE_LIST[0]; }
  function toggleWish(btn) {
    var k = +btn.getAttribute('data-heart'), P = pieceByKey(k);
    var item = { key: 'p' + k, name: P.n, opts: P.o, price: P.p };
    var idx = -1;
    for (var i = 0; i < wish.length; i++) if (wish[i].key === item.key) idx = i;
    if (idx >= 0) { wish.splice(idx, 1); btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false'); toast('Removed from saved'); }
    else { wish.push(item); btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); toast(P.n + ' saved'); chime(); }
    renderWish();
  }
  $('#bagBtn').addEventListener('click', function () { renderBag(); openOv('bagDrawer'); });
  $('#wishBtn').addEventListener('click', function () { renderWish(); openOv('wishDrawer'); });
  $('#cfgAdd').addEventListener('click', function () { addBag(cfgItem()); });
  $('#cfgSave').addEventListener('click', function () {
    var it = cfgItem();
    if (wishHas(it.key)) { wish = wish.filter(function (w) { return w.key !== it.key; }); toast('Removed from saved'); }
    else { wish.push(it); toast('Configuration saved'); chime(); }
    renderWish(); applyCfg();
  });
  $('#wishToBag').addEventListener('click', function () {
    if (!wish.length) { toast('Nothing saved yet'); return; }
    wish.forEach(function (w) { addBag({ key: w.key, name: w.name, qty: 1, price: w.price, opts: w.opts }); });
    wish = []; renderWish(); closeOv('wishDrawer'); renderBag(); openOv('bagDrawer');
  });
  $('#bagCheckout').addEventListener('click', function () {
    if (!bag.length) { toast('The bag is empty'); return; }
    var summary = bag.map(function (b) { return b.name + ' (' + b.opts + ')'; }).join('; ');
    closeOv('bagDrawer');
    setTimeout(function () {
      renderPanel('commission');
      setTimeout(function () {
        var n = doc.getElementById('cmNote'), k = doc.getElementById('cmKind');
        if (n) { n.value = 'From the bag: ' + summary.slice(0, 120); }
        if (k) k.value = 'A ring';
      }, 260);
    }, 120);
  });

  /* ============================================================
     STAGE TWO : search
     ============================================================ */
  var INDEX = [
    { t: 'The Emerald Cabochon', k: 'Rings \u00B7 18k gold \u00B7 \u20B98,40,000', s: 'Piece', go: 0.30, keys: 'emerald cabochon ring green stone gold' },
    { t: 'The Eternity Band', k: 'Rings \u00B7 pave \u00B7 \u20B94,80,000', s: 'Piece', go: 0.30, keys: 'eternity band pave ring old cut full circle' },
    { t: 'The Ruby Solitaire', k: 'Rings \u00B7 18k gold \u00B7 \u20B95,40,000', s: 'Piece', go: 0.30, keys: 'ruby solitaire ring red stone claws' },
    { t: 'The Jaipur Signet', k: 'Rings \u00B7 18k gold \u00B7 \u20B93,60,000', s: 'Piece', go: 0.30, keys: 'signet ring oval face unengraved gold' },
    { t: 'The Sapphire Pendant', k: 'Necklaces \u00B7 18k gold \u00B7 \u20B96,20,000', s: 'Piece', go: 0.30, keys: 'sapphire pendant necklace bezel blue stone' },
    { t: 'Configure a piece', k: 'Metal, stone, setting, size, engraving', s: 'The bench', open: 'cfg', keys: 'configure configurator customise build your own price' },
    { t: 'The Atelier', k: 'Four goldsmiths, one bench, since 1974', s: 'House', view: 'atelier', keys: 'atelier workshop bench jaipur haveli maker craft' },
    { t: 'Lookbook', k: 'Five pieces in the north light', s: 'House', view: 'lookbook', keys: 'lookbook photographs pieces collection images' },
    { t: 'Journal', k: 'Notes from the bench', s: 'Reading', view: 'journal', keys: 'journal articles old cuts north window hallmark writing' },
    { t: 'On old cuts', k: 'November 2026 \u00B7 4 minutes', s: 'Journal', article: 0, keys: 'old cut diamond candlelight brilliant antique' },
    { t: 'The north window', k: 'October 2026 \u00B7 4 minutes', s: 'Journal', article: 1, keys: 'north window light grading jaipur stones' },
    { t: 'What a hallmark does not say', k: 'September 2026 \u00B7 4 minutes', s: 'Journal', article: 2, keys: 'hallmark assay ledger servicing' },
    { t: 'Size guide', k: 'Indian 6 to 16, measured properly', s: 'Help', view: 'sizes', keys: 'size sizing ring measure diameter chart finger' },
    { t: 'Materials & care', k: 'Gold, stones, and the four things that damage them', s: 'Help', view: 'care', keys: 'care cleaning materials gold platinum diamond storage' },
    { t: 'Shipping & returns', k: 'Making time, delivery, fourteen days', s: 'Help', view: 'shipping', keys: 'shipping delivery returns refund insured' },
    { t: 'Visit & appointments', k: 'Jaipur, Delhi, Mumbai', s: 'House', view: 'visit', keys: 'visit appointment book city delhi mumbai address hours' },
    { t: 'Commission', k: 'One drawing, one bench, one piece', s: 'House', view: 'commission', keys: 'commission bespoke custom order drawing deposit' },
    { t: 'Gift finder', k: 'Three questions, one piece', s: 'Help', view: 'gift', keys: 'gift present finder someone else occasion' },
    { t: 'In their words', k: 'What people say once the box is open', s: 'House', view: 'testimonials', keys: 'testimonials reviews quotes clients' },
    { t: 'Privacy', k: 'What this site keeps', s: 'Legal', view: 'legal', legal: 'privacy', keys: 'privacy data cookies storage' },
    { t: 'Terms', k: 'A concept study, plainly stated', s: 'Legal', view: 'legal', legal: 'terms', keys: 'terms conditions legal price quote' },
    { t: 'Accessibility', k: 'What was built in, and what is not there yet', s: 'Legal', view: 'legal', legal: 'a11y', keys: 'accessibility keyboard contrast motion screen reader' }
  ];
  var searchOv = $('#searchOv'), searchIn = $('#searchIn'), searchRes = $('#searchRes');
  var searchIdx = -1, searchHits = [];
  function openSearch() { openOv('searchOv'); setTimeout(function () { searchIn.value = ''; runSearch(''); searchIn.focus(); }, 300); }
  $('#searchBtn').addEventListener('click', openSearch);
  function runSearch(q) {
    q = (q || '').toLowerCase().trim();
    searchHits = !q ? INDEX.slice(0, 6) : INDEX.filter(function (r) {
      return (r.t + ' ' + r.k + ' ' + r.keys).toLowerCase().indexOf(q) >= 0;
    });
    searchIdx = searchHits.length ? 0 : -1;
    if (!searchHits.length) {
      searchRes.innerHTML = '<p class="none">Nothing under &ldquo;' + q.replace(/[<>&]/g, '') + '&rdquo;. The house is small; try a piece, a stone or a page.</p>';
      return;
    }
    searchRes.innerHTML = searchHits.map(function (r, i) {
      return '<button role="option" aria-selected="' + (i === 0) + '" data-i="' + i + '" class="' + (i === 0 ? 'sel' : '') + '">' +
        '<span><b>' + r.t + '</b><em>' + r.k + '</em></span><span>' + r.s + '</span></button>';
    }).join('');
  }
  function goHit(i) {
    var r = searchHits[i]; if (!r) return;
    closeOv('searchOv');
    setTimeout(function () {
      if (r.open === 'cfg') openCfg();
      else if (r.view) { renderPanel(r.view, { legal: r.legal }); history.replaceState(null, '', '#/' + r.view); }
      else if (r.article !== undefined) { renderPanel('article', { article: r.article }); history.replaceState(null, '', '#/journal/' + r.article); }
      else if (r.go !== undefined) goTo(r.go);
    }, 140);
  }
  searchIn.addEventListener('input', function () { runSearch(searchIn.value); });
  searchIn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!searchHits.length) return;
      searchIdx = (searchIdx + (e.key === 'ArrowDown' ? 1 : -1) + searchHits.length) % searchHits.length;
      $$('#searchRes button').forEach(function (b, i) { b.classList.toggle('sel', i === searchIdx); b.setAttribute('aria-selected', String(i === searchIdx)); });
    } else if (e.key === 'Enter') { e.preventDefault(); goHit(searchIdx); }
  });
  searchRes.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-i]'); if (b) goHit(+b.getAttribute('data-i'));
  });

  /* ============================================================
     STAGE TWO : forms (commission, appointment, gift)
     ============================================================ */
  function fieldCheck(wrapId, test, msg, value) {
    var w = doc.getElementById(wrapId); if (!w) return true;
    var inp = w.querySelector('input, select'), err = w.querySelector('.err');
    if (!test(value === undefined ? (inp ? inp.value.trim() : '') : value)) {
      w.classList.add('bad'); if (err) err.textContent = msg; return false;
    }
    w.classList.remove('bad'); if (err) err.textContent = ''; return true;
  }
  var mailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
  function bindComm() {
    var f = doc.getElementById('commForm'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      ok = fieldCheck('cName', function (v) { return v.length > 1; }, 'A name, please') && ok;
      ok = fieldCheck('cMail', mailOk, 'A working email, please') && ok;
      ok = fieldCheck('cKind', function (v) { return !!v; }, 'Choose one') && ok;
      ok = fieldCheck('cBudget', function (v) { return !!v; }, 'Choose one') && ok;
      if (!ok) { var b = f.querySelector('.bad input, .bad select'); if (b) b.focus(); return; }
      var okEl = doc.getElementById('commOk');
      if (okEl) { okEl.classList.add('show'); }
      toast('Enquiry noted, nothing was sent'); chime();
    });
  }
  function bindGift() {
    var f = doc.getElementById('giftForm'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      ok = fieldCheck('gFor', function (v) { return !!v; }, 'Choose one') && ok;
      ok = fieldCheck('gOcc', function (v) { return !!v; }, 'Choose one') && ok;
      ok = fieldCheck('gBud', function (v) { return !!v; }, 'Choose one') && ok;
      if (!ok) return;
      var occ = doc.getElementById('gfOcc').value, bud = doc.getElementById('gfBud').value, who = doc.getElementById('gfFor').value;
      var pick;
      if (bud === '2') pick = { k: 3, n: 'The Jaipur Signet', p: 360000, w: 'A flat oval face on a plain shank, left unengraved. A first piece should be something its owner can add to later, and this one is meant to be cut one day by the person wearing it.' };
      else if (bud === '8') pick = { k: 0, n: 'The Emerald Cabochon', p: 840000, w: 'The house in one object: a single emerald cut en cabochon and set in a plain band, so the colour is the whole of the ornament. It is the piece to choose when you do not know the answer, because it is not a guess.' };
      else if (occ === 'wedding' || occ === 'first') pick = { k: 1, n: 'The Eternity Band', p: 480000, w: 'Old-cut stones set shoulder to shoulder the whole way round, so there is no front to it and nothing to turn to the light. It is the piece that gets worn after the wedding, and then every day.' };
      else if (occ === 'anniversary') pick = { k: 2, n: 'The Ruby Solitaire', p: 540000, w: 'One ruby held high on four claws, with the band kept thin beneath it. It is the only red thing in the house, which is why it reads from across a table.' };
      else pick = { k: 4, n: 'The Sapphire Pendant', p: 620000, w: 'A blue sapphire set low in a gold bezel, with the bail kept small so the stone sits against the skin rather than standing off it.' };
      var out = doc.getElementById('giftOut');
      if (out) {
        var act2 = pick.k === 0
          ? '<button class="btn" data-open="cfg">Configure it</button>'
          : '<button class="btn" data-piecego="' + pick.k + '">See this piece</button>';
        out.innerHTML = '<div style="border-top:1px solid var(--line-g);padding-top:22px"><p class="eyebrow">The house suggests</p>' +
          '<h3 style="font-family:var(--serif);font-weight:400;font-size:clamp(22px,3vw,34px);margin:0;color:var(--ivory)">' + pick.n + '</h3>' +
          '<p style="font-family:var(--text);font-size:16.5px;line-height:1.7;color:rgba(242,236,225,.72);margin:14px 0 0">' + pick.w + '</p>' +
          '<p style="font-family:var(--text);font-size:15px;color:var(--gold-l);margin-top:14px">From ' + inr(pick.p) + '</p>' +
          '<div class="ctaRow">' + act2 + '<button class="btn ghost" data-view="visit">See it in the hand</button></div></div>';
        out.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
      }
      chime();
    });
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function initAppt() {
    var dSel = doc.getElementById('apDate'), tSel = doc.getElementById('apTime'), f = doc.getElementById('appt2');
    if (!dSel || !tSel || !f) return;
    var out = [], now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    while (out.length < 12) {
      if (d.getDay() !== 0) out.push({ v: d.toISOString().slice(0, 10), l: DAY[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] });
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
    dSel.innerHTML = out.map(function (o) { return '<option value="' + o.v + '">' + o.l + '</option>'; }).join('');
    var slots = '';
    for (var h = 11; h <= 17; h++) slots += '<option value="' + h + '">' + (h > 12 ? h - 12 : h) + ':00 ' + (h < 12 ? 'am' : 'pm') + '</option>';
    tSel.innerHTML = slots;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      ok = fieldCheck('aName', function (v) { return v.length > 1; }, 'A name, please') && ok;
      ok = fieldCheck('aMail', mailOk, 'A working email, please') && ok;
      if (!ok) return;
      var city = doc.getElementById('apCity').value,
          day = dSel.options[dSel.selectedIndex].text,
          hour = tSel.options[tSel.selectedIndex].text,
          party = doc.getElementById('apParty').value,
          name = doc.getElementById('apName').value.trim();
      var ref = 'SUV-' + (Date.now().toString(36).slice(-5)).toUpperCase();
      var okEl = doc.getElementById('apptOk');
      if (okEl) {
        okEl.innerHTML = 'Held for ' + name.split(' ')[0] + ': <b style="color:var(--ivory);font-weight:400">' + day + ', ' + hour + '</b> in ' + city +
          ', for ' + party + '. Reference <b style="color:var(--ivory);font-weight:400">' + ref + '</b>. The bench will confirm by email. ' +
          '<em>This is a concept study, so nothing was sent and no hour is really held.</em>';
        okEl.classList.add('show');
      }
      store.set('appt', { city: city, day: day, hour: hour, ref: ref });
      toast('Hour held \u00B7 ' + ref); chime();
    });
  }

  /* ============================================================
     STAGE TWO : reading mode, ambient, cursor, hearts
     ============================================================ */
  var paper = store.get('paper', false), calm = store.get('calm', false);
  window.__calm = calm;
  function setPaper(on) {
    paper = on;
    body.classList.toggle('paper', on);
    var st = $('#themeState'); if (st) st.textContent = on ? 'Paper' : 'Nocturne';
    var b = $('#themeBtn'); if (b) b.setAttribute('aria-pressed', String(on));
    store.set('paper', on); dirty = true;
    toast(on ? 'Reading mode: the film is off' : 'Reading mode: the film is back');
  }
  function setCalm(on) {
    calm = on; window.__calm = on;
    var s = $('#ambState'); if (s) s.textContent = on ? 'On' : 'Still';
    var b = $('#ambBtn'); if (b) b.setAttribute('aria-pressed', String(on));
    store.set('calm', on); dirty = true;
    toast(on ? 'Ambient motion on' : 'Ambient motion still');
  }
  $('#themeBtn').addEventListener('click', function () { setPaper(!paper); });
  $('#ambBtn').addEventListener('click', function () { setCalm(!calm); });
  if (paper) body.classList.add('paper');

  var cur = $('#cursor'), curOn = false;
  if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
    body.classList.add('hasCursor');
    window.addEventListener('pointermove', function (e) {
      if (!curOn) { curOn = true; cur.classList.add('on'); }
      cur.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
      var t = e.target;
      var hot = t && t.closest && t.closest('a,button,.plate,input[type=range],.opts button');
      cur.classList.toggle('hot', !!hot);
    }, { passive: true });
    window.addEventListener('pointerdown', function () { cur.classList.add('hot'); });
    window.addEventListener('pointerup', function () { cur.classList.remove('hot'); });
    doc.addEventListener('mouseleave', function () { cur.classList.remove('on'); curOn = false; });
  }

  /* hearts on the catalogue and the collection */
  (function () {
    var cards = $$('#grid .card'), lineup = $$('#lineup .piece');
    cards.forEach(function (c) {
      var k = +c.dataset.piece;
      var b = doc.createElement('button');
      b.className = 'heart'; b.setAttribute('data-heart', k);
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Save this piece');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.4 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
      b.style.cssText = 'position:absolute;top:10px;right:10px;background:none;border:0;color:rgba(242,236,225,.55);cursor:pointer;padding:6px;z-index:3';
      c.style.position = 'relative';
      c.appendChild(b);
    });
    lineup.forEach(function (p) {
      var k = +p.dataset.piece;
      var b = doc.createElement('button');
      b.className = 'heart'; b.setAttribute('data-heart', k);
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Save this piece');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.4 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
      b.style.cssText = 'background:none;border:0;color:rgba(242,236,225,.45);cursor:pointer;padding:4px;margin-left:8px;vertical-align:middle';
      p.appendChild(b);
    });
  })();

  /* ---------- pause + init ---------- */

  /* ---------- collection: one piece at a time ---------- */
  (function () {
    var box = $('#coll'); if (!box) return;
    var stage = $('#collStage'), side = box.querySelector('.coll-side');
    var imgs = $$('.coll-img', box), rail = $$('#collRail button'), prev = $('#collPrev'), next = $('#collNext');
    var name = $('#collName'), meta = $('#collMeta'), price = $('#collPrice'), desc = $('#collDesc'), idx = $('#collIdx');
    var DATA = [
      { n: 'The Emerald Cabochon', m: 'Rings \u00b7 18k gold', p: '\u20b98,40,000',
        d: 'A single emerald, cut en cabochon and set in a plain band, so the colour is the whole of the ornament.' },
      { n: 'The Eternity Band', m: 'Rings \u00b7 18k gold, pav\u00e9', p: '\u20b94,80,000',
        d: 'Old-cut stones set shoulder to shoulder the whole way round. There is no front to it, and no back.' },
      { n: 'The Ruby Solitaire', m: 'Rings \u00b7 18k gold', p: '\u20b95,40,000',
        d: 'One ruby, held high on four claws, with the band kept thin beneath it.' },
      { n: 'The Jaipur Signet', m: 'Rings \u00b7 18k gold', p: '\u20b93,60,000',
        d: 'A flat oval face on a plain shank, polished and left unengraved. It is meant to be cut, one day, by its owner.' },
      { n: 'The Sapphire Pendant', m: 'Necklaces \u00b7 18k gold', p: '\u20b96,20,000',
        d: 'A blue sapphire set low in a gold bezel, with the bail kept small so the stone sits against the skin.' }
    ];
    var i = 0;
    function show(k) {
      k = (k + DATA.length) % DATA.length;
      if (k === i && imgs[k].classList.contains('on')) return;
      i = k;
      for (var j = 0; j < imgs.length; j++) {
        imgs[j].classList.toggle('on', j === i);
        imgs[j].classList.toggle('out', j !== i);
      }
      for (var r = 0; r < rail.length; r++) rail[r].classList.toggle('on', r === i);
      var d = DATA[i];
      side.classList.remove('swap');
      void side.offsetWidth;
      name.textContent = d.n; meta.textContent = d.m; price.textContent = d.p; desc.textContent = d.d;
      idx.textContent = ('0' + (i + 1)).slice(-2);
      side.classList.add('swap');
    }
    window.__collShow = function (k) { show(k); };
    prev.addEventListener('click', function () { show(i - 1); });
    next.addEventListener('click', function () { show(i + 1); });
    for (var rb = 0; rb < rail.length; rb++) (function (b) {
      b.addEventListener('click', function () { show(parseInt(b.getAttribute('data-i'), 10)); });
    })(rail[rb]);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var r = box.getBoundingClientRect();
      if (r.bottom < 140 || r.top > window.innerHeight - 140) return;
      show(i + (e.key === 'ArrowRight' ? 1 : -1));
    });
    var x0 = null, y0 = null;
    stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
    stage.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1));
    });
    stage.addEventListener('pointercancel', function () { x0 = null; });
    stage.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) < 18) return;
      e.preventDefault(); show(i + (e.deltaX > 0 ? 1 : -1));
    }, { passive: false });
    $('#collCta').addEventListener('click', function () {
      var map = [0, 0, 0, 0, 0], met = [0, 0, 0, 0, 0];
      if (typeof selectPiece === 'function') selectPiece(map[i]);
      if (typeof setMetal === 'function') setMetal(met[i]);
      goTo(0.262);
    });
    var key = ['emerald1', 'pave1', 'ruby1', 'signet1', 'pendant1'];
    for (var q = 0; q < imgs.length; q++) {
      var src = IMG[key[q]];
      if (src) imgs[q].src = src; else imgs[q].remove();
    }
  })();
  window.__s2 = { panel: renderPanel, cfg: openCfg, bag: function () { renderBag(); openOv('bagDrawer'); },
    wish: function () { renderWish(); openOv('wishDrawer'); }, search: openSearch, paper: setPaper, calm: setCalm,
    add: function () { addBag(cfgItem()); }, piece: function (i) { selectPiece(i); }, metal: function (i) { setMetal(i); }, act: function (p) { goTo(p); } };
  window.__s2paused = function () {
    return stack.length > 0 && !(cfg.on);
  };
  ['emerald1','pave1','ruby1','signet1','pendant1'].forEach(function (k) { if (IMG[k]) { var pi2 = new Image(); pi2.decoding = 'async'; pi2.src = IMG[k]; } });
  $$('.still[data-still]').forEach(function (el) {
    var k = el.getAttribute('data-still');
    if (IMG[k]) el.src = IMG[k]; else el.parentNode && el.parentNode.removeChild(el);
  });
  if (reduce) body.classList.add('reduce');
  renderBag(); renderWish();
  if (paper) { var st0 = $('#themeState'); if (st0) st0.textContent = 'Paper'; }
  if (!calm) { var s0 = $('#ambState'); if (s0) s0.textContent = 'On'; }
  setTimeout(function () { if (location.hash && location.hash !== '#top') route(); }, 260);

  measure(); readScroll(); progress = targetProgress;
  setTimeout(function(){ measure(); readScroll(); }, 60);
  setMetal(0);
  selectPiece(0);
  bindDrag();
  resize();
  requestAnimationFrame(loop);
  window.__v3 = { ok: true, dpr: DPR, small: small, reduce: reduce, hasWord: !!wordHero, pieces: pieces.length };
  window.__dbg = function () {
    var v = new T.Vector3();
    function pr(x, y, z) { v.set(x, y, z).project(cam); return [Math.round((v.x * 0.5 + 0.5) * window.innerWidth), Math.round((-v.y * 0.5 + 0.5) * window.innerHeight)]; }
    function ext(obj) {
      var b = new T.Box3().setFromObject(obj);
      if (!isFinite(b.min.x)) return null;
      var xs = [], ys = [], i, x, y, z;
      for (i = 0; i < 8; i++) {
        x = (i & 1) ? b.max.x : b.min.x; y = (i & 2) ? b.max.y : b.min.y; z = (i & 4) ? b.max.z : b.min.z;
        v.set(x, y, z).project(cam);
        xs.push((v.x * 0.5 + 0.5) * window.innerWidth); ys.push((-v.y * 0.5 + 0.5) * window.innerHeight);
      }
      return [Math.round(Math.min.apply(null, xs)), Math.round(Math.min.apply(null, ys)), Math.round(Math.max.apply(null, xs)), Math.round(Math.max.apply(null, ys))];
    }
    return { pos: [+cam.position.x.toFixed(3), +cam.position.y.toFixed(3), +cam.position.z.toFixed(3)], fov: cam.fov,
      aspect: +cam.aspect.toFixed(3), w: window.innerWidth, h: window.innerHeight,
      o: pr(0, 0, 0), x1: pr(1, 0, 0), y1: pr(0, 1, 0),
      band: bandGrp ? ext(bandGrp) : null,
      word: (wordClose && wordClose.grp.visible) ? ext(wordClose.grp) : null,
      rp: [+ringWrap.position.x.toFixed(3), +ringWrap.position.y.toFixed(3), +ringWrap.scale.x.toFixed(3)] };
  };
  window.__boxes = function () {
    var mn, mx, i, v = new T.Vector3(), out = [];
    function rectOf(obj) {
      var box = new T.Box3().setFromObject(obj);
      if (!isFinite(box.min.x)) return null;
      var sph = box.getBoundingSphere(new T.Sphere());
      var d = cam.position.distanceTo(sph.center);
      if (d < 0.05) return null;
      v.copy(sph.center).project(cam);
      var cx = (v.x * 0.5 + 0.5) * window.innerWidth, cy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      var pr = sph.radius / (d * Math.tan(cam.fov * Math.PI / 360)) * (window.innerHeight / 2);
      return [Math.round(cx - pr), Math.round(cy - pr), Math.round(cx + pr), Math.round(cy + pr)];
    }
    for (var k = 0; k < pieces.length; k++) {
      if (pieces[k].wrap.visible && pieces[k].wrap.scale.x > 0.05) out.push({ piece: k, box: rectOf(pieces[k].wrap) });
    }
    if (ringWrap && ringWrap.visible) out.push({ piece: 'ring', box: rectOf(ringWrap) });
    if (wordClose && wordClose.grp.visible) out.push({ piece: 'wordClose', box: rectOf(wordClose.grp) });
    if (wordHero && wordHero.grp.visible) out.push({ piece: 'wordHero', box: rectOf(wordHero.grp) });
    var best = 0, act = null;
    [].slice.call(doc.querySelectorAll('#overlay > section.panel')).forEach(function (a) {
      var o = parseFloat(a.style.opacity || '0');
      if (o > best) { best = o; act = a; }
    });
    var inner = act ? act.querySelector('.inner') : null;
    var r = inner ? inner.getBoundingClientRect() : null;
    return { act: act ? (act.id || act.dataset.start) : null, copy: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, objs: out };
  };

  window.__settle = function () { progress = targetProgress; dirty = true; };

  window.__solo = function (on) {
    dust.visible = !on;
    stoneField.visible = false;
    if (glow) glow.visible = !on;
  };

  window.__draws = function () { return renderer.info.render.frame; };
  window.__perf = function (n) {
    n = n || 90;
    return new Promise(function (res) {
      var i = 0, last = performance.now(), acc = 0, worst = 0;
      function f() {
        var now = performance.now(), d = now - last; last = now;
        if (i > 0) { acc += d; if (d > worst) worst = d; }
        i++;
        if (i <= n) requestAnimationFrame(f);
        else res({ frames: n, avgMs: +(acc / n).toFixed(2), fps: +(1000 / (acc / n)).toFixed(1), worstMs: +worst.toFixed(1) });
      }
      requestAnimationFrame(f);
    });
  };
  setTimeout(function(){ body.classList.add('ready'); }, 120);
  window.addEventListener('error', function(e){ window.__err = String(e.message); });
})();
