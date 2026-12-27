// Cópia do kit CAST dos vídeos (estilo-pixel-3d/lib/cast.js). Ajuste os personagens lá e copie de novo para cá.
// lib/cast.js: the CAST kit. People for the Pixel 3D style, made of the same flat-toned parts as the machines:
// a small skeleton whose hands and feet reach for targets, hair that hangs and lags behind the head, faces that open
// their mouth, the three members of wallita ready to use, four fans in wallita T-shirts (CAST.FANS), their props, and
// motions that are pure functions of time.
// Needs the globals THREE, K (stage.js) and PX (pixel.js): load it after pixel.js. Global: CAST.
//
//   const augusto = CAST.actor(CAST.WALLITA.augusto);         // or .davi, .raphael, a fan (CAST.FANS.chinelo, .pulseira, .moicano, .coques) or your own description
//   px.add(augusto.group);                                    // about 4 units tall, feet on y = 0, facing +Z
//   update(t) { augusto.pose(t, (s) => CAST.clip.idle(s), (s) => [x, y, z, yawDegrees]); ...; px.render(); }
//
// The two functions get a TIME and answer what the body does then (a pose) and where it stands then. The kit asks
// them for `t` and for a few moments before `t`: the hair is drawn where the head WAS a moment ago, so it whips and
// settles by itself, and the picture is still a pure function of t (seek anywhere, get the same frame).
(function (root) {
  const THREE = root.THREE, K = root.K, PX = root.PX;
  const CAST = {}, DEG = Math.PI / 180;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mesh = (g, m) => new THREE.Mesh(g, m);
  const DOWN = V(0, -1, 0), UP = V(0, 1, 0), FRONT = V(0, 0, 1);

  // ------------------------------------------------------------------ ramps (dark -> light, picked by hand, the hue moves on the way)
  CAST.RAMP = {
    skin: ['#7d4034', '#b56a4e', '#dd9871', '#f3bf96', '#ffdfbd'],
    suit: ['#0c0d11', '#15161c', '#20222b', '#2e313c', '#434757'],     // the "black" jumpsuit is a cool charcoal: black would vanish on a dark backdrop
    shoe: ['#0c0d10', '#181a20', '#282b34'], sole: ['#8e918b', '#cfd2c8', '#f4f1e4'], sock: ['#050506', '#0c0d10', '#15171c'],
    brown: ['#25130c', '#3f2213', '#5e351c', '#7f4b27', '#a36a3a'],    // Augusto
    gold: ['#4d2d12', '#7a4d1f', '#a8752f', '#cf9d47', '#ecc56f'],     // Davi
    curl: ['#130a07', '#24130c', '#3a2014', '#52301d', '#6d4429'],     // Raphael
    beard: ['#1e0f0a', '#341b10', '#4f2c18', '#6a3d21'],
    steel: ['#2a322d', '#4a564e', '#748278', '#a3b0a5', '#d2dcd2', '#f6faf3'],
    black: ['#08090b', '#111318', '#1c1f26', '#2c303a', '#dfe6ee'],    // gloss black: the last tone is only for the highlight (use gain 0.78)
    wood: ['#3a1f12', '#5c3320', '#7d4a2e'], stick: ['#9a7446', '#d1a569', '#f1d39b'],
    brass: ['#5e4510', '#a07a1a', '#d9ae2c', '#ffd13a', '#fff0a8'],
    green: ['#17300a', '#2f5c0b', '#4c8f0d', '#6bb90e', '#a6df4b', '#e6ffc0'],
    // the audience: more skins, T-shirts, cloth and hair
    skinPale: ['#8a5247', '#c08570', '#e6b39b', '#f8d6c0', '#fff0e2'], skinBrown: ['#562a1f', '#84472e', '#aa6540', '#c98656', '#e2a676'], skinDark: ['#2c1510', '#472318', '#653523', '#834930', '#9f5f3f'],
    shirtWhite: ['#8f9389', '#bcc0b4', '#dcdcd0', '#f4f1e4'], shirtGrey: ['#18191b', '#232427', '#303235', '#404245', '#55585b'],     // "black, a little towards grey": washed black
    shirtBlack: ['#0a0b0e', '#121318', '#1b1d24', '#282b34', '#3a3e4b'], shirtGreen: ['#1f4007', '#2f5e0a', '#44820c', '#5ba40d', '#74c116'],
    khaki: ['#4b3d28', '#6b593a', '#8d7850', '#ad9769', '#c7b384'], greyCloth: ['#3b3e41', '#53575a', '#6f7477', '#8f9496', '#afb4b4'],
    hairBlack: ['#0a090c', '#15131a', '#221e29', '#342e3e'], platinum: ['#8f8350', '#bfb173', '#e0d395', '#f4eab4', '#fffbd9'], hairGreen: ['#17300a', '#2f5c0b', '#4c8f0d', '#6bb90e', '#a6df4b'],
    ink: '#3b5662', white: '#f4f1e4', pupil: '#15100e', mouth: '#3a0f12', tongue: '#c9505a', braces: '#8a96a0', zip: '#7d8493',
  };
  // sizes of the body, in units. Change a copy (def.body) for another build: long legs, small head...
  CAST.BODY = { hipY: 1.22, legX: 0.24, legY: -0.1, thigh: 0.47, shin: 0.47, ankle: 0.2, chestY: 0.12, neck: 1.06, headY: 0.66, headR: 0.72, shX: 0.58, shY: 0.86, arm: 0.46, fore: 0.44,
    shoe: [0.26, 0.19, 0.44, 0.15] };   // the shoe: half width, half height, half length, how far in front of the ankle its middle is. Big, like the head

  // ------------------------------------------------------------------ geometry helpers
  // several geometries glued into one
  const merge = (list) => { let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni); let v0 = 0, i0 = 0;
    for (const g of list) { pos.set(g.attributes.position.array, v0 * 3); nor.set(g.attributes.normal.array, v0 * 3); const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx[i0 + i] = ix[i] + v0; v0 += g.attributes.position.count; i0 += ix.length; }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out; };
  const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
  const limb = (r0, r1, len, seg = 12) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg); g.translate(0, -len / 2, 0); return g; };   // hangs down from its joint
  const BLOB = new THREE.SphereGeometry(0.5, 12, 8);
  // a patch of a ball of radius r between two curves: az0..az1 (degrees towards its left), bottom(az) and top(az) (degrees up)
  const shell = (r, az0, az1, bot, top, n = 20, m = 6) => { const pos = [], nor = [], idx = [];
    for (let i = 0; i <= n; i++) { const az = az0 + (az1 - az0) * i / n, b = bot(az), t = top(az); for (let j = 0; j <= m; j++) { const e = (b + (t - b) * j / m) * DEG, a = az * DEG, x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e); pos.push(x * r, y * r, z * r); nor.push(x, y, z); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };
  CAST.merge = merge; CAST.ball = ball;

  // CAST.loft(rows, n): a skin of `rows` closed outlines with `n` points each, re-posed every frame (hair, cables).
  //   const L = CAST.loft(8, 10); ... L.put(row, i, x, y, z) for every point ... L.done();   mesh = new THREE.Mesh(L.geometry, material)
  CAST.loft = (rows, n, o = {}) => {
    const caps = o.caps !== false, nv = rows * n + (caps ? 2 : 0), pos = new Float32Array(nv * 3), idx = [];
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
    if (caps) { const c0 = rows * n, c1 = c0 + 1, e = (rows - 1) * n; for (let i = 0; i < n; i++) { idx.push(c0, i, (i + 1) % n); idx.push(c1, e + (i + 1) % n, e + i); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(idx);
    return { geometry: g, rows, n, pos,
      put(r, i, x, y, z) { const k = (r * n + i) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; },
      done() { if (caps) for (const [c, r] of [[rows * n, 0], [rows * n + 1, rows - 1]]) { let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { const k = (r * n + i) * 3; x += pos[k]; y += pos[k + 1]; z += pos[k + 2]; } pos[c * 3] = x / n; pos[c * 3 + 1] = y / n; pos[c * 3 + 2] = z / n; }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } };
  };

  // CAST.rope(material, { rows, radial, radius }): a round cable through any points, re-posed every frame.
  //   const cable = CAST.rope(PX.mat(ramp, { id: 9 }), { radius: 0.05 }); px.add(cable);
  //   update: cable.set([[x, y, z], ...])   // a smooth curve through them. A curve overshoots at bends: add points to hold it on a floor
  //   cable.at(0..1, vector) -> the point at that fraction of the curve (for signal dots running along it)
  CAST.rope = (mat, o = {}) => {
    const rows = o.rows || 32, n = o.radial || 6, L = CAST.loft(rows, n), m = mesh(L.geometry, mat); m.frustumCulled = false;
    const curve = new THREE.CatmullRomCurve3([V(), V(0, 1, 0)], false, 'centripetal'), p = V(), tan = V(), nx = V(), nz = V();
    m.set = (pts, radius) => { const r = radius || o.radius || 0.05;
      while (curve.points.length < pts.length) curve.points.push(V()); curve.points.length = pts.length;
      pts.forEach((q, i) => (q.isVector3 ? curve.points[i].copy(q) : curve.points[i].set(q[0], q[1], q[2])));
      for (let k = 0; k < rows; k++) { const u = k / (rows - 1); curve.getPoint(u, p); curve.getTangent(u, tan);
        if (k === 0) { nx.set(0, 1, 0); if (Math.abs(tan.y) > 0.9) nx.set(1, 0, 0); }
        nx.addScaledVector(tan, -nx.dot(tan)).normalize(); nz.crossVectors(tan, nx);
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; L.put(k, i, p.x + nx.x * c + nz.x * s, p.y + nx.y * c + nz.y * s, p.z + nx.z * c + nz.z * s); } }
      L.done(); return m; };
    m.at = (u, out) => curve.getPoint(K.clamp(u), out || V()); m.curve = curve;
    return m;
  };

  // two-bone reach: where the middle joint (elbow, knee) has to be so that the end lands on the target.
  // S = first joint, T = target, a / b = bone lengths, pole = the side the middle bends to. Fills E (middle) and T2 (the end it can reach)
  const _ax = V(), _pl = V();
  const bendAt = (S, T, a, b, pole, E, T2) => {
    _ax.copy(T).sub(S); let d = _ax.length(); if (d < 1e-5) { _ax.set(0, -1, 0); d = 1e-5; } else _ax.divideScalar(d);
    d = K.clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    _pl.copy(pole).addScaledVector(_ax, -pole.dot(_ax)); if (_pl.lengthSq() < 1e-8) _pl.set(_ax.y, -_ax.x, 0.3).addScaledVector(_ax, -_pl.dot(_ax)); _pl.normalize();
    E.copy(S).addScaledVector(_ax, x).addScaledVector(_pl, h); T2.copy(S).addScaledVector(_ax, d);
  };

  // ------------------------------------------------------------------ poses
  // A pose is a plain object. Hands are WRIST targets in the space of the chest (x = the character's left, y = up
  // from the waist, z = forward); feet are ANKLE targets in the space of the character (y = 0.2 standing).
  // Angles in degrees: [pitch (nod forward), yaw (turn to its left), roll (lean to its right... tilt)].
  CAST.REST = () => ({ hip: [0, 0, 0], hipR: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0],
    handL: [0.7, 0.02, 0.08], handR: [-0.7, 0.02, 0.08], elbowL: [0.5, 0, -1], elbowR: [-0.5, 0, -1], aimL: [0, -1, 0.25], aimR: [0, -1, 0.25], micL: 0, micR: 0,
    footL: [0.26, 0.2, 0.02], footR: [-0.26, 0.2, 0.02], toeL: [0, 12], toeR: [0, -12], kneeL: [0.25, 0, 1], kneeR: [-0.25, 0, 1],
    mouth: 0, blink: 0, brow: 0, prop: [0, 0, 0], travel: 0 });
  // CAST.mix(a, b, w): the pose between two poses (w = 0 is a, w = 1 is b). Chain it to cross-fade motions.
  CAST.mix = (a, b, w) => { if (w <= 0) return a; if (w >= 1) return b; const o = {};
    for (const k in a) { const x = a[k], y = b[k]; o[k] = y == null ? x : Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * w) : typeof x === 'number' ? x + (y - x) * w : (w < 0.5 ? x : y); }
    return o; };

  // ------------------------------------------------------------------ hair
  // Long hair = a dome on the skull with a fringe growing out of it + a curtain down the back + two locks in front of the shoulders.
  // Everything is given at rest, around the centre of the head; every row hangs from the head with its own delay.
  const table = (keys, y) => { if (y >= keys[0][0]) return keys[0]; for (let i = 1; i < keys.length; i++) if (y >= keys[i][0]) { const a = keys[i - 1], b = keys[i], u = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * u); } return keys[keys.length - 1]; };
  const longHair = (h, R) => {
    const len = h.length || 1.5, wave = h.wave || 0, r0 = R + 0.05, open = h.open == null ? 64 : h.open, skull = (y) => Math.sqrt(Math.max(0.05, r0 * r0 - y * y)), bob = len < 1.2;
    //             y     radius x            radius z            centre z  half arc (from the back)  thickness
    const keys = [[0.5, skull(0.5) + 0.02, skull(0.5) + 0.02, 0, 188 - open, 0.2], [0.25, skull(0.25) + 0.02, skull(0.25) + 0.02, -0.01, 188 - open, 0.2], [-0.05, skull(0.05) + 0.04, skull(0.05) + 0.04, -0.02, 180 - open, 0.2],
      [-0.4, 0.84, 0.76, -0.04, 178 - open, 0.19]].concat(bob ? [[-len, 0.86, 0.76, -0.05, 177 - open, 0.17]]     // a bob (length under 1.2) is cut straight and stays thick to its end
        : [[-0.8, 0.9, 0.72, -0.06, 180 - open, 0.17], [-1.15, 0.84, 0.62, -0.1, 104, 0.14], [-len, 0.66, 0.5, -0.12, 80, 0]]);       // no thickness at the tips: the skin closes by itself
    const nr = Math.max(6, Math.round((len + 0.5) / 0.25) + 1), M = 14, rows = [];
    const chop = bob ? (h.choppy || 0) : 0, jag = (i) => chop * (i % 2 ? 1 : 0.15 + 0.25 * Math.abs(Math.sin(i * 2.3)));      // a bob with choppy ends: every other strand hangs lower (outside and inside together: the cut stays thick)
    const ring = (r, y, k, hem, cut) => { const pts = [];
      for (let i = 0; i <= M; i++) { const a = (-1 + 2 * i / M) * k[4] * DEG, w = 1 + wave * Math.sin(r * 1.9 + i * 1.3) * K.clamp(-y); pts.push([k[1] * w * Math.sin(a), y - (hem ? 0.09 * Math.abs(Math.sin(i * 1.4)) : 0) - (cut ? jag(i) : 0), k[3] - k[2] * w * Math.cos(a)]); }
      for (let i = M; i >= 0; i--) { const a = (-1 + 2 * i / M) * k[4] * DEG; pts.push([(k[1] - k[5]) * Math.sin(a), y - (cut ? jag(i) : 0), k[3] - (k[2] - k[5]) * Math.cos(a)]); }
      rows.push({ y, pts }); };
    ring(0, 0.6, [0.6, skull(0.6) - 0.02, skull(0.6) - 0.02, 0, 188 - open, 0.2]);                // the curtain starts UNDER the dome: no ledge, no open top to look into
    for (let r = 0; r < nr; r++) { const y = 0.5 - (len + 0.5) * r / (nr - 1); ring(r, y, table(keys, y), r === nr - 1 && !bob, r === nr - 1 && chop); }
    if (bob) { const k = table(keys, -len); ring(nr, -len - 0.035, [0, k[1] - k[5] * 0.5, k[2] - k[5] * 0.5, k[3], k[4], 0], false, chop); }      // the cut end, closed in the middle of its thickness
    const pieces = [rows];
    if (h.locks) for (const s of [1, -1]) {                // optional: two loose locks in front of the shoulders
      const tip = Math.min(len, 1.55), path = [[0.6, 0.2, 0.3, 0.17, 0.14], [0.7, -0.25, 0.34, 0.17, 0.13], [0.69, -0.65, 0.37, 0.16, 0.12], [0.61, -0.65 - (tip - 0.65) * 0.45, 0.41, 0.15, 0.11], [0.52, -0.65 - (tip - 0.65) * 0.8, 0.43, 0.11, 0.09], [0.47, -tip, 0.43, 0.04, 0.04]];
      pieces.push(path.map((q, r) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push([s * (q[0] + q[3] * Math.cos(a)), q[1], q[2] + q[4] * Math.sin(a)]); } return { y: q[1], pts }; })); }
    // The fringe is ONE skin that comes down from the crown over the forehead and stops at the hairline. It is a piece of
    // the same ball as the crown and carries the crown's normals: no seam, no second shape, the only line is the hairline.
    //   h.fringe = { line: [[degrees towards the character's left, degrees up from the eye line], ...], part: [where, width, height] }
    // `line` is the hairline seen from the front, from one temple to the other; `part` cuts a small notch where the hair parts.
    const F = h.fringe || { line: [[-62, 5], [-50, 11], [-30, 21], [0, 31], [30, 21], [50, 11], [62, 5]], part: [0, 2.2, 5] };
    const lin = (az) => { const k = F.line; if (az <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (az <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (az - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[k.length - 1][1]; };
    const hairline = (az) => (lin(az - 3) + 2 * lin(az) + lin(az + 3)) / 4 + (F.part ? F.part[2] * Math.exp(-Math.pow((az - F.part[0]) / F.part[1], 2)) : 0);
    // Where the fringe meets the curtain it has to be the SAME surface, to a hair: near the edge of the head a step of two
    // hundredths already draws an outline. So the sides of the fringe follow the curtain's own front edge, row by row.
    const rim = rows.slice(0, 6).map((r) => r.pts[M]);                                    // the front edge of the curtain on the character's left, from the top down
    const edgeAt = (el) => { const E = (q) => Math.asin(q[1] / Math.hypot(q[0], q[1], q[2])) / DEG, out = (q) => [Math.hypot(q[0], q[1], q[2]), Math.atan2(q[0], q[2]) / DEG];
      if (el >= E(rim[0])) return out(rim[0]);
      for (let i = 1; i < rim.length; i++) if (el >= E(rim[i])) { const A = rim[i - 1], B = rim[i]; let t0 = 0, t1 = 1, q = A;
        for (let k = 0; k < 18; k++) { const t = (t0 + t1) / 2; q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; if (E(q) > el) t0 = t; else t1 = t; }
        return out(q); }
      return out(rim[rim.length - 1]); };
    const fringe = () => { const A0 = F.line[0][0], A1 = F.line[F.line.length - 1][0], TUCK = 10, n = 96, m = 12, TOP = 58, rM = r0 + 0.022, rB = R + (F.lift == null ? 0.085 : F.lift), pos = [], nor = [], idx = [];
      for (let i = 0; i <= n; i++) { const az = A0 - TUCK + (A1 - A0 + 2 * TUCK) * i / n, a = az * DEG, hl = hairline(az);
        for (let j = 0; j <= m + 1; j++) { const lip = j > m, u = Math.min(1, j / m), el = TOP + (hl - TOP) * u, e = (el + (lip ? 2 : 0)) * DEG, G = edgeAt(el), past = Math.abs(az) - G[1];
          // in the middle it stands off the forehead; towards the temples it settles on the curtain; past the curtain's edge
          // and above the brow of the dome it dives under them. Three hidden edges, no step anywhere: the only line is the hairline
          const mid = rM + (rB - rM) * K.smooth(0.25, 1, u) - 0.045 * K.smooth(44, 56, el), w = K.smooth(30, G[1] - 2, Math.abs(az));
          const rr = lip ? R + 0.004 : past > 0 ? G[0] + 0.003 - 0.035 * K.clamp(past / 2) : mid + (G[0] + 0.003 - mid) * w;   // the last row turns in to the skin: the rim has a thickness
          const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e), dx = Math.sin(a) * Math.sin(e), dy = -Math.cos(e), dz = Math.cos(a) * Math.sin(e), wn = lip ? 1 : j === m ? 0.45 : 0;   // (dx, dy, dz) looks down along the skin
          const nx = x * (1 - wn) + dx * wn, ny = y * (1 - wn) + dy * wn, nz = z * (1 - wn) + dz * wn, nl = Math.hypot(nx, ny, nz);
          pos.push(x * rr, y * rr, z * rr); nor.push(nx / nl, ny / nl, nz / nl); } }
      for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { const p0 = i * (m + 2) + j, p1 = p0 + m + 2; idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; };
    const cap = merge([new THREE.SphereGeometry(r0 - 0.004, 24, 8, 0, Math.PI * 2, 0, 54 * DEG), fringe()]);      // the crown is a dome; the fringe grows out of it
    return { cap, pieces };
  };
  // Curls = a cloud of balls around the skull, open at the face. They ride on the head and wobble a moment behind it.
  const curlHair = (h, R) => {
    const rnd = K.rng(h.seed || 11), list = [], N = h.count || 46, big = h.size || 1;
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, rr = Math.sqrt(1 - y * y), a = i * 2.39996323, x = Math.sin(a) * rr, z = Math.cos(a) * rr, el = Math.asin(y) / DEG, az = Math.abs(Math.atan2(x, z)) / DEG;
      if (el < -52) continue;                                                // nothing under the head
      if (az < 62 && el < 26 && el > -90) continue;                          // the face stays free
      const d = R + (0.1 + 0.1 * rnd()) * big, r = (0.25 + 0.1 * rnd()) * big * (el < -20 ? 0.85 : 1);
      list.push(ball(r, x * d, y * d + 0.06, z * d - 0.05, 1, 1, 1, 10)); }
    for (let i = 0; i < 7; i++) { const a = (-54 + 18 * i) * DEG, e = (33 + 4 * Math.cos(i * 2.1)) * DEG, d = R + 0.06; list.push(ball(0.2 * big, Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d, 1, 1, 1, 10)); }   // the fringe over the forehead
    return { cap: merge(list), pieces: [], wobble: 1 };
  };
  // Short hair = a cap that follows the skull and ends in a hairline, and what grows out of it.
  //   h.thick: 0.02 is a shaved head, 0.05 a short cut, 0.1 a full one. h.line: the hairline over the forehead, from temple to temple,
  //   [[degrees towards the character's left, degrees up from the eye line], ...]. h.side / h.nape: how far down it comes in front of
  //   the ears (side), in the sideburn (burn) and at the back (nape). h.quiff: 1 = the hair stands up over the forehead.
  //   h.crest: { height, width, spikes, from, to, lean } = a row of spikes down the middle (a mohawk); with h.stubble: 0..1 the cap
  //   under it is the scalp showing through (0.5 = half skin, half hair): shaved sides.
  //   h.puffs: { size, az, el } = two balls of curls, which wobble a moment behind the head.
  const shortHair = (h, R) => {
    const th = h.thick == null ? 0.05 : h.thick, r = R + th, side = h.side == null ? -6 : h.side, nape = h.nape == null ? -40 : h.nape, burn = h.burn == null ? side : h.burn;
    const F = h.line || [[-64, 6], [-54, 17], [-40, 25], [-20, 29], [0, 30], [20, 29], [40, 25], [54, 17], [64, 6]], A = Math.min(-F[0][0], F[F.length - 1][0]);
    const lin = (az) => { if (az <= F[0][0]) return F[0][1]; for (let i = 1; i < F.length; i++) if (az <= F[i][0]) return F[i - 1][1] + (F[i][1] - F[i - 1][1]) * (az - F[i - 1][0]) / (F[i][0] - F[i - 1][0]); return F[F.length - 1][1]; };
    const edge = (az) => { const a = Math.abs(az); if (a <= A) return (lin(az - 3) + 2 * lin(az) + lin(az + 3)) / 4;
      const e0 = (lin((az > 0 ? A : -A) - 3) + 2 * lin(az > 0 ? A : -A) + lin((az > 0 ? A : -A) + 3)) / 4;
      // past the temple it drops into a sideburn (burn), comes back up over where the ear would be (side) and goes down to the nape
      return a < A + 12 ? K.lerp(e0, burn, K.smooth(A, A + 12, a)) : a < 104 ? K.lerp(burn, side, K.smooth(A + 16, A + 30, a)) : K.lerp(side, nape, K.smooth(104, 152, a)); };
    const n = 96, m = 9, pos = [], nor = [], idx = [];
    for (let i = 0; i <= n; i++) { const az = -180 + 360 * i / n, a = az * DEG, e0 = edge(az);
      for (let j = -1; j <= m; j++) { const lip = j < 0, el = (lip ? e0 - 1.5 : e0 + (90 - e0) * j / m) * DEG, rr = lip ? R + 0.004 : r, x = Math.sin(a) * Math.cos(el), y = Math.sin(el), z = Math.cos(a) * Math.cos(el);      // the first row turns in to the skin: the rim has a thickness
        pos.push(x * rr, y * rr, z * rr); nor.push(x, y, z); } }
    for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { const p0 = i * (m + 2) + j, p1 = p0 + m + 2; idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const parts = [g], top = [];
    if (h.quiff) parts.push(ball(1, 0, R * 0.62, R * 0.47, 0.44 * h.quiff, 0.3 * h.quiff, 0.4 * h.quiff, 12));      // the hair stands up over the forehead
    if (h.crest) { const c = h.crest, hh = c.height == null ? 0.26 : c.height, ww = c.width || 0.15, N = c.spikes || 6, t0 = c.from == null ? 50 : c.from, t1 = c.to == null ? 170 : c.to, lean = c.lean == null ? 14 : c.lean;
      top.push(ball(1, 0, 0.17, -0.09, ww * 0.9, R - 0.17 + 0.09, R + 0.02, 16));                                 // a low ridge from the forehead to the nape: the strip of hair the spikes grow from
      for (let i = 0; i < N; i++) { const th0 = K.lerp(t0, t1, i / (N - 1)) * DEG, big = 1 - 0.3 * Math.abs(i / (N - 1) - 0.4), sp = new THREE.ConeGeometry(1, 1, 8);      // along the middle of the head, from above the forehead (0 = the front) over the top to the back
        sp.translate(0, 0.5, 0); sp.scale(ww, hh * big + 0.16, 0.21); sp.rotateX(Math.PI / 2 - th0 - lean * DEG); sp.translate(0, Math.sin(th0) * (R - 0.14), Math.cos(th0) * (R - 0.14)); top.push(sp); } }
    let bob = null;
    if (h.puffs) { const p = h.puffs, big = p.size || 0.34, rnd = K.rng(h.seed || 5), list = [];
      for (const s of [1, -1]) { const a = s * (p.az == null ? 54 : p.az) * DEG, e = (p.el == null ? 44 : p.el) * DEG, d = R + big * 0.6, cx = Math.sin(a) * Math.cos(e) * d, cy = Math.sin(e) * d, cz = Math.cos(a) * Math.cos(e) * d - 0.05;
        list.push(ball(big * 0.8, cx, cy, cz, 1, 1, 1, 10));
        for (let i = 0; i < 10; i++) { const yy = 1 - 2 * (i + 0.5) / 10, rr = Math.sqrt(1 - yy * yy), aa = i * 2.39996323 + s; list.push(ball(big * (0.4 + 0.12 * rnd()), cx + Math.cos(aa) * rr * big * 0.62, cy + yy * big * 0.62, cz + Math.sin(aa) * rr * big * 0.62, 1, 1, 1, 8)); } }
      bob = merge(list); }
    return { cap: merge(parts), pieces: [], bob, top: top.length ? merge(top) : null };
  };

  // ------------------------------------------------------------------ the actor
  // CAST.actor(def) -> { group, joint, pose(t, poseAt, placeAt), at(name, vector), def }
  // def: { id (first of 6 outline ids), skin, suit (ramps), hair: { kind: 'long' | 'curls' | 'none', ramp, length, wave },
  //        beard: ramp | false, face: { eyes: 'open' | 'happy', brows: -1..1, mouth: 'scream' | 'line' | 'grin', braces },
  //        tattoos: 'sleeves' | 'forearms' | false, septum, patch: '#hex' | false, body: { ...sizes },
  //        legs: { cuff: true (a turned-up hem), hem: 0 (how far above the shoe the trousers stop; about 0.26 clears the shoe from every side and leaves a gap of a pixel or two in a shot of the whole band), sock: 0.09 (radius of the shin that shows) } }
  // Other people (the audience) add:
  //   scale: 1 (height), girth: 1 (how wide the trunk is), limb: 1 (how thick arms and bare legs are), moustache: true | ramp,
  //   hair: { kind: 'short', thick, line, burn, side, nape, quiff, crest, puffs, stubble } (see shortHair), or a long hair with length under 1.2 = a bob
  //         (cut straight; choppy: 0.13 = jagged ends; a blunt fringe is fringe: { line, part: false }),
  //   face: { eyes: 'shut', eyeSize, pupil, lashes, browSize: [w, h], browColor, browUp: [left, right] (degrees), brows: [left, right], mouth: 'smile' | 'teeth', mouthW, mouthRoll },
  //   outfit: instead of the jumpsuit (the actor then takes 8 outline ids, not 6):
  //     top: { ramp, hem: -0.06 (where the T-shirt ends, from the hip joint), sleeve: 'short' | 'none' | 'long', sleeveLen: 0.66,
  //            logo: { fill, line ('#hex' | false), width: 0.37, y: 0.6 } | false }    <- the wallita logo in the middle of the chest, always drawn texel for pixel
  //     bottom: { ramp, kind: 'trousers' | 'shorts', length: 0.42 (shorts: how far down the thigh; the knee is at 0.47), width: 1, pockets }
  //     feet: { kind: 'sneakers' | 'flipflops', shoe: ramp, sole: ramp, strap: ramp, high: false, sock: { ramp, height: 0.3, stripe: '#hex' } }
  //     wrist: { side: 'L' | 'R' | 'LR', ramp, width: 0.1, studs: true }
  CAST.actor = (def = {}) => {
    const B = Object.assign({}, CAST.BODY, def.body), id = def.id || 100, RM = CAST.RAMP, face = def.face || {}, hd = def.hair || { kind: 'none' };
    const O = def.outfit || null, SC = def.scale || 1, GI = def.girth || 1, LI = def.limb || 1, TP = (O && O.top) || {}, BT = (O && O.bottom) || {}, FT = (O && O.feet) || {}, WR = (O && O.wrist) || null;
    const flat = (hex) => PX.flat(hex, { noLine: true });
    const M = { suit: PX.mat(def.suit || RM.suit, { id: id + 1, soft: 0.3 }), trim: PX.mat(def.suit || RM.suit, { id: id + 1, soft: 0.3, level: 0.14 }),
      hair: PX.mat(hd.ramp || RM.brown, { id: id + 2, side: THREE.DoubleSide }), skin: PX.mat(def.skin || RM.skin, { id: id + 3, soft: 0.22 }),
      shoe: PX.mat(RM.shoe, { id: id + 4 }), sole: PX.mat(RM.sole, { id: id + 4, level: 0.06 }), sock: PX.mat(RM.sock, { id }),
      beard: def.beard ? PX.mat(def.beard === true ? RM.beard : def.beard, { id: id + 5, side: THREE.DoubleSide }) : null,
      white: flat(RM.white), pupil: flat(RM.pupil), brow: flat(face.browColor || (hd.ramp || RM.brown)[0]), mouth: flat(RM.mouth), tongue: flat(RM.tongue), braces: flat(RM.braces), ink: flat(def.ink || RM.ink), zip: flat(RM.zip),
      patch: def.patch === false ? null : flat(def.patch || '#6bb90e'), shadow: PX.flat('#050806', { alpha: 0.5, noLine: true }) };
    if (O) { const tr = TP.ramp || RM.shirtBlack, br = BT.ramp || RM.suit;        // shirt = id + 1, like the jumpsuit; what is worn below it and on the wrist get ids of their own, so every hem gets its line
      M.top = PX.mat(tr, { id: id + 1, soft: 0.3 }); M.topTrim = PX.mat(tr, { id: id + 1, soft: 0.3, level: TP.trim == null ? 0.14 : TP.trim });
      M.bottom = PX.mat(br, { id: id + 6, soft: 0.3 }); M.bottomTrim = PX.mat(br, { id: id + 6, soft: 0.3, level: 0.14 });
      if (FT.shoe) M.shoe = PX.mat(FT.shoe, { id: id + 4 }); if (FT.sole) M.sole = PX.mat(FT.sole, { id: id + 4, level: 0.06 });
      if (FT.sock) { M.tube = PX.mat(FT.sock.ramp || RM.sole, { id }); M.stripe = FT.sock.stripe ? flat(FT.sock.stripe) : null; }
      if (FT.kind === 'flipflops') M.strap = PX.mat(FT.strap || RM.green.slice(1, 5), { id: id + 4, noLine: true });
      if (WR) { M.wrist = PX.mat(WR.ramp || RM.black.slice(0, 4), { id: id + 7, level: 0.1 }); M.stud = flat(WR.stud || '#d2dcd2'); } }
    const group = new THREE.Group(), J = {};
    const joint = (name, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; parent.add(g); J[name] = g; return g; };
    const rootJ = joint('root', group, 0, 0, 0), hips = joint('hips', rootJ, 0, B.hipY, 0), chest = joint('chest', hips, 0, B.chestY, 0), head = joint('head', chest, 0, B.neck, 0);
    const put = (parent, g, m, x = 0, y = 0, z = 0) => { const o = mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
    const squash = (g, sz) => { g.scale(1, 1, sz); return g; };

    // --- trunk: one rounded barrel for the chest, one for the hips (they overlap, so bending never opens a gap)
    const wide = (pts) => (GI === 1 ? pts : pts.map((q) => [q[0] * GI, q[1]])), CH = [[0, -0.2], [0.42, -0.2], [0.46, 0.0], [0.47, 0.3], [0.5, 0.62], [0.52, 0.8], [0.47, 0.95], [0.33, 1.03], [0.15, 1.07], [0, 1.07]];
    let print = null;
    if (!O) {
    put(hips, squash(PX.lathe(wide([[0, -0.3], [0.32, -0.3], [0.45, -0.15], [0.47, 0.05], [0.42, 0.22], [0, 0.22]]), 20), 0.7), M.suit);
    put(chest, squash(PX.lathe(wide(CH), 24), 0.66), M.suit);
    put(chest, limb(0.2, 0.2, 0.3, 10), M.skin, 0, B.neck + 0.12, 0);                                   // neck (it only shows when the head tips)
    put(chest, new THREE.BoxGeometry(0.04, 0.5, 0.03), M.zip, 0, 0.66, 0.335);                           // zip
    for (const s of [1, -1]) { const c = put(chest, new THREE.BoxGeometry(0.24, 0.11, 0.1), M.trim, s * 0.15, 0.99, 0.2); c.rotation.set(-0.5, 0, s * 0.5); }   // collar
    if (M.patch) { const p = put(chest, new THREE.BoxGeometry(0.17, 0.13, 0.04), M.patch, 0.25, 0.64, 0.292); p.rotation.y = 0.37; }   // the band patch, on the heart
    } else {
      // T-shirt over shorts or trousers. The shirt is the chest barrel plus a short skirt that rides on the HIPS: the hem keeps
      // its place on the trousers when the chest bends, and the two barrels of the shirt overlap, so no gap ever opens.
      const hem = TP.hem == null ? -0.06 : TP.hem;
      put(hips, squash(PX.lathe(wide([[0, -0.3], [0.32, -0.3], [0.45, -0.15], [0.462, hem + 0.02], [0.44, hem + 0.16], [0, hem + 0.16]]), 20), 0.7), M.bottom);
      put(hips, squash(PX.lathe(wide([[0, hem], [0.47, hem], [0.5, hem + 0.012], [0.502, hem + 0.1], [0.445, 0.22], [0, 0.22]]), 24), 0.68), M.top);
      put(chest, squash(PX.lathe(wide(CH), 24), 0.66), M.top);
      put(chest, limb(0.2, 0.2, 0.3, 10), M.skin, 0, B.neck + 0.12, 0);
      put(chest, ball(0.2, 0, 1.0, 0.115, 1.12, 1, 1, 12), M.skin);                                       // the base of the neck comes out of a round collar
      if (TP.sleeve !== 'none') put(chest, ball(1, 0, 0.845, -0.01, 0.6 * GI + 0.13, 0.185, 0.25, 16), M.top);    // the cloth between the neck and the sleeves: one line from the neck down to the shoulders
      // the print: the logo, small, in the middle of the chest. It lies on the cloth (same outline id: no line around it) and is
      // drawn texel for pixel: before every draw the size that fits the screen is chosen, and the patch is trimmed to exactly that many pixels.
      const LG = TP.logo;
      if (LG) { const w = LG.width || 0.37, y0 = LG.y == null ? 0.6 : LG.y, rAt = (y) => { for (let i = 2; i < CH.length; i++) if (y <= CH[i][1]) { const a = CH[i - 1], b = CH[i]; return GI * (a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } return 0.15 * GI; };
        // the patch is a little bigger than the print (MG on every side) and a little flatter than the chest: whatever size the print takes on screen, the cloth never comes through it
        const MG = 0.14, zAt = (x, y) => 0.66 * Math.sqrt(Math.max(0, Math.pow(rAt(y), 2) - x * x)), z0 = zAt(0, y0), pg = new THREE.PlaneGeometry(1 + 2 * MG, 1 + 2 * MG, 10, 8), pp = pg.attributes.position, pu = pg.attributes.uv;
        for (let i = 0; i < pp.count; i++) { pp.setZ(i, zAt(pp.getX(i) * w * 0.85, y0 + pp.getY(i) * w) - z0); pu.setXY(i, pp.getX(i) + 0.5, pp.getY(i) + 0.5); }
        const sizes = CAST.logoSizes(), texs = sizes.map((n) => CAST.logo(n, { fill: LG.fill, line: LG.line }));
        for (const tx of texs) { tx.colorSpace = THREE.NoColorSpace; tx.magFilter = tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false; tx.needsUpdate = true; }
        // Its own material: PX.tex, except that while the print is drawn texel for pixel (snap = 1) the bitmap is laid out ON THE SCREEN, from the middle of the patch
        // along its two axes. So every texel is one whole pixel even on a chest that is curved and turned away; the patch itself only says where the cloth is.
        const mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform sampler2D map; uniform float pid, snap; uniform vec2 at; uniform vec4 inv; varying vec2 vUv; void main(){ vec2 d = gl_FragCoord.xy - at; vec2 q = snap > 0.5 ? vec2(dot(inv.xy, d), dot(inv.zw, d)) + 0.5 : vUv; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard; vec4 c = texture2D(map, q); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb, pid / 255.0); }',
          uniforms: { map: { value: texs[0] }, pid: { value: id + 1 }, snap: { value: 0 }, at: { value: new THREE.Vector2() }, inv: { value: new THREE.Vector4(1, 0, 0, 1) } }, side: THREE.FrontSide });
        mat.userData.pxLayer = 0;
        print = put(chest, pg, mat, 0, y0, z0 + 0.008); print.scale.set(w, w, 1); print.frustumCulled = false;
        const vx = V(), vy = V(), vo = V();
        print.onBeforeRender = (renderer, scene, camera) => { const e = print.matrixWorld.elements, rt = renderer.getRenderTarget(), Hpx = rt ? rt.height : renderer.domElement.height, Wpx = rt ? rt.width : renderer.domElement.width, P = camera.projectionMatrix.elements, cm = camera.matrixWorld.elements, U = mat.uniforms;
          vo.set(e[12], e[13], e[14]).applyMatrix4(camera.matrixWorldInverse); vx.set(e[0], e[1], e[2]).transformDirection(camera.matrixWorldInverse); vy.set(e[4], e[5], e[6]).transformDirection(camera.matrixWorldInverse);
          // how many pixels wide and tall the print is on screen right now (along the screen's own axes: a print that leans keeps whole columns and rows)
          const dz = Math.max(1e-3, -vo.z), ppu = 0.5 * Hpx * P[5] / dz, Lx = Math.hypot(e[0], e[1], e[2]), Ly = Math.hypot(e[4], e[5], e[6]), wpx = Lx * Math.max(Math.abs(vx.x), Math.abs(vx.y)) * ppu, hpx = Ly * Math.max(Math.abs(vy.x), Math.abs(vy.y)) * ppu;
          let bi = 0; for (let i = 1; i < sizes.length; i++) if (Math.abs(Math.log(texs[i].userData.w / wpx)) < Math.abs(Math.log(texs[bi].userData.w / wpx))) bi = i;
          const tw = texs[bi].userData.w, th = texs[bi].userData.h; let k = tw / Math.max(1e-3, wpx), ky = th / Math.max(1e-3, hpx);
          U.map.value = texs[bi]; U.snap.value = 0; mat.uniformsNeedUpdate = true; print.userData.lod = tw;
          if (k < 0.85 || k > 1.18) { e[4] *= th / tw; e[5] *= th / tw; e[6] *= th / tw; return; }      // far too small or too big for any size: keep the true size and let the texels fall where they fall
          if (ky < k * th / tw * 0.8 || ky > k * th / tw * 1.3) ky = k * th / tw;                                                                 // seen from above or below: the rows are squeezed anyway
          e[0] *= k; e[1] *= k; e[2] *= k; e[4] *= ky; e[5] *= ky; e[6] *= ky;
          // the two axes of the print on the screen, in pixels, and its middle on whole pixels: without that, a print centred on the screen has every texel edge exactly on a pixel centre, and columns double or vanish at random
          const ax = vx.x * Lx * k * ppu, ay = vx.y * Lx * k * ppu, bx = vy.x * Ly * ky * ppu, by = vy.y * Ly * ky * ppu, det = ax * by - bx * ay; if (Math.abs(det) < 9) return;
          const ex = Math.round(Math.max(Math.abs(ax), Math.abs(bx))), ey = Math.round(Math.max(Math.abs(ay), Math.abs(by)));
          const X = (vo.x * P[0] / dz * 0.5 + 0.5) * Wpx, Y = (vo.y * P[5] / dz * 0.5 + 0.5) * Hpx, CX = Math.round(X - ex / 2) + ex / 2, CY = Math.round(Y - ey / 2) + ey / 2, dX = (CX - X) / ppu, dY = (CY - Y) / ppu;
          e[12] += cm[0] * dX + cm[4] * dY; e[13] += cm[1] * dX + cm[5] * dY; e[14] += cm[2] * dX + cm[6] * dY;
          U.at.value.set(CX, CY); U.inv.value.set(by / det, -bx / det, -ay / det, ax / det); U.snap.value = 1; }; }
    }

    // --- arms and legs: each is two bones and an end, posed by reach()
    const arms = {}, legs = {}, SH = B.shoe, LEG = Object.assign({ cuff: !O, hem: 0, sock: 0.09 }, def.legs), shX = B.shX * (1 + (GI - 1) * 0.85), legX = B.legX * (1 + (GI - 1) * 0.6);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const up = joint('arm' + k, chest, s * shX, B.shY, 0), lo = joint('fore' + k, up, 0, -B.arm, 0), hand = joint('hand' + k, lo, 0, -B.fore, 0);
      if (!O) {
      put(up, ball(0.2), M.suit); put(up, limb(0.185, 0.175, B.arm * 0.66), M.suit); put(up, limb(0.195, 0.195, 0.07), M.trim, 0, -B.arm * 0.66 + 0.04, 0);   // shoulder, short sleeve, its hem
      put(up, limb(0.15, 0.145, B.arm * 0.4), M.skin, 0, -B.arm * 0.6, 0); put(lo, ball(0.148), M.skin); put(lo, limb(0.145, 0.125, B.fore), M.skin); put(hand, ball(0.185, 0, -0.04, 0, 0.95, 1.05, 0.9), M.skin);
      } else { const SL = TP.sleeve || 'short', sl = B.arm * (TP.sleeveLen || 0.66);
        if (SL === 'none') { put(up, ball(0.185 * LI), M.skin); put(up, limb(0.165 * LI, 0.15 * LI, B.arm), M.skin); }
        else if (SL === 'long') { put(up, ball(0.2), M.top); put(up, limb(0.185, 0.17, B.arm), M.top); put(lo, ball(0.17), M.top); put(lo, limb(0.168, 0.145, B.fore - 0.1), M.top); put(lo, limb(0.155, 0.155, 0.06), M.topTrim, 0, -B.fore + 0.16, 0); }
        else { put(up, ball(0.19, 0, -0.02, 0, 1, 0.84, 1), M.top); put(up, limb(0.185, 0.175, sl), M.top); put(up, limb(0.195, 0.195, 0.07), M.topTrim, 0, -sl + 0.04, 0); put(up, limb(0.15 * LI, 0.145 * LI, B.arm - sl + 0.03), M.skin, 0, -sl + 0.03, 0); }
        if (SL !== 'long') { put(lo, ball(0.148 * LI), M.skin); put(lo, limb(0.145 * LI, 0.125 * LI, B.fore), M.skin); }
        put(hand, ball(0.185, 0, -0.04, 0, 0.95, 1.05, 0.9), M.skin);
        if (WR && (WR.side || 'L').indexOf(k) >= 0) { const ww = WR.width || 0.1, wy = -B.fore + 0.12 + ww, wr = 0.134 * LI + 0.022;      // a bracelet, just above the hand
          put(lo, limb(wr, wr, ww, 12), M.wrist, 0, wy, 0);
          if (WR.studs !== false) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5, st = put(lo, new THREE.BoxGeometry(0.045, 0.045, 0.03), M.stud, Math.sin(a) * wr, wy - ww / 2, Math.cos(a) * wr); st.rotation.y = a; } } }
      if (def.tattoos) { const ink = (parent, r, y, h, a0, len) => { const g = new THREE.CylinderGeometry(r, r * 0.96, h, 10, 1, true, a0, len); g.translate(0, y, 0); put(parent, g, M.ink); };
        ink(lo, 0.15, -0.13, 0.11, 0.3 + s, 3.4); ink(lo, 0.142, -0.29, 0.09, 2.2 - s, 2.6); ink(lo, 0.146, -0.2, 0.05, 4.6, 1.3);
        if (def.tattoos === 'sleeves') { ink(up, 0.156, -B.arm * 0.82, 0.1, 1.2 + s, 3.2); ink(lo, 0.136, -0.37, 0.05, 0.4, 2.2); } }
      arms[k] = { up, lo, hand, S: V(s * shX, B.shY, 0) };
      const th = joint('leg' + k, hips, s * legX, B.legY, 0), sh = joint('shin' + k, th, 0, -B.thigh, 0), ft = joint('foot' + k, sh, 0, -B.shin, 0);
      // thigh, knee, shin. The trouser leg stops `LEG.hem` above the shoe (0 = it reaches the shoe and the shoe hides its end),
      // with or without a turned-up cuff; when it stops short, a thin sock shows in the gap, so the shoe never cuts through the cloth
      const hemY = B.shin - 0.04 - LEG.hem;
      if (!O) {
      put(th, limb(0.235, 0.215, B.thigh), M.suit); put(sh, ball(0.215), M.suit); put(sh, limb(0.21, 0.22, hemY), M.suit);
      if (LEG.cuff) put(sh, limb(0.235, 0.235, 0.08), M.trim, 0, -hemY + 0.09, 0);
      if (LEG.hem > 0) put(sh, limb(LEG.sock, LEG.sock, LEG.hem + 0.2, 8), M.sock, 0, -hemY + 0.06, 0);
      } else if (BT.kind === 'shorts') { const wd = BT.width || 1, ln = BT.length == null ? 0.42 : BT.length, SK = FT.sock, shinR = (d) => (0.168 - 0.033 * d / B.shin) * LI;      // d = how far below the knee
        put(th, limb(0.25 * wd, 0.262 * wd, ln), M.bottom); put(th, limb(0.27 * wd, 0.27 * wd, 0.05), M.bottomTrim, 0, -ln + 0.05, 0);                 // a wide leg that ends in a hem
        put(th, limb(0.185 * LI, 0.172 * LI, B.thigh - ln + 0.05), M.skin, 0, -ln + 0.05, 0); put(sh, ball(0.172 * LI), M.skin); put(sh, limb(shinR(0), shinR(B.shin), B.shin), M.skin);
        if (SK) { const hS = SK.height == null ? 0.3 : SK.height, d0 = B.shin - hS; put(sh, limb(shinR(d0) + 0.016, 0.152, hS), M.tube, 0, -d0, 0);      // a tube sock, from the shoe up
          if (M.stripe) put(sh, limb(shinR(d0) + 0.02, shinR(d0) + 0.019, 0.05, 12), M.stripe, 0, -d0 - 0.045, 0); }
      } else { const wd = BT.width || 1;
        put(th, limb(0.235 * wd, 0.215 * wd, B.thigh), M.bottom); put(sh, ball(0.215 * wd), M.bottom); put(sh, limb(0.21 * wd, 0.22 * wd, hemY), M.bottom);
        if (LEG.cuff) put(sh, limb(0.235 * wd, 0.235 * wd, 0.08), M.bottomTrim, 0, -hemY + 0.09, 0);
        if (LEG.hem > 0) put(sh, limb(LEG.sock, LEG.sock, LEG.hem + 0.2, 8), M.sock, 0, -hemY + 0.06, 0);
        if (BT.pockets) put(th, new THREE.BoxGeometry(0.1, 0.2, 0.24), M.bottomTrim, s * 0.2 * wd, -0.3, 0); }                                          // a cargo pocket on the side of the thigh
      if (FT.kind === 'flipflops') { const fx = SH[0] * 0.8, fy = 0.1, fl = SH[2] * 0.9, cy = 0.05 + fy - B.ankle, top = (x, z) => cy + fy * Math.sqrt(Math.max(0, 1 - Math.pow(x / fx, 2) - Math.pow((z - SH[3]) / fl, 2)));
        put(ft, ball(1, 0, cy, SH[3], fx, fy, fl), M.skin); put(ft, new THREE.CylinderGeometry(1, 1, 0.05, 16).scale(SH[0] * 0.9, 1, SH[2] * 0.99), M.sole, 0, -B.ankle + 0.025, SH[3]);       // a bare foot on a slab of rubber
        for (const q of [1, -1]) { const pts = [], z1 = SH[3] + fl * 0.52, z2 = SH[3] - fl * 0.12;                                                      // the strap: from between the toes to each side, over the foot
          for (let i = 0; i <= 6; i++) { const u = i / 6, x = q * fx * 0.93 * u, z = z1 + (z2 - z1) * u; pts.push(V(x, top(x * 0.985, z) + 0.016, z)); }
          pts.push(V(q * fx * 0.97, -B.ankle + 0.05, z2 - 0.02)); put(ft, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.028, 5, false), M.strap); }
      } else {
      put(ft, ball(1, 0, SH[1] - B.ankle, SH[3], SH[0], SH[1], SH[2]), M.shoe); put(ft, new THREE.CylinderGeometry(1, 1, 0.07, 16).scale(SH[0] - 0.015, 1, SH[2] - 0.015), M.sole, 0, -B.ankle + 0.035, SH[3]);                                       // skate shoe with a white sole
      if (FT.high) put(sh, limb(0.2, 0.215, 0.26, 12), M.shoe, 0, -B.shin + 0.3, 0);                                                                    // a high top: the shoe comes up the shin (and stays on it when the foot tips)
      }
      legs[k] = { th, sh, ft, S: V(s * legX, B.legY, 0) };
    }

    // --- head: a ball, a nose, and flat blobs lying on it for the face
    const HC = V(0, B.headY, 0), R = B.headR;
    put(head, new THREE.SphereGeometry(R, 24, 16), M.skin, 0, B.headY, 0);
    put(head, ball(0.08, 0, B.headY - 0.1, R + 0.012, 1, 0.9, 1, 8), M.skin);
    // on(az, el, w, h, material, lift): az = degrees towards the character's left, el = degrees up from the eye line
    const on = (az, el, w, h, mat, lift = 0.014, roll = 0, g = BLOB) => { const o = mesh(g, mat), a = az * DEG, e = el * DEG, n = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); o.position.copy(n).multiplyScalar(R + lift).add(HC); o.quaternion.setFromUnitVectors(FRONT, n); o.userData.q = o.quaternion.clone(); o.rotateZ(roll * DEG); o.scale.set(w, h, 0.05); head.add(o); return o; };
    const eyes = [], brows = [], ES = face.eyeSize || 1, PS = face.pupil || 1, BW = face.browSize || [0.26, 0.075], side = (v, s) => (Array.isArray(v) ? v[s > 0 ? 0 : 1] : v || 0), arcs = face.eyes === 'happy' || face.eyes === 'shut';
    for (const s of [1, -1]) {
      if (face.eyes === 'happy') eyes.push({ arc: on(s * 18, 4, 1, 1, M.pupil, 0.02, 0, new THREE.TorusGeometry(0.085, 0.024, 5, 10, Math.PI)), s });
      else if (face.eyes === 'shut') eyes.push({ arc: on(s * 18, 6.5, 1, 1, M.pupil, 0.02, 180, new THREE.TorusGeometry(0.09, 0.024, 5, 10, Math.PI)), s });          // closed and at peace: the arc hangs down
      else eyes.push({ white: on(s * 17.5, 1, 0.175 * ES, 0.235 * ES, M.white), pupil: on(s * 16.5, 0.5, 0.105 * ES * PS, 0.165 * ES * PS, M.pupil, 0.03), lid: on(s * 17.5, 0, 0.19 * ES, 0.045, M.pupil, 0.03), s });
      if (face.lids && !arcs) on(s * 17.5, 1 + 9.4 * (1 - face.lids * 0.5), 0.23, 0.235 * face.lids * 1.25, M.skin, 0.045);        // a heavy eyelid: the bored look
      if (face.lashes && !arcs) { const top = face.lids ? 1 + 9.4 * (1 - face.lids * 0.5) - 9.4 * face.lids * 0.62 : 1 + 8.6 * ES;      // a dark upper lid and a flick at the outer corner
        eyes[eyes.length - 1].lash = [on(s * 17.5, top, 0.2 * ES, 0.05, M.pupil, 0.05), on(s * (17.5 + 7.6 * ES), top - 0.6, 0.11, 0.04, M.pupil, 0.05, s * 34)]; }
      brows.push({ o: on(s * 18, (face.eyes === 'happy' ? 20 : 15.5 - (face.lids ? 2.5 : 0)) + side(face.browUp, s), BW[0], BW[1], M.brow, 0.05), s });
    }
    // the mouth: a little board standing on the face, with the parts drawn on it
    const mouthG = new THREE.Group(), ml = (def.beard ? 0.075 : 0.03), me = -27 * DEG; mouthG.position.set(0, Math.sin(me) * (R + ml), Math.cos(me) * (R + ml)).add(HC); mouthG.rotation.x = -me * 0.6; head.add(mouthG);
    const mp = (g, m, z) => { const o = mesh(g, m); o.position.z = z; mouthG.add(o); return o; };
    const MO = { kind: face.mouth || 'line' }; if (face.mouthRoll) mouthG.rotation.z = face.mouthRoll * DEG;
    // 'grin' = always open, teeth showing. 'smile' = a closed curve that opens into a grin. 'scream' / 'line' = a hole that opens, big or small. 'teeth' = clenched teeth that open into a scream.
    if (MO.kind === 'grin' || MO.kind === 'smile') { const half = new THREE.CircleGeometry(0.5, 14, Math.PI, Math.PI); MO.rim = mp(half, M.mouth, 0); MO.teeth = mp(half, M.white, 0.012); MO.bar = mp(new THREE.PlaneGeometry(1, 1), M.braces, 0.024); MO.w = face.mouthW || 0.46; MO.h = 0.3;
      if (MO.kind === 'smile') { MO.arc = mp(new THREE.TorusGeometry(0.5, 0.12, 5, 12, Math.PI).rotateZ(Math.PI), M.mouth, 0); MO.w = face.mouthW || 0.4; MO.h = 0.26; } }
    else { const big = MO.kind === 'scream' || MO.kind === 'teeth'; MO.w = face.mouthW || (big ? 0.37 : 0.17); MO.h = big ? 0.42 : 0.2; MO.in = mp(BLOB, M.mouth, 0); MO.teeth = mp(BLOB, M.white, 0.016); MO.tongue = mp(BLOB, M.tongue, 0.016);
      if (MO.kind === 'teeth') { const pl = new THREE.PlaneGeometry(1, 1); MO.grit = [mp(pl, M.mouth, 0.002), mp(pl, M.white, 0.014), mp(pl, M.mouth, 0.026)]; } }
    if (def.beard) { const sm = (x) => K.smooth(26, 66, Math.abs(x));
      const g = shell(R + 0.04, -67, 67, () => -90, (az) => -23 + 31 * sm(az)); put(head, g, M.beard, 0, B.headY, 0);      // rente ao rosto: sem volume embaixo do queixo, a cabeça fica redonda (Eduardo, 28/11/2026)
      for (const s of [1, -1]) { const m = on(s * 9.5, -15.5, 0.21, 0.09, M.beard, 0.06, -s * 16); m.scale.z = 0.09; } }
    if (def.moustache && !def.beard) { const mm = PX.mat(def.moustache === true ? RM.beard : def.moustache, { id: id + 5, side: THREE.DoubleSide }); for (const s of [1, -1]) { const m = on(s * 10, -17, 0.25, 0.105, mm, 0.05, -s * 13); m.scale.z = 0.09; } }
    if (def.septum) { const r = put(head, new THREE.TorusGeometry(0.03, 0.012, 5, 10), flat('#a3b0a5'), 0, B.headY - 0.17, R + 0.07); r.rotation.x = 0.5; }

    // --- hair
    const H = hd.kind === 'long' ? longHair(hd, R) : hd.kind === 'curls' ? curlHair(hd, R) : hd.kind === 'short' ? shortHair(hd, R) : { cap: null, pieces: [] };
    let cap = null; if (H.cap) { const sk = def.skin || RM.skin, hr = hd.ramp || RM.brown, stub = hd.stubble ? PX.mat(sk.map((c, i) => PX.mix(c, hr[Math.min(i, hr.length - 1)], hd.stubble)), { id: id + 3, side: THREE.DoubleSide, soft: 0.22 }) : M.hair;      // stubble is a shade on the scalp: it takes the skin's id, so no line is drawn around it
      cap = put(head, H.cap, stub, 0, B.headY, 0); }
    if (H.top) put(head, H.top, M.hair, 0, B.headY, 0);
    const puffs = H.bob ? put(head, H.bob, M.hair, 0, B.headY, 0) : null;
    const LS = 0.02, lagOf = (y) => Math.round(Math.max(0, -0.3 - y) * (hd.lag == null ? 0.1 : hd.lag) / LS), stiffOf = (y, yTip) => (y > -0.5 ? 1 : K.lerp(1, hd.stiff == null ? 0.3 : hd.stiff, K.clamp((-0.5 - y) / Math.max(0.3, -0.5 - yTip))));
    const pieces = H.pieces.map((rows, pi) => { const L = CAST.loft(rows.length, rows[0].pts.length, { caps: pi > 0 }), m = mesh(L.geometry, M.hair), yTip = rows[rows.length - 1].y; m.frustumCulled = false; group.add(m); return { L, rows: rows.map((r) => ({ pts: r.pts, lag: lagOf(r.y), stiff: stiffOf(r.y, yTip) })) }; });
    const NL = Math.max(3, ...pieces.map((p) => p.rows[p.rows.length - 1].lag + 1)), MH = Array.from({ length: NL }, () => new THREE.Matrix4()), YAW = new Float32Array(NL);
    const shadow = put(group, new THREE.CircleGeometry(0.62, 18), M.shadow); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.015;
    if (SC !== 1) rootJ.scale.setScalar(SC);

    // --- posing
    const E = V(), T2 = V(), d1 = V(), d2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), tv = V(), pole = V(), im = new THREE.Matrix4(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
    const rot = (j, a) => j.rotation.set(a[0] * DEG, a[1] * DEG, a[2] * DEG);
    const place = (pl) => { rootJ.position.set(pl[0], pl[1], pl[2]); rootJ.rotation.set(0, (pl[3] || 0) * DEG, 0); };
    const spine = (P) => { hips.position.set(P.hip[0], B.hipY + P.hip[1], P.hip[2]); rot(hips, P.hipR); rot(chest, P.chest); rot(head, P.head); };
    const mouthIn = (out) => out.set(0, B.headY - 0.47, R + 0.17).applyEuler(head.rotation).add(head.position);     // just in front of the mouth, in the space of the chest
    const reach = (S, T, a, b, pl, up, lo) => { bendAt(S, T, a, b, pl, E, T2); d1.copy(E).sub(S).normalize(); up.quaternion.setFromUnitVectors(DOWN, d1); d2.copy(T2).sub(E).normalize().applyQuaternion(q1.copy(up.quaternion).invert()); lo.quaternion.setFromUnitVectors(DOWN, d2); };
    const ZERO = [0, 0, 0, 0];
    const actor = { group, joint: J, def, body: B, materials: M };
    // actor.pose(t, poseAt, placeAt): poseAt(time) -> pose, placeAt(time) -> [x, y, z, yaw degrees] (leave out to stand at the origin)
    actor.pose = (t, poseAt, placeAt) => {
      const plAt = placeAt || (() => ZERO);
      for (let k = NL - 1; k >= 0; k--) {                       // where the head was 0.02 s ago, 0.04 s ago...: the hair hangs from there
        const tau = t - k * LS, P = k ? poseAt(tau) : (actor.now = poseAt(t)), pl = plAt(tau); place(pl); spine(P);
        rootJ.updateMatrix(); hips.updateMatrix(); chest.updateMatrix(); head.updateMatrix();
        MH[k].multiplyMatrices(rootJ.matrix, hips.matrix).multiply(chest.matrix).multiply(head.matrix); YAW[k] = ((pl[3] || 0) + P.hipR[1] + P.chest[1] + P.head[1]) * DEG;
      }
      const P = actor.now;
      // arms: wrist targets in chest space. mic = how much the hand brings what it holds to the mouth
      for (const k of ['L', 'R']) { const A = arms[k], s = k === 'L' ? 1 : -1, w = P['mic' + k] || 0; tv.fromArray(P['hand' + k]); let aim = P['aim' + k];
        if (w > 0) { mouthIn(d2); d1.copy(d2).add(E.set(s * 0.2, -0.33, 0.02)); tv.lerp(d1, w); }
        pole.fromArray(P['elbow' + k]); reach(A.S, tv, B.arm, B.fore, pole, A.up, A.lo);
        d1.fromArray(aim); if (w > 0) { mouthIn(d2); d2.sub(T2).normalize(); d1.normalize().lerp(d2, w); }
        d1.normalize(); q1.copy(A.up.quaternion).multiply(A.lo.quaternion).invert(); A.hand.quaternion.setFromUnitVectors(UP, d1).premultiply(q1); }
      // legs: ankle targets in the character's space, brought into the space of the hips
      hips.updateMatrix(); im.copy(hips.matrix).invert();
      for (const k of ['L', 'R']) { const G = legs[k], s = k === 'L' ? 1 : -1, toe = P['toe' + k], tip = toe[0] * DEG; tv.fromArray(P['foot' + k]);
        tv.x = s * Math.max(s * tv.x, SH[0] + 0.01);                                                              // big shoes: side by side at the closest, never one through the other
        tv.y = Math.max(tv.y, B.ankle * Math.cos(tip) + Math.max((SH[3] + SH[2] * 0.82) * Math.sin(tip), (SH[3] - SH[2] * 0.82) * Math.sin(tip)));   // a tipped shoe stands on its toe or on its heel: it never sinks into the floor
        tv.applyMatrix4(im); pole.fromArray(P['knee' + k]).transformDirection(im); reach(G.S, tv, B.thigh, B.shin, pole, G.th, G.sh); q2.setFromEuler(eul.set(toe[0] * DEG, toe[1] * DEG, 0)); q1.copy(hips.quaternion).multiply(G.th.quaternion).multiply(G.sh.quaternion).invert(); G.ft.quaternion.copy(q1).multiply(q2); }
      // face
      const open = K.clamp(P.mouth), bl = P.blink > 0.5, br0 = K.clamp(P.brow, -1, 1);
      for (const e of eyes) { if (e.arc) continue; e.white.visible = e.pupil.visible = !bl; e.lid.visible = bl; if (e.lash) e.lash[0].visible = !bl; }
      for (const b of brows) { const br = br0 + side(face.brows, b.s); b.o.quaternion.copy(b.o.userData.q); b.o.rotateZ(-b.s * br * 16 * DEG); }
      if (MO.rim) { const h = MO.h * (MO.arc ? 0.3 + 0.7 * open : 0.55 + 0.45 * open); MO.rim.scale.set(MO.w + 0.05, h * 2 + 0.07, 1); MO.rim.position.y = 0.03; MO.teeth.scale.set(MO.w, h * 2, 1); MO.bar.scale.set(MO.w * 0.9, 0.03, 1); MO.bar.position.y = -h * 0.42; MO.bar.visible = !!face.braces;
        if (MO.arc) { const shut = open < 0.22; MO.arc.visible = shut; MO.rim.visible = MO.teeth.visible = !shut; if (shut) MO.bar.visible = false; MO.arc.scale.set(MO.w * 0.78, 0.2, 0.05); MO.arc.position.y = 0.05; } }
      else { const h = Math.max(0.035, MO.h * open), w = MO.w * (1 - 0.18 * open) * (open < 0.08 ? 0.8 : 1); MO.in.scale.set(w, h, 0.05); MO.in.position.y = -h * 0.42;
        MO.teeth.visible = open > 0.3; MO.teeth.scale.set(w * 0.74, h * 0.2, 0.03); MO.teeth.position.y = -h * 0.42 + h * 0.34; MO.tongue.visible = open > 0.45; MO.tongue.scale.set(w * 0.56, h * 0.3, 0.03); MO.tongue.position.y = -h * 0.42 - h * 0.28;
        if (MO.grit) { const grit = open < 0.3; MO.in.visible = !grit; for (const g of MO.grit) { g.visible = grit; g.position.y = -0.01; } MO.grit[0].scale.set(0.39, 0.18, 1); MO.grit[1].scale.set(0.33, 0.12, 1); MO.grit[2].scale.set(0.33, 0.03, 1); } }
      // hair: every row is drawn between two places, by its stiffness: where it would be glued to the head a moment
      // ago, and where it would simply hang from that head. Glued rows whip, hanging rows trail.
      for (const pc of pieces) { for (let r = 0; r < pc.rows.length; r++) { const row = pc.rows[r], m = MH[row.lag], c = Math.cos(YAW[row.lag]), s = Math.sin(YAW[row.lag]), st = row.stiff;
          d2.set(0, B.headY + 0.1, -0.2).applyMatrix4(m);                                                           // the nape: what the hair hangs from
          for (let i = 0; i < row.pts.length; i++) { const p = row.pts[i]; d1.set(p[0], p[1] + B.headY, p[2]).applyMatrix4(m);
            const ox = p[0], oy = p[1] - 0.1, oz = p[2] + 0.2, hx = d2.x + ox * c * SC + oz * s * SC, hy = d2.y + oy * SC, hz = d2.z - ox * s * SC + oz * c * SC;
            pc.L.put(r, i, hx + (d1.x - hx) * st, hy + (d1.y - hy) * st, hz + (d1.z - hz) * st); } }
        pc.L.done(); }
      if (cap && H.wobble) { d1.copy(HC).applyMatrix4(MH[2]); d2.copy(HC).applyMatrix4(MH[0]); d1.sub(d2).multiplyScalar(0.7 / SC); if (SC !== 1) { im.extractRotation(MH[0]); q1.setFromRotationMatrix(im).invert(); } else q1.setFromRotationMatrix(MH[0]).invert(); d1.applyQuaternion(q1); cap.position.set(d1.x, B.headY + d1.y, d1.z); cap.scale.set(1 - d1.y * 0.25, 1 + d1.y * 0.5, 1 - d1.y * 0.25); }
      if (puffs) { d1.copy(HC).applyMatrix4(MH[2]); d2.copy(HC).applyMatrix4(MH[0]); d1.sub(d2).multiplyScalar(0.55 / SC); im.extractRotation(MH[0]); q1.setFromRotationMatrix(im).invert(); d1.applyQuaternion(q1); puffs.position.set(d1.x, B.headY + d1.y, d1.z); }      // the puffs trail a moment behind the head
      shadow.position.x = rootJ.position.x + P.hip[0] * SC; shadow.position.z = rootJ.position.z + P.hip[2] * 0.5 * SC; const sc = SC / (1 + Math.max(0, rootJ.position.y) * 0.5); shadow.scale.set(sc, sc, 1);
      group.updateMatrixWorld(true);
      return actor;
    };
    // actor.at('head' | 'mouth' | 'chest' | 'handL' | 'handR' | 'top' | 'hair' | 'feet', vector) -> that point in world space, right now (for labels and effects).
    // 'top' floats above the head (for a name tag), 'hair' lies ON the head, up front (for a callout line that has to touch the person).
    actor.at = (name, out = V()) => { const P = { head: [head, 0, B.headY, 0], mouth: [head, 0, B.headY - 0.3, R + 0.1], top: [head, 0, B.headY + R + 0.25, 0], hair: [head, 0, B.headY + R * 0.75, R * 0.5], chest: [chest, 0, 0.6, 0.3], handL: [J.handL, 0, 0, 0], handR: [J.handR, 0, 0, 0], feet: [rootJ, 0, 0, 0] }[name]; return out.set(P[1], P[2], P[3]).applyMatrix4(P[0].matrixWorld); };
    actor.pose(0, CAST.REST);
    return actor;
  };

  // ------------------------------------------------------------------ the band
  CAST.WALLITA = {
    augusto: { name: 'AUGUSTO', role: 'VOCAL', id: 100, hair: { kind: 'long', ramp: CAST.RAMP.brown, length: 1.5, wave: 0.07, fringe: { line: [[-62, 4.5], [-55, 7.7], [-50, 10.5], [-40, 16.6], [-30, 20.9], [-20, 24.1], [-10, 27.6], [0, 31.5], [10, 27.6], [20, 24.1], [30, 20.9], [40, 16.6], [50, 10.5], [55, 7.7], [62, 4.5]], part: [0, 2.2, 6] } }, beard: true, septum: true, tattoos: 'sleeves', face: { eyes: 'open', brows: -0.55, mouth: 'scream' }, legs: { cuff: false } },
    davi: { name: 'DAVI', role: 'GUITARRA', id: 110, hair: { kind: 'long', ramp: CAST.RAMP.gold, length: 2.0, wave: 0, lag: 0.085, fringe: { line: [[-62, 9], [-55, 13.7], [-50, 17.9], [-45, 21.1], [-40, 24.2], [-35, 26.2], [-30, 28.5], [-20, 30], [-10, 31.9], [-3, 33.8], [3, 35.5], [10, 30.2], [15, 26.7], [20, 23.3], [30, 19], [40, 16.1], [50, 11.5], [55, 8.1], [62, 5.5]], part: [3, 2.2, 3.5] } }, tattoos: 'forearms', face: { eyes: 'open', lids: 0.36, brows: -0.2, mouth: 'line' }, legs: { hem: 0.265 } },
    raphael: { name: 'RAPHAEL', role: 'BATERIA', id: 120, hair: { kind: 'curls', ramp: CAST.RAMP.curl, count: 64, size: 0.86 }, face: { eyes: 'happy', brows: 0.5, mouth: 'grin', braces: true } },
  };

  // ------------------------------------------------------------------ the audience: four fans, each in a wallita T-shirt
  // No jumpsuits here. Every shirt has the logo in the middle of the chest, about a third of the shirt wide.
  // One more fan = a copy with changes and its own id (8 ids each: go in tens, 170 is the next free one):
  //   CAST.actor(Object.assign({}, CAST.FANS.chinelo, { id: 170, outfit: Object.assign({}, CAST.FANS.chinelo.outfit, { top: { ramp: CAST.RAMP.shirtBlack, logo: { fill: '#6bb90e' } } }) }))
  const GREEN = '#6bb90e', INK = '#090a06', PAPER = '#f4f1e4';
  CAST.FANS = {
    // came straight from the beach: bleached hair, moustache, eyes closed in peace, white shirt, shorts and flip-flops
    chinelo: { name: 'CHINELO', role: 'FÃ', id: 130, skin: CAST.RAMP.skinBrown, girth: 1.08, limb: 1.05, hair: { kind: 'short', ramp: CAST.RAMP.platinum, thick: 0.06, burn: -16, side: -2, nape: -34, quiff: 1, line: [[-60, 16], [-52, 24], [-40, 29], [-20, 32], [0, 33], [20, 32], [40, 29], [52, 24], [60, 16]] },
      moustache: CAST.RAMP.beard, face: { eyes: 'shut', brows: 0.12, browSize: [0.3, 0.1], browColor: '#1e0f0a', browUp: 3, mouth: 'smile' },
      outfit: { top: { ramp: CAST.RAMP.shirtWhite, hem: -0.11, logo: { fill: GREEN, line: INK } }, bottom: { kind: 'shorts', ramp: CAST.RAMP.khaki, length: 0.44, width: 1.04 }, feet: { kind: 'flipflops', sole: CAST.RAMP.sole, strap: CAST.RAMP.green.slice(1, 5) } } },
    // green bob with a short fringe, lashes, a raised eyebrow, a smirk, washed black shirt, cargo trousers and the studded bracelet
    pulseira: { name: 'PULSEIRA', role: 'FÃ', id: 140, skin: CAST.RAMP.skinPale, scale: 0.95, girth: 0.93, limb: 0.92, hair: { kind: 'long', ramp: CAST.RAMP.hairGreen, length: 0.66, choppy: 0.13, open: 62, lag: 0.05, stiff: 0.8, fringe: { line: [[-62, 12], [-54, 18], [-44, 21.5], [-25, 22.5], [0, 23], [25, 22.5], [44, 21.5], [54, 18], [62, 12]], part: false, lift: 0.1 } },
      septum: true, face: { eyes: 'open', lashes: true, brows: [-0.1, -0.45], browSize: [0.25, 0.055], browColor: '#17300a', browUp: [3.5, 0], mouth: 'line', mouthW: 0.26, mouthRoll: 10 },
      outfit: { top: { ramp: CAST.RAMP.shirtGrey, logo: { fill: GREEN, line: INK } }, bottom: { kind: 'trousers', ramp: CAST.RAMP.greyCloth, width: 1.14, pockets: true }, feet: {}, wrist: { side: 'L', studs: true } } },
    // lives in the pit: mohawk, eyebrows down, teeth clenched, tattoos, black shirt with the logo in white, long shorts and striped socks
    moicano: { name: 'MOICANO', role: 'FÃ', id: 150, scale: 1.05, girth: 1.07, limb: 1.08, hair: { kind: 'short', ramp: CAST.RAMP.hairBlack, thick: 0.02, stubble: 0.3, burn: -8, side: 2, nape: -26, crest: { height: 0.27, width: 0.16, spikes: 6 } },
      tattoos: 'sleeves', face: { eyes: 'open', brows: -0.85, browSize: [0.3, 0.11], browColor: '#0a090c', mouth: 'teeth' },
      outfit: { top: { ramp: CAST.RAMP.shirtBlack, logo: { fill: PAPER, line: INK } }, bottom: { kind: 'shorts', ramp: CAST.RAMP.suit, length: 0.47, width: 1.06 }, feet: { sock: { ramp: CAST.RAMP.sole, height: 0.3, stripe: GREEN } } } },
    // cannot believe she is here: two puffs of curls, eyes wide, one eyebrow up, a big grin, green shirt with the logo in black, slim trousers and white high tops
    coques: { name: 'COQUES', role: 'FÃ', id: 160, skin: CAST.RAMP.skinDark, scale: 0.92, girth: 0.95, limb: 0.94, hair: { kind: 'short', ramp: CAST.RAMP.curl, thick: 0.045, side: 0, nape: -28, puffs: { size: 0.36 }, line: [[-62, 8], [-52, 19], [-38, 27], [-18, 31], [0, 32], [18, 31], [38, 27], [52, 19], [62, 8]] },
      face: { eyes: 'open', eyeSize: 1.12, pupil: 0.8, lashes: true, brows: [0.55, 0.3], browUp: [5, 1.5], browSize: [0.25, 0.065], mouth: 'grin' },
      outfit: { top: { ramp: CAST.RAMP.shirtGreen, logo: { fill: INK, line: false } }, bottom: { kind: 'trousers', ramp: CAST.RAMP.shirtBlack, width: 0.84 }, feet: { shoe: CAST.RAMP.sole, sole: ['#5b5f5c', '#8a8e88', '#b4b8ae'], high: true } } },
  };

  // ------------------------------------------------------------------ motions: (time in seconds, options) -> pose
  // Pure functions of time: no state, no random numbers. Cross-fade two of them with CAST.mix. Give them a time
  // that runs slower (t * 0.1) and you get slow motion; the hair follows by itself.
  const TAU = Math.PI * 2, frac = (x) => x - Math.floor(x), blink = (t) => (frac(t / 3.4) < 0.038 ? 1 : 0), R0 = CAST.REST;
  CAST.clip = {};
  // standing, breathing, looking around. { seed } makes two people breathe out of step
  CAST.clip.idle = (t, o = {}) => { const p = R0(), k = o.seed || 0, br = Math.sin(t * TAU / 3.2 + k), sw = Math.sin(t * TAU / 5.3 + k * 2);
    p.hip = [0.025 * sw, 0.014 * br - 0.012, 0]; p.hipR = [0, 2 * sw, 1.2 * sw]; p.chest = [1.5 * br, -3 * sw, -1.5 * sw]; p.head = [-1.5 * br + 2 * Math.sin(t * 1.9 + k), 5 * Math.sin(t * 0.83 + k), 1.5 * sw];
    p.handL[1] += 0.012 * br; p.handR[1] += 0.012 * br; p.blink = blink(t + k * 1.7); return p; };
  // walking on the spot: move the actor yourself by pose.travel along its heading (placeAt). { step: seconds per step, len: step length, lift }
  CAST.clip.walk = (t, o = {}) => { const p = R0(), T = (o.step || 0.5) * 2, S = o.len == null ? 0.5 : o.len, lift = o.lift || 0.16, ph = frac(t / T), c = Math.cos(TAU * ph);
    const foot = (x) => { if (x < 0.5) return [S / 2 - S * x * 2, 0, 0]; const u = (x - 0.5) * 2, e = u * u * (3 - 2 * u); return [-S / 2 + S * e, lift * Math.sin(Math.PI * u), 26 * Math.sin(TAU * u)]; };   // on the ground going back, then through the air
    const L = foot(ph), Rf = foot(frac(ph + 0.5));
    p.footL = [0.2, 0.2 + L[1], L[0]]; p.toeL = [L[2], 7]; p.footR = [-0.2, 0.2 + Rf[1], Rf[0]]; p.toeR = [Rf[2], -7];
    p.hip = [0.04 * Math.sin(TAU * ph), -0.05 - 0.03 * Math.cos(2 * TAU * ph), 0]; p.hipR = [3, -7 * c, 2 * Math.sin(TAU * ph)]; p.chest = [4, 12 * c, -2 * Math.sin(TAU * ph)]; p.head = [-3 + 2 * Math.sin(2 * TAU * ph), -5 * c, 0];
    p.handL = [0.7, 0.04 + 0.06 * c * c, 0.08 - 0.3 * c]; p.handR = [-0.7, 0.04 + 0.06 * c * c, 0.08 + 0.3 * c]; p.blink = blink(t); p.travel = 2 * S * t / T; return p; };
  // headbang: the head is all the way DOWN exactly on the beat, comes up slowly and whips down again. { beat: seconds per bang, amp: degrees }
  CAST.clip.bang = (t, o = {}) => { const p = R0(), T = o.beat || 0.5, x = frac(t / T), A = o.amp == null ? 38 : o.amp;
    const d = 0.5 + 0.5 * (x < 0.7 ? Math.cos(Math.PI * x / 0.7) : -Math.cos(Math.PI * (x - 0.7) / 0.3));
    p.head = [A * (d - 0.2), 0, 0]; p.chest = [A * 0.45 * d - 3, 0, 0]; p.hip = [0, -0.1 * d - 0.03, -0.06 * d]; p.hipR = [A * 0.12 * d, 0, 0];
    p.footL = [0.34, 0.2, 0.08]; p.footR = [-0.34, 0.2, -0.05]; p.toeL = [0, 18]; p.toeR = [0, -18]; p.brow = -0.5; p.mouth = 0.15 + 0.25 * d; return p; };
  // the scream. u = seconds since it starts (negative while the lungs fill). { len: how long it lasts, hand: 'R' | 'L' holds the microphone }
  CAST.clip.scream = (u, o = {}) => { const p = R0(), len = o.len || 1.5, mh = o.hand || 'R', fh = mh === 'R' ? 'L' : 'R', s = mh === 'R' ? -1 : 1;
    const wind = K.smooth(-0.55, -0.14, u) * (1 - K.smooth(-0.07, 0.05, u)), out = K.smooth(-0.05, 0.07, u) * (1 - K.smooth(len, len + 0.4, u));
    const tr = out * (0.6 * Math.sin(u * 83) + 0.4 * Math.sin(u * 57 + 1)), tr2 = out * Math.sin(u * 71 + 2);
    p.hip = [0, -0.05 * wind - 0.2 * out, -0.1 * wind + 0.1 * out]; p.hipR = [-4 * wind + 9 * out, 0, 0]; p.chest = [-14 * wind + 15 * out, 0, 1.2 * tr2]; p.head = [-22 * wind - 13 * out + 1.6 * tr, 2.5 * tr2, 2.2 * tr];
    p.footL = [0.26 + 0.2 * out, 0.2, 0.02 + 0.2 * out]; p.footR = [-0.26 - 0.2 * out, 0.2, 0.02 - 0.16 * out]; p.toeL = [0, 12 + 22 * out]; p.toeR = [0, -12 - 22 * out]; p.kneeL = [0.6, 0, 1]; p.kneeR = [-0.6, 0, 1];
    p['hand' + mh] = [s * 0.34, 0.5 - 0.12 * wind, 0.5]; p['elbow' + mh] = [s, -0.4, -0.4]; p['aim' + mh] = [-s * 0.25, 0.85, 0.3]; p['mic' + mh] = K.smooth(-0.2, 0.02, u) * (1 - K.smooth(len + 0.1, len + 0.5, u));
    p['hand' + fh] = [-s * (0.7 + 0.22 * out), 0.02 + 0.5 * out + 0.03 * tr, 0.08 + 0.3 * out - 0.2 * wind]; p['elbow' + fh] = [-s, -0.2, -0.6]; p['aim' + fh] = [-s * 0.4 * out, -1 + 1.9 * out, 0.25];
    p.mouth = out; p.brow = -out + 0.5 * wind; return p; };
  // the audience jumps: both feet land ON the beat, a fist goes up at the top of every jump. { beat: seconds per jump, height, arm: 'L' | 'R' | 'LR' (which fist), seed }
  CAST.clip.cheer = (t, o = {}) => { const p = R0(), T = o.beat || 0.5, x = frac(t / T), hgt = o.height == null ? 0.42 : o.height, arm = o.arm || 'R', k = o.seed || 0;
    const air = K.clamp((x - 0.14) / 0.72), up = hgt * 4 * air * (1 - air), land = Math.exp(-x * 9) + Math.exp(-(1 - x) * 16), fly = up / hgt, sway = Math.sin(t / T * Math.PI * 0.5 + k);
    p.hip = [0.03 * sway, up - 0.17 * land, 0.02]; p.hipR = [6 * land - 3 * fly, 3 * sway, 0]; p.chest = [9 * land - 5 * fly, -4 * sway, 1.5 * sway]; p.head = [10 * land - 9 * fly, 4 * sway, 0];
    p.footL = [0.3, 0.2 + up, 0.04]; p.footR = [-0.3, 0.2 + up, -0.02]; p.toeL = [28 * fly, 14]; p.toeR = [28 * fly, -14]; p.kneeL = [0.45, 0, 1]; p.kneeR = [-0.45, 0, 1];
    for (const [h, s] of [['L', 1], ['R', -1]]) { if (arm.indexOf(h) >= 0) { p['hand' + h] = [s * (0.95 + 0.1 * fly), 1.18 + 0.38 * fly, 0.12 + 0.1 * land]; p['elbow' + h] = [s, -0.3, -0.5]; p['aim' + h] = [s * 0.25, 1, 0.1]; }      // the fist: up and OUT, the head is too big to pass straight above it
      else { p['hand' + h] = [s * 0.62, 0.42 + 0.14 * fly, 0.34]; p['elbow' + h] = [s, -0.5, -0.6]; p['aim' + h] = [-s * 0.2, 0.7, 0.6]; } }
    p.mouth = 0.25 + 0.6 * fly; p.brow = 0.3 * fly; p.blink = blink(t + k * 1.3); return p; };
  // holding the microphone at the chest (mix it under other motions). { hand }
  CAST.clip.hold = (t, o = {}) => { const p = CAST.clip.idle(t, o), mh = o.hand || 'R', s = mh === 'R' ? -1 : 1; p['hand' + mh] = [s * 0.36, 0.42, 0.48]; p['elbow' + mh] = [s, -0.4, -0.4]; p['aim' + mh] = [-s * 0.25, 0.85, 0.3]; return p; };

  // --- guitar. It hangs on the chest; CAST.GTR is where, and gtr() turns a point of the guitar into a wrist target
  CAST.GTR = { pos: [-0.16, 0.34, 0.37], rot: [0, -10, 22], scale: 1.28 };
  const _ge = new THREE.Euler(0, 0, 0, 'YXZ'), _gv = V();
  const gtr = (x, y, z, tilt = 0) => { _ge.set(0, CAST.GTR.rot[1] * DEG, (CAST.GTR.rot[2] + tilt) * DEG); _gv.set(x, y, z).multiplyScalar(CAST.GTR.scale).applyEuler(_ge); return [_gv.x + CAST.GTR.pos[0], _gv.y + CAST.GTR.pos[1], _gv.z + CAST.GTR.pos[2]]; };
  // CAST.wear(guitar, pose): call after actor.pose, so the guitar follows the pose (pose.prop[2] = how far the neck is lifted, degrees)
  CAST.wear = (g, P) => { g.position.fromArray(CAST.GTR.pos); g.scale.setScalar(CAST.GTR.scale); g.rotation.order = 'YXZ'; g.rotation.set(0, CAST.GTR.rot[1] * DEG, (CAST.GTR.rot[2] + (P.prop ? P.prop[2] : 0)) * DEG); return g; };
  // strumming. { beat: seconds per beat, per: strokes per beat (1 = chugs, down only; 2 = down-up), amp }
  CAST.clip.strum = (t, o = {}) => { const p = R0(), T = o.beat || 0.5, per = o.per || 2, x = t / T * per, n = Math.floor(t / T / 2);
    const xf = frac(x), sw = per === 1 ? (xf < 0.18 ? -Math.cos(Math.PI * xf / 0.18) : Math.cos(Math.PI * (xf - 0.18) / 0.82)) : -Math.cos(Math.PI * x + Math.PI);   // +1 below the strings, -1 above: it crosses them on the beat, going down
    const tilt = 5 * Math.sin(t / T * Math.PI * 0.5), amp = o.amp == null ? 0.13 : o.amp;
    const FR = [0.7, 0.52, 0.8, 0.6], fr = FR[((n % 4) + 4) % 4], f0 = FR[(((n - 1) % 4) + 4) % 4], fx = K.lerp(f0, fr, K.smooth(0, 0.09, t - n * T * 2));        // the left hand jumps to a new fret every two beats
    p.prop = [0, 0, tilt]; p.handR = gtr(0.03 + 0.02 * sw, 0.06 - amp * sw, 0.17, tilt); p.elbowR = [-1, 0.1, -0.5]; p.aimR = [0.35, -0.9, 0.3];
    p.handL = gtr(fx, -0.1, 0.07, tilt); p.elbowL = [0.4, -1, -0.1]; p.aimL = [-0.5, 0.5, 0.7];
    p.footL = [0.36, 0.2, 0.1]; p.footR = [-0.36, 0.2, -0.04]; p.toeL = [0, 20]; p.toeR = [0, -20]; p.hip = [0, -0.05, 0]; p.chest = [3, -5, 0]; p.head = [4, 8, 0]; p.blink = blink(t + 1); return p; };

  // --- drums. The kit stands around the drummer (same parent, same place); its pads say where the sticks land.
  // CAST.toChest(pose, [x, y, z], true for a direction): a point of the CHARACTER's space as a wrist target in chest space
  const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e2 = new THREE.Euler(0, 0, 0, 'YXZ'), _one = V(1, 1, 1), _tv = V();
  CAST.toChest = (P, pt, dir, body = CAST.BODY) => { _m1.compose(_tv.set(P.hip[0], body.hipY + P.hip[1], P.hip[2]), _q.setFromEuler(_e2.set(P.hipR[0] * DEG, P.hipR[1] * DEG, P.hipR[2] * DEG)), _one);
    _m2.compose(_tv.set(0, body.chestY, 0), _q.setFromEuler(_e2.set(P.chest[0] * DEG, P.chest[1] * DEG, P.chest[2] * DEG)), _one); _m1.multiply(_m2).invert(); _tv.set(pt[0], pt[1], pt[2]); if (dir) _tv.transformDirection(_m1); else _tv.applyMatrix4(_m1); return [_tv.x, _tv.y, _tv.z]; };
  // one arm of a drummer at time t: hits = [[time, 'pad'], ...] in order. The stick goes up before each hit, whips down in 4 frames and bounces
  const stroke = (t, hits, pads, s) => { let i = -1; while (i + 1 < hits.length && hits[i + 1][0] <= t) i++;
    const prev = i >= 0 ? hits[i] : null, next = i + 1 < hits.length ? hits[i + 1] : null, a = pads[(prev || next)[1]], b = pads[(next || prev)[1]];
    const u = prev && next ? K.smooth(prev[0] + 0.03, Math.max(prev[0] + 0.05, next[0] - 0.07), t) : next ? 1 : 0;
    const dn = next ? next[0] - t : 9, dp = prev ? t - prev[0] : 9, up = Math.max(0.3 * K.smooth(0, 0.07, dp), dn < 0.07 ? Math.pow(dn / 0.07, 0.8) : 1 - 0.7 * K.smooth(0.07, 0.34, dn));
    const tip = [K.lerp(a.p[0], b.p[0], u), K.lerp(a.p[1], b.p[1], u), K.lerp(a.p[2], b.p[2], u)], e0 = K.lerp(a.e, b.e, u) * DEG, e = e0 + 68 * DEG * up;
    let hx = (tip[0] - s * 0.58) * 0.55, hz = Math.max(0.25, tip[2] - 0.05); const hl = Math.hypot(hx, hz); hx /= hl; hz /= hl;
    const LEN = 0.52, hand = [tip[0] - hx * Math.cos(e0) * LEN, tip[1] - Math.sin(e0) * LEN + 0.24 * up, tip[2] - hz * Math.cos(e0) * LEN - 0.06 * up];
    return { hand, aim: [hx * Math.cos(e), Math.sin(e), hz * Math.cos(e)], up, since: dp }; };
  // drumming, seated. { pads: kit.userData.pads, hits: { L: [[time, 'snare'], ...], R: [...], kick: [time, ...] }, beat }
  CAST.clip.drum = (t, o = {}) => { const p = R0(), T = o.beat || 0.5, x = frac(t / T), bob = Math.exp(-x * 5) * K.smooth(0, 0.06, x), H = o.hits || { L: [], R: [], kick: [] };
    p.hip = [0, -0.27 - 0.03 * bob, 0]; p.hipR = [-4, 0, 0]; p.chest = [9 + 6 * bob, 5 * Math.sin(t / T * Math.PI * 0.5), 0]; p.head = [-6 + 12 * bob, 9 * Math.sin(t / T * Math.PI * 0.5 + 0.6), 4 * Math.sin(t / T * Math.PI)];
    let kd = 9; for (const k of H.kick || []) if (k <= t) kd = t - k; const kick = Math.exp(-kd * 14) * K.smooth(0, 0.03, kd);
    p.footL = [0.5, 0.2, 0.36]; p.footR = [-0.27, 0.2 + 0.05 * kick, 0.45]; p.toeL = [0, 26]; p.toeR = [-16 * kick, -8]; p.kneeL = [0.8, 0, 1]; p.kneeR = [-0.5, 0, 1];
    for (const k of ['L', 'R']) { const hs = H[k]; if (!hs || !hs.length || !o.pads) { p['hand' + k] = [k === 'L' ? 0.5 : -0.5, 0.3, 0.45]; continue; }
      const st = stroke(t, hs, o.pads, k === 'L' ? 1 : -1); p['hand' + k] = CAST.toChest(p, st.hand, false, o.body); p['aim' + k] = CAST.toChest(p, st.aim, true, o.body); p['elbow' + k] = [k === 'L' ? 0.9 : -0.9, -0.5, -0.5]; }
    p.mouth = 0.75 + 0.25 * bob; p.brow = 0.4; return p; };
  // CAST.hits(beat seconds, from beat, to beat, pattern): pattern = { R: [['ride', 0], ['ride', 0.5]], L: [['snare', 1]], kick: [0, 2.5], every: 2 }
  // -> offsets in beats inside a bar of `every` beats, repeated from..to. Returns { L, R, kick } for CAST.clip.drum
  CAST.hits = (bt, from, to, pat) => { const out = { L: [], R: [], kick: [] }, ev = pat.every || 1; for (let n = from; n < to; n += ev) { for (const k of ['L', 'R']) for (const h of pat[k] || []) if (n + h[1] < to) out[k].push([(n + h[1]) * bt, h[0]]); for (const h of pat.kick || []) if (n + h < to) out.kick.push((n + h) * bt); }
    out.L.sort((a, b) => a[0] - b[0]); out.R.sort((a, b) => a[0] - b[0]); out.kick.sort((a, b) => a - b); return out; };

  // ------------------------------------------------------------------ props (all about the size of the actors)
  const RM = CAST.RAMP;
  // CAST.mic(): hand microphone. actor.joint.handR.add(mic): it points where the hand aims. mic.userData.tail = where the cable leaves,
  // mic.userData.head = the grille (its material's uniforms.level lights it up)
  CAST.mic = (o = {}) => { const g = new THREE.Group(), id = o.id || 90, add = (geo, m, y) => { const x = mesh(geo, m); x.position.y = y; g.add(x); return x; };
    add(new THREE.CylinderGeometry(0.062, 0.046, 0.44, 10), PX.mat(RM.black.slice(0, 4), { id, level: 0.08 }), 0.08); add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), PX.mat(RM.green.slice(1, 5), { id }), 0.3);
    g.userData.head = add(new THREE.SphereGeometry(0.13, 12, 8), PX.mat(RM.steel, { id: id + 1, spec: 0.22 }), 0.4); g.userData.tail = V(0, -0.14, 0); g.userData.tip = V(0, 0.53, 0); return g; };
  // CAST.stick(): a drum stick. actor.joint.handL.add(stick): the hand's aim is the direction it points
  CAST.stick = (o = {}) => { const g = new THREE.Group(), s = mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.66, 6), PX.mat(RM.stick, { id: o.id || 92, level: 0.15 })); s.position.y = 0.21; g.add(s); return g; };
  // CAST.guitar(): Davi's black offset. actor.joint.chest.add(guitar), then CAST.wear(guitar, pose) after every actor.pose
  CAST.guitar = (o = {}) => { const g = new THREE.Group(), id = o.id || 80, put = (geo, m, x, y, z) => { const q = mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
    const black = PX.mat(RM.black, { id, gain: 0.78, spec: 0.16, shine: 30 }), dark = PX.mat(RM.black.slice(0, 4), { id, level: 0.2 }), chrome = PX.mat(RM.steel, { id, spec: 0.3, noLine: true }), wood = PX.mat(RM.wood, { id: id + 1 });
    const sh = new THREE.Shape(), P = [[0.42, 0.1], [0.5, 0.3], [0.28, 0.37], [0.02, 0.28], [-0.28, 0.34], [-0.5, 0.21], [-0.57, -0.02], [-0.47, -0.28], [-0.2, -0.39], [0.06, -0.31], [0.22, -0.33], [0.41, -0.27], [0.35, -0.12], [0.42, -0.1]];
    sh.moveTo(P[0][0], P[0][1]); sh.splineThru(P.slice(1).map((q) => new THREE.Vector2(q[0], q[1]))); sh.closePath();
    put(new THREE.ExtrudeGeometry(sh, { depth: 0.11, bevelEnabled: false, curveSegments: 6 }), black, 0, 0, -0.055);                                   // the offset body
    put(new THREE.BoxGeometry(0.98, 0.115, 0.07), black, 0.86, 0, 0.02); put(new THREE.BoxGeometry(0.96, 0.1, 0.025), wood, 0.86, 0, 0.066);          // neck and rosewood board
    const hs = put(new THREE.BoxGeometry(0.4, 0.18, 0.05), black, 1.52, 0.03, 0.0); hs.rotation.z = 0.12;                                              // headstock, six in line
    for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(0.028, 6, 4), chrome, 1.37 + i * 0.06, 0.13 + i * 0.007, 0.01);
    for (const x of [0.52, 0.72, 0.92, 1.1]) put(new THREE.BoxGeometry(0.03, 0.03, 0.01), PX.flat(RM.white, { noLine: true }), x, 0, 0.08);
    put(new THREE.BoxGeometry(0.1, 0.22, 0.03), dark, 0.2, 0, 0.065); put(new THREE.BoxGeometry(0.1, 0.22, 0.03), dark, -0.04, 0, 0.065); put(new THREE.BoxGeometry(0.05, 0.25, 0.035), chrome, -0.24, 0, 0.065);   // two humbuckers, bridge
    put(new THREE.BoxGeometry(1.6, 0.03, 0.012), PX.flat('#9aa5a0', { noLine: true }), 0.56, 0, 0.09);                                                // the strings, as one line
    for (const q of [[-0.3, -0.2], [-0.16, -0.26]]) put(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8).rotateX(Math.PI / 2), chrome, q[0], q[1], 0.065);
    return g; };
  // CAST.drums(): a small black kit around the origin; the drummer sits AT the origin facing +Z (hips 0.27 lower than standing).
  // kit.userData.pads = where the sticks land; kit.play(t, hits) shakes the cymbals and the kick head (pure function of t)
  CAST.drums = (o = {}) => { const g = new THREE.Group(), id = o.id || 70, parts = {};
    const shell = PX.mat(RM.black, { id, gain: 0.78, spec: 0.12 }), hoop = PX.mat(RM.steel, { id, spec: 0.25 }), skin = PX.mat(['#8a8674', '#bdb69b', '#e2dcc4', '#f4f1e4'], { id: id + 1 }), brass = PX.mat(RM.brass, { id: id + 2, spec: 0.3, side: THREE.DoubleSide }), chrome = PX.mat(RM.steel, { id: id + 3 }), pad = PX.mat(RM.suit, { id: id + 3 });
    const drum = (name, r, h, x, y, z, rx = 0, rz = 0) => { const d = new THREE.Group(); d.position.set(x, y, z); d.rotation.set(rx, 0, rz);
      d.add(mesh(new THREE.CylinderGeometry(r, r, h, 20), shell)); for (const s of [1, -1]) { const hp = mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.05, 20), hoop); hp.position.y = s * (h / 2 - 0.01); d.add(hp); }
      const top = mesh(new THREE.CylinderGeometry(r - 0.02, r - 0.02, 0.03, 20), skin); top.position.y = h / 2 + 0.012; d.add(top); g.add(d); parts[name] = d; return d; };
    const kick = drum('kick', 0.62, 0.7, 0, 0.66, 1.05, Math.PI / 2);                                       // lying down: its head faces the audience
    drum('snare', 0.3, 0.18, 0.3, 0.98, 0.62); drum('tom', 0.26, 0.24, 0.02, 1.5, 1.08, 0.42); drum('floor', 0.35, 0.5, -0.8, 0.77, 0.55);
    const cym = (name, r, x, y, z, rx, rz) => { const c = new THREE.Group(), m = mesh(PX.lathe([[0, 0.07], [0.1 * r, 0.06], [0.2 * r, 0.02], [r, -0.03], [r, -0.045], [0.2 * r, 0.0], [0, 0.04]], 20), brass); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); c.userData.rest = [rx, rz]; c.add(m); g.add(c); parts[name] = c;
      const st = mesh(new THREE.CylinderGeometry(0.025, 0.025, y, 6), chrome); st.position.set(x, y / 2, z); g.add(st); return c; };
    cym('hat', 0.3, 0.92, 1.28, 0.78, 0.06, 0); cym('crash', 0.42, 0.86, 1.98, 1.3, 0.3, 0.2); cym('ride', 0.46, -0.98, 1.62, 1.28, 0.34, -0.2);
    const hat2 = mesh(PX.lathe([[0, -0.07], [0.03, -0.06], [0.06, -0.02], [0.3, 0.03], [0.3, 0.045], [0.06, 0.0], [0, -0.04]], 20), brass); hat2.position.set(0.92, 1.23, 0.78); g.add(hat2);
    const leg = (x, y, z, len, rx = 0, rz = 0) => { const l = mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 6), chrome); l.position.set(x, y, z); l.rotation.set(rx, 0, rz); g.add(l); };
    leg(0.3, 0.45, 0.62, 0.9); leg(-0.56, 0.27, 0.36, 0.56, 0, 0.2); leg(-1.04, 0.27, 0.36, 0.56, 0, -0.2); leg(-0.8, 0.27, 0.84, 0.56, 0.2, 0); leg(0.02, 1.3, 1.08, 0.3);
    const stool = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 16), pad); stool.position.set(0, 0.58, -0.02); g.add(stool); leg(0, 0.26, -0.02, 0.52);
    const front = mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.02, 24).rotateX(Math.PI / 2), skin); front.position.set(0, 0.66, 1.415); g.add(front); parts.front = front;
    if (o.logo) { const lg = mesh(new THREE.PlaneGeometry(o.logo.userData.w * (o.logoScale || 0.02), o.logo.userData.h * (o.logoScale || 0.02)), PX.tex(o.logo, { id: id + 1 })); lg.position.set(0, 0, 0.016); front.add(lg); }   // glued to the head: it jumps with every kick
    g.userData.pads = { snare: { p: [0.3, 1.09, 0.6], e: -36 }, hat: { p: [0.9, 1.32, 0.72], e: -24 }, tom: { p: [0.02, 1.6, 0.98], e: -20 }, floor: { p: [-0.8, 1.04, 0.52], e: -38 }, crash: { p: [0.76, 1.97, 1.08], e: -4 }, ride: { p: [-0.86, 1.62, 1.04], e: -10 } };
    g.userData.parts = parts;
    // kit.play(t, hits): cymbals rock after each hit, the front head of the kick jumps
    g.play = (t, H) => { const since = (name) => { let d = 9; for (const k of ['L', 'R']) for (const h of (H && H[k]) || []) if (h[1] === name && h[0] <= t) d = Math.min(d, t - h[0]); return d; };
      for (const n of ['crash', 'ride', 'hat']) { const c = parts[n], d = since(n), w = Math.exp(-d * 3.2) * Math.sin(d * 26) * (n === 'hat' ? 0.05 : 0.2) * K.smooth(0, 0.02, d); c.rotation.x = c.userData.rest[0] + w; c.rotation.z = c.userData.rest[1] + w * 0.5; }
      let kd = 9; for (const k of (H && H.kick) || []) if (k <= t) kd = t - k; const kk = Math.exp(-kd * 16) * K.smooth(0, 0.02, kd); front.position.z = 1.415 + 0.05 * kk; front.scale.set(1 + 0.03 * kk, 1 + 0.03 * kk, 1); };
    return g; };

  // ------------------------------------------------------------------ the official wallita logo, reduced to pixels (0 = nothing, 1 = outline, 2 = fill)
  // 36, 48 and 64 are reductions of the artwork. 13 to 29 are redrawn by hand for a T-shirt (the print on a chest is only 12 to 30 pixels wide):
  // the same horns, body and claws, mirrored, one pixel thick, with a line of one pixel around them.
  const LOGO = {
    13: { w: 13, h: 12, px: '001010001010001212101212100121210121210122121112122101212121212100122212122210012222222221000121222121000012121212100000121212100000001121100000000001000000' },
    15: { w: 15, h: 14, px: '001001000100100012112101211210012112101211210012112111211210122122121221221012222121222210012222121222210001222222222100001212121212100001212121212100000121121121000000121121121000000010121010000000000010000000' },
    17: { w: 17, h: 16, px: '00100010001000100012101210121012100121012101210121001211210001211210012112101012112101221121121121122101221221212212210012222212122222100012222121222210000122122222122100001211212121121000012121121121210000012121212121000000121112111210000000121121121000000000100100100000' },
    21: { w: 21, h: 20, px: '000100010000010001000001210121000121012100001210121000121012100001210121000121012100011211221000122112110121211211010112112121012211212121212112210012221212121212122210012222222121222222210001222222121222222100001222222121222222100001212122121221212100001212121222121212100000121212121212121000000121212121212121000000121121121121121000000012110121011210000000012100121001210000000001210121012100000000000100010001000000' },
    25: { w: 25, h: 24, px: '000100000100000100000100000121000121000121000121000012100121000001210012100001210012100000121001210000121001210000012100121000111210121000001210121110122121122110101122112122101212112212121212211212100122211221212121221122210001222122211211222122210000122222221121122222221000012222222112112222222100001222222211211222222210000012122122121221221210000001212112222222112121000000121211212221211212100000012121121121121121210000001221212112112121221000000012121121212112121000000001211212121212112100000000012110112110112100000000001221001210012210000000000012100121001210000000000000100001000010000000' },
    29: { w: 29, h: 27, px: '000100000010000000100000010000012100001210000012100001210000122100012100000121000122100000121001221000001221001210000001210012100000001210012100000012100121000000012100121000011121001211001001121001211101221210122121121121221012122101212211221211211212211221210001222112212112112122112221000012221122121121121221122210000122222222211211222222222100001222222222112112222222221000012222221221121122122222210000012222212211211221222221000000122222122212122212222210000000121211212222212112121000000001212112212221221121210000000012121122112112211212100000000121121121121121121121000000001221211211211211212210000000001211212212122121121000000000012112111121111211210000000000012110001210001121000000000000122100012100012210000000000000121000121000121000000000000000100000100000100000000' },
    36: { w: 36, h: 34, px: '000100000000110000000011000000001000000110000000200000000002000000011000000120000001200000000002100000021000000120000002200000000001100000021000000120000002100000000001200000021000000121000012100000000001200000121000000021000012000000000000210000120000000022000022000000000000220000220000110022000122010000000000220000220011122022000122011001100110220000220221012122100122022002200210220001211210002222100222122002200210221001222200001222201222122002200220121002222100001222211222121002200220122012222100001222222222221002200121122112222000000222222222221002200122222222222000000222222212221002200122222222222000000122222212220002200021022222221000000022122212221002200122022221220000000022122212222102201222022221220000000012122101222212222222002221210000000012112101220222221022001211200000000002112100220022220022002201200000000002202200220012210121002202200000000001201200121002200121012102100000000001200210021002200120012002100000000000210220012002200210021012000000000000210021002002101100120022000000000000120012001002100100210021000000000000021001000002100000100120000000000000012000000001100000000210000000000000002100000002100000002100000000000000000110000001100000011000000000000000000010000001000000010000000000' },
    48: { w: 48, h: 45, px: '000010000000000011000000000000110000000000010000000011000000000011000000000000120000000000110000000012100000000121000000000000121000000000210000000012100000000120000000000000021000000001210000000012100000000220000000000000022000000001210000000012100000001210000000000000012000000001210000000002200000001210000000000000012100000002210000000002210000001210000000000000012100000012200000000002210000002200000000000000002200000012200000000001210000012200000000000000002210000012100000000001210000022200000000000000002210000012100000111001220000022200100001100001002210000022100111122101220000122201200002100012002220000022101221002211221000122201210002200012102220000122112200001220221000122211220002200022101220000122122100000221222001222211210002200011101220000222122100000221222101222211210002200012101221001222122000000122222101222212210002200012200221001222221000000122222212222222210002200012200222002222221000000122222212222222210002200012211222212222220000000022222222222222200012200012222222222222220000000022212222222222200012200012222222222222220000000022222222221222200012200002211122222122220000000012221222221222200012200002210122222122210000000002221222210222200012200002210122221122200000000001221122220222211012200122210122221122100000000000221122210122222112211222220022221122000000000000121122100122112212222211220012221121000000000000121122100122101222222101220001220221000000000000121022100122100222221002220002210221000000000000122012200022200122220002210002210221000000000000022002210012200012210002210012200220000000000000012101210012200012200012210012101210000000000000012101220002210012200012100022001210000000000000012100121001210012200012100121001210000000000000002200121000220002200021000221002200000000000000001210012100021002100120001210012100000000000000001210002100011002200110001200012100000000000000000220001100000002100000001100022000000000000000000121000000000002100000000000121000000000000000000022000000000002100000000000210000000000000000000002100000000002100000000002210000000000000000000001210000000001100000000012100000000000000000000000111000000001100000000111000000000000000000000000001000000001100000000000000000000000' },
    64: { w: 64, h: 60, px: '000000000000000000000011000000000000000011000000000000000000000000000111000000000000012110000000000000001210000000000000111000000000001210000000000001210000000000000000121000000000000012100000000000121000000000001210000000000000000001210000000000012100000000000012100000000000121000000000000000000121000000000001210000000000001210000000000012100000000000000000012100000000000122000000000000121000000000002210000000000000000001220000000000012100000000000012100000000001221000000000000000000122000000000001210000000000001220000000000122100000000000000000012210000000001221000000000000122100000000012100000000000000000000221000000000122100000000000012210000000012210000000000000000000012100000000012210000000000000222000000001221000000000000000000001221000000001220000000000000012200000000122100000000000000000000122100000000221000000000000001221000000122210000000000000000000012210000000122100000000000000122100000012221000000000000000000001222000000012210000010111100012210000001222000100000011000001100122200000001221001112101221001221000001222200121000002100000120012221000000122100122110012210122100000122221012110001221000122101222100000022210122100000122112220000012222101221000122100012210012210000012221122110000012210222100001222210122100012210001221001221000001222112210000001222122210001122221012210001221000121100122100000122212221000000022212222000122222101221000122100012210012220000122221221000000001221222210012222221222000012210001221001222100012222122100000000122122222002222222122100001221000122200122210001222222210000000012222222211222222212210000122100002221002221001222222221000000000222222222122212221221000012210000122101222211122222222000000000012222222212222222122100001221000012211222222222212222200000000001222212222222222222210000122100001222222222222222222210000000000122221222222222222221000012210000122222222211222222221000000000012222122222221122222100001221000012222112222222222222100000000001222212222222112222210000122100000221101222222211222210000000000012221122222211222221000012210000122200022212221222210000000000001222211222221022222100001221000012220002222221122220000000000000012221122222102222211000122100011222001222222112221000000000000001222112222210222222210012210112222200022222211222100000000000000022211222220012222222111221122222221001222221122100000000000000001221122211001222112221222122221222100022222112210000000000000000122112221000022210122222222211012210001122201221000000000000000012210122100002221001222222221002222000012210122100000000000000001221012210000122100012222221000222100002221012210000000000000000122100222100012220000222222000122210001221001221000000000000000002220012210001222100012222100012221000122100221000000000000000000122000221000022210000222100001221000022100122100000000000000000012210012210001221000022210000122100012210012210000000000000000001221001221000122100001221000012200001221001220000000000000000000022100012100001210000122100002210001221000121000000000000000000001210001221000122100012210001221000122100012100000000000000000000122100012100001210001221000121000012100012210000000000000000000002210001221000012000122000021000012210001210000000000000000000000121000012100001100012200011100001210000221000000000000000000000012210000120000010001220000100001211000122100000000000000000000000121000011000000000122000000000111000022100000000000000000000000012210000000000000012200000000000000012210000000000000000000000000121000000000000000220000000000000001210000000000000000000000000002200000000000000021000000000000001211000000000000000000000000000122000000000000002100000000000001221000000000000000000000000000001210000000000000210000000000000221000000000000000000000000000000012100000000000021000000000000121000000000000000000000000000000000111000000000001100000000000011000000000000000000000000000000000000000000000000110000000000000000000000000000000' },
  };
  // CAST.logo(13 | 15 | 17 | 21 | 25 | 29 | 36 | 48 | 64, { fill, line, bg, pad }) -> canvas texture with userData.w / .h in texels, for PX.tex(...) on a plane
  // (make one texel 1 or 2 grid pixels, like PX.plate). bg: a colour behind it, or nothing for a cut-out. line: false = no outline (a one-colour print).
  CAST.logo = (size = 48, o = {}) => { const L = LOGO[size] || LOGO[48], pad = o.pad == null ? 0 : o.pad, w = L.w + pad * 2, h = L.h + pad * 2;
    const tex = K.canvasTex(w, h, (ctx) => { if (o.bg) { ctx.fillStyle = o.bg; ctx.fillRect(0, 0, w, h); } for (let i = 0; i < L.px.length; i++) { const v = L.px[i]; if (v === '0' || (v === '1' && o.line === false)) continue; ctx.fillStyle = v === '2' ? (o.fill || '#6bb90e') : (o.line || '#090a06'); ctx.fillRect(pad + i % L.w, pad + Math.floor(i / L.w), 1, 1); } }, { data: true });
    tex.userData = { w, h }; return tex; };
  CAST.logoSizes = () => Object.keys(LOGO).map(Number).sort((a, b) => a - b);

  root.CAST = CAST;
})(typeof window !== 'undefined' ? window : globalThis);
