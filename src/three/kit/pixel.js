// Versão do SITE do kit Pixel 3D dos vídeos (estilo-pixel-3d/lib/pixel.js). O que muda: px.render() desenha direto no canvas,
// px.resize(W, H) acompanha a tela, camadas vazias (ghost) são puladas e px.transparent recorta o fundo (ícones).
// PIXEL: the "3D pixel" pipeline that runs inside the STAGE kit. Classic script; needs the globals THREE and K (stage.js).
// What it does, and why (every number below was measured on the reference reels):
//   - the whole picture lives on a small grid (270 x 480). The STAGE kit is started at that size and the finished frame
//     is enlarged x4 with nearest-neighbour only when it is shown or encoded (1080 x 1920). Nothing is ever smoothed.
//   - the 3D scene is NOT S.scene. It is px.scene, seen by px.camera, and it is drawn here in three layers:
//       0 solid   ramp materials (2-6 hand-picked tones per material, ordered 4x4 Bayer dither where two tones meet)
//       1 ghost   see-through shells with a light 1 px line (the "x-ray" look)
//       2 fx      unlit sparks, rings, lines and glows, depth-tested against the solid layer, never outlined
//     then one pass adds the 1 px dark outline (drawn on the far side of every depth step), the ghost tint and line,
//     the fx layer and the white flash. S.scene only holds a screen quad showing that result, so the STAGE kit still
//     gives real motion blur (it averages the sub-renders) while anything that stands still stays perfectly crisp.
//   - text and HUD are drawn on the kit's 2D overlay with a 5x7 pixel font (thin, bold = smeared 1 px, big = bold x2).
// A style's update(t) must: place everything for time t, then call px.render().
(function (root) {
  const THREE = root.THREE, K = root.K;
  const PX = {};

  // ------------------------------------------------------------------ colour
  const rgb = (h) => { const c = parseInt(String(h).replace('#', ''), 16); return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };
  const v3 = (h) => new THREE.Vector3(...rgb(h));
  PX.rgb = rgb;
  // mix two hex colours in display space: PX.mix('#000000', '#ffffff', 0.5)
  PX.mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((x, i) => Math.round(255 * (x + (B[i] - x) * t)).toString(16).padStart(2, '0')).join(''); };

  // ------------------------------------------------------------------ shared shader pieces
  const BAYER = `
    float pxBayer(vec2 fc){ // classic 4x4 Bayer matrix, indexed by the pixel on the 270x480 grid (y from the bottom)
      const float B[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
      int x = int(mod(floor(fc.x), 4.0)), y = int(mod(floor(fc.y), 4.0));
      return (B[y * 4 + x] + 0.5) / 16.0;
    }`;
  const VERT = `
    varying vec3 vN; varying vec3 vW;
    void main(){
      vec4 p = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vec4 w = modelMatrix * p; vW = w.xyz;
      vN = normalize(transpose(inverse(mat3(modelMatrix))) * n);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  // shared by every material of one px stage (filled in by PX.create)
  const shared = () => ({ uL: { value: new THREE.Vector3(-0.45, 0.8, 0.55).normalize() }, uDepthA: { value: null }, uRes: { value: new THREE.Vector2(270, 480) } });
  let CUR = null; // uniforms of the stage being built (materials made after PX.create belong to it)
  const CUTS = []; // materials with a cut plane (their plane is re-read on every render, so the plane can move)

  const RAMP_FRAG = BAYER + `
    uniform vec3 ramp[6]; uniform float rampN, soft, level, gain, spec, shine, alpha, pid, opacity, gradAmt, noLine, poolAmt; uniform vec2 gradY, poolR; uniform vec3 poolC;
    uniform vec3 uL; uniform vec4 cutPlane;
    varying vec3 vN; varying vec3 vW;
    void main(){
      float b = pxBayer(gl_FragCoord.xy);
      if (alpha < 1.0 && alpha <= b) discard;                      // dither dissolve (0 = gone, 1 = solid)
      #ifdef PX_CUT
        if (dot(vW, cutPlane.xyz) + cutPlane.w > 0.0) discard;      // everything on the + side of the plane is cut away
      #endif
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      float l = (dot(n, uL) * 0.5 + 0.5) * gain + level;            // half-lambert, then per-material trim
      l += gradAmt * clamp((vW.y - gradY.x) / max(gradY.y - gradY.x, 1e-4), 0.0, 1.0);
      l += poolAmt * (1.0 - clamp((length(vW - poolC) - poolR.x) / max(poolR.y - poolR.x, 1e-4), 0.0, 1.0));   // pool of light
      l = clamp(l, 0.0, 0.9999);
      float q = l * (rampN - 1.0), i = floor(q), f = q - i;
      float m = soft > 0.0 ? clamp((f - 0.5) / soft + 0.5, 0.0, 1.0) : step(0.5, f);   // dither only in a zone around the step
      float idx = min(i + step(b, m), rampN - 1.0);
      if (spec > 0.0) {                                             // hard highlight: jumps to the top tone, dithered rim
        vec3 v = normalize(cameraPosition - vW); float s = pow(max(dot(n, normalize(uL + v)), 0.0), shine);
        if (s * 1.25 - 0.25 * b > 1.0 - spec) idx = rampN - 1.0;
      }
      vec3 col = ramp[int(idx)];
      #ifdef PX_GHOST
        gl_FragColor = vec4(col, opacity);
      #else
        gl_FragColor = vec4(col, (alpha < 1.0 || noLine > 0.5) ? 1.0 : pid / 255.0);   // id 255 = casts no outline (dissolving, cloth, haze)
      #endif
    }`;
  // cutaway helpers: count the faces of a cut part in the stencil, then paint its dotted cap where the count is not zero
  const CUT_COUNT_FRAG = 'uniform vec4 cutPlane; varying vec3 vN; varying vec3 vW; void main(){ if (dot(vW, cutPlane.xyz) + cutPlane.w > 0.0) discard; gl_FragColor = vec4(0.0); }';
  const CUT_CAP_FRAG = BAYER + `uniform vec3 cutA, cutB; uniform float alpha, pid, noLine;
    void main(){ float b = pxBayer(gl_FragCoord.xy); if (alpha < 1.0 && alpha <= b) discard;
      gl_FragColor = vec4(b > 0.75 ? cutB : cutA, (alpha < 1.0 || noLine > 0.5) ? 1.0 : pid / 255.0); }`;   // 25% dots, like the cut faces of the reference

  // PX.mat(['#dark', ..., '#light'], opts): a lit material with 2-6 hand-picked tones.
  // opts: soft 0..1 (width of the dithered zone between two tones, 0 = hard bands, 0.35 = the reference look),
  //   level (-1..1, shifts the whole material darker/lighter), gain (contrast of the light), spec 0..1 (size of a hard
  //   highlight in the top tone; use for metal, glass, plastic), shine (highlight tightness), grad: [y0, y1, amount]
  //   (extra light along world Y, gives flat faces a banded gradient), pool: [x, y, z, r0, r1, amount] (extra light
  //   around a world point, full inside r0 and gone at r1: a spotlight pool of dithered rings on a floor or a wall),
  //   id 0..255 (two parts that touch get a line
  //   between them when their ids differ; ids 1..254), alpha 0..1 (dither dissolve; while below 1 the part casts no
  //   outline, so a dissolve or a see-through cloth stays clean), noLine (true = never casts an outline),
  //   cut: THREE.Plane (cutaway: the + side of the plane disappears and the cut face becomes a flat dotted cap in the
  //   part's own colours; the mesh must be closed, and every mesh that shares the material is capped together),
  //   cutColors: ['#face', '#dots'], side (default FrontSide).
  PX.mat = (rampHex, o = {}) => {
    const tones = rampHex.map(v3); while (tones.length < 6) tones.push(tones[tones.length - 1].clone());
    const cut = o.cut || null, cc = o.cutColors || ['#e9e4d0', '#c9c2a8'];
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: RAMP_FRAG,
      defines: Object.assign({}, cut ? { PX_CUT: 1 } : {}, o.ghost ? { PX_GHOST: 1 } : {}),
      uniforms: Object.assign({
        ramp: { value: tones }, rampN: { value: rampHex.length }, soft: { value: o.soft == null ? 0.35 : o.soft }, level: { value: o.level || 0 }, gain: { value: o.gain == null ? 1 : o.gain },
        spec: { value: o.spec || 0 }, shine: { value: o.shine || 24 }, alpha: { value: o.alpha == null ? 1 : o.alpha }, pid: { value: o.id || 0 }, noLine: { value: o.noLine ? 1 : 0 }, opacity: { value: o.opacity == null ? 0.25 : o.opacity },
        gradAmt: { value: o.grad ? o.grad[2] : 0 }, gradY: { value: new THREE.Vector2(o.grad ? o.grad[0] : 0, o.grad ? o.grad[1] : 1) },
        poolAmt: { value: o.pool ? o.pool[5] : 0 }, poolC: { value: new THREE.Vector3(...(o.pool ? o.pool.slice(0, 3) : [0, 0, 0])) }, poolR: { value: new THREE.Vector2(o.pool ? o.pool[3] : 0, o.pool ? o.pool[4] : 1) },
        cutPlane: { value: new THREE.Vector4(0, 0, 1, 0) }, cutA: { value: v3(cc[0]) }, cutB: { value: v3(cc[1]) },
      }, CUR),
      side: o.side != null ? o.side : THREE.FrontSide,
    });
    m.userData.pxLayer = o.ghost ? 1 : 0; m.userData.cut = cut; if (cut) CUTS.push(m);
    // handy setters for animation
    m.setAlpha = (a) => { m.uniforms.alpha.value = a; m.visible = a > 0.001; return m; };
    m.setRamp = (hexes) => { hexes.forEach((h, i) => m.uniforms.ramp.value[i].set(...rgb(h))); for (let i = hexes.length; i < 6; i++) m.uniforms.ramp.value[i].copy(m.uniforms.ramp.value[hexes.length - 1]); m.uniforms.rampN.value = hexes.length; return m; };
    return m;
  };
  // one flat unlit colour on the solid layer (screens, decals, marks). Still gets outlined.
  PX.flat = (hex, o = {}) => PX.mat([hex], Object.assign({ soft: 0 }, o));
  // a pixel texture (canvas) on the solid layer, unlit, nearest filtered: PX.tex(canvasTexture, { id, alpha })
  PX.tex = (tex, o = {}) => {
    tex.colorSpace = THREE.NoColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    const m = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: BAYER + 'uniform sampler2D map; uniform float alpha, pid; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; if (alpha < 1.0 && alpha <= pxBayer(gl_FragCoord.xy)) discard; gl_FragColor = vec4(c.rgb, pid / 255.0); }',
      uniforms: { map: { value: tex }, alpha: { value: o.alpha == null ? 1 : o.alpha }, pid: { value: o.id || 0 } }, side: o.side != null ? o.side : THREE.DoubleSide,
    });
    m.userData.pxLayer = 0; m.setAlpha = (a) => { m.uniforms.alpha.value = a; m.visible = a > 0.001; return m; };
    return m;
  };
  // see-through shell: PX.ghost('#tint' | ramp, opacity 0..1, opts). Lives on the ghost layer: tints what is behind it
  // and gets a light 1 px line on its silhouette (px.ghostLine). Things inside stay fully drawn and outlined.
  PX.ghost = (hexOrRamp, opacity = 0.2, o = {}) => PX.mat(Array.isArray(hexOrRamp) ? hexOrRamp : [hexOrRamp], Object.assign({ soft: 0.35 }, o, { ghost: true, opacity }));

  const FX_FRAG = `
    uniform vec3 color; uniform float alpha, add, xray; uniform sampler2D uDepthA; uniform vec2 uRes;
    #ifdef PX_VCOL
      varying vec3 vC;
    #endif
    void main(){
      if (xray < 0.5 && gl_FragCoord.z > texture2D(uDepthA, gl_FragCoord.xy / uRes).r + 2e-5) discard;   // hidden by solids
      vec3 c = color;
      #ifdef PX_VCOL
        c *= vC;
      #endif
      gl_FragColor = vec4(c * alpha, alpha * (1.0 - add));          // premultiplied; add = 1 makes it glow on top
    }`;
  const FX_VERT = `
    uniform float uSize;
    #ifdef PX_VCOL
      attribute vec3 color; varying vec3 vC;
    #endif
    void main(){
      vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      #ifdef PX_VCOL
        vC = color;
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * p;
      gl_PointSize = uSize;
    }`;
  // PX.fx('#hex', opts): unlit material for the fx layer (sparks, rings, beams, glows, 3D lines). Never outlined.
  // opts: alpha, add (1 = additive glow), xray (true = also visible through solids), size (px, for THREE.Points),
  //   vertexColors (true = multiply by a per-vertex `color` attribute), side.
  PX.fx = (hex, o = {}) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: FX_VERT, fragmentShader: FX_FRAG, defines: o.vertexColors ? { PX_VCOL: 1 } : {},
      uniforms: Object.assign({ color: { value: v3(hex) }, alpha: { value: o.alpha == null ? 1 : o.alpha }, add: { value: o.add ? 1 : 0 }, xray: { value: o.xray ? 1 : 0 }, uSize: { value: o.size || 1 } }, CUR),
      depthTest: true, depthWrite: false, side: o.side != null ? o.side : THREE.DoubleSide,
    });
    m.userData.pxLayer = 2;
    m.setAlpha = (a) => { m.uniforms.alpha.value = a; m.visible = a > 0.001; return m; };
    m.setColor = (h) => { m.uniforms.color.value.set(...rgb(h)); return m; };
    return m;
  };

  // ------------------------------------------------------------------ geometry helpers for "how it works" objects
  // turned part: PX.lathe([[r, y], [r, y], ...], segments), revolved around Y. Walk the outline of the cross-section
  // (the half to the right of the axis) once around, either way; end on the first point again to close a ring.
  // Sharp corners stay sharp, gentle ones are smoothed. Turn it with geometry.rotateX(Math.PI / 2) for an axis along Z.
  PX.lathe = (profile, seg = 32) => {
    let area = 0; for (let i = 0; i < profile.length; i++) { const a = profile[i], c = profile[(i + 1) % profile.length]; area += a[0] * c[1] - c[0] * a[1]; }
    if (area < 0) profile = profile.slice().reverse();              // counter-clockwise = faces point outwards
    const pts = []; const n = profile.length;
    for (let i = 0; i < n; i++) { const p = profile[i], v = new THREE.Vector2(Math.max(p[0], 1e-4), p[1]); pts.push(v);
      if (i > 0 && i < n - 1) { const a = profile[i - 1], c = profile[i + 1], ax = p[0] - a[0], ay = p[1] - a[1], bx = c[0] - p[0], by = c[1] - p[1]; const cos = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1); if (cos < 0.86) pts.push(v.clone()); } }   // sharp corner: split the normal
    return new THREE.LatheGeometry(pts, seg);
  };
  // spur gear, extruded along Z, centred. teeth, outer radius, tooth depth, thickness, bore radius
  PX.gear = (teeth = 12, r = 1, depth = 0.2, thick = 0.3, bore = 0.25) => {
    const s = new THREE.Shape(), n = teeth * 4;
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, k = i % 4, rr = k === 1 || k === 2 ? r : r - depth; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
    if (bore > 0) { const h = new THREE.Path(); h.absarc(0, 0, bore, 0, Math.PI * 2, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, -thick / 2); return g;
  };
  // coil spring / winding along Y: radius, wire radius, turns, height
  PX.coil = (r = 0.5, wire = 0.05, turns = 6, h = 1, seg = 24) => {
    const pts = []; const n = Math.ceil(turns * seg);
    for (let i = 0; i <= n; i++) { const a = (i / seg) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, (i / n - 0.5) * h, Math.sin(a) * r)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 6, false);
  };
  // a circle of line segments (for rings, orbits, sonar waves). Use with PX.fx and THREE.LineLoop.
  PX.ring = (r = 1, seg = 48) => { const p = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * r, Math.sin(a) * r, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };

  // ------------------------------------------------------------------ the stage inside the stage
  const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  // PX.create(S, opts) -> px. opts: fov (default 18, long lens), near, far, outline ('#0a0b1d'), ghostLine, edge
  //   (depth step, in world units, that earns an outline; default 0.06), background: bands (see px.setBackground).
  PX.create = (S, o = {}) => {
    const W = S.W, H = S.H, r = S.renderer;
    const U = shared(); U.uRes.value.set(W, H); CUR = U;
    const px = { W, H, S, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(o.fov || 18, W / H, o.near || 1, o.far || 120), flash: 0, flashColor: '#ffffff', edge: o.edge == null ? 0.06 : o.edge, light: U.uL.value, uniforms: U };
    const mk = (depth, stencil) => { const rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: !!stencil });
      if (depth) { const dt = new THREE.DepthTexture(W, H); if (stencil) { dt.format = THREE.DepthStencilFormat; dt.type = THREE.UnsignedInt248Type; } dt.minFilter = dt.magFilter = THREE.NearestFilter; rt.depthTexture = dt; } return rt; };
    const rtA = mk(true, true), rtG = mk(true), rtX = mk(false);
    U.uDepthA.value = rtA.depthTexture;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
    const qScene = new THREE.Scene(); qScene.add(quad); const qCam = new THREE.Camera();
    const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false });

    // backdrop: horizontal colour bands from bottom (0) to top (1), dithered where two bands meet
    const bg = pass(BAYER + `uniform vec3 c[8]; uniform float y[8]; uniform float n, soft; uniform vec2 res;
      void main(){ float py = floor(gl_FragCoord.y); float b = pxBayer(gl_FragCoord.xy); vec3 col = c[0];
        for (int i = 1; i < 8; i++) { if (float(i) >= n) break; float e = y[i] * res.y; float m = soft > 0.0 ? clamp((py - e) / soft + 0.5, 0.0, 1.0) : step(e, py); if (m > b) col = c[i]; }
        gl_FragColor = vec4(col, 0.0); }`, { c: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, y: { value: new Array(8).fill(0) }, n: { value: 1 }, soft: { value: 6 }, res: { value: new THREE.Vector2(W, H) } });
    // px.setBackground([[0, '#bottom'], [0.4, '#next'], ...], softPx): each band starts at that height (0 bottom .. 1 top)
    px.setBackground = (bands, soft = 6) => { bands.forEach((b, i) => { bg.uniforms.y.value[i] = b[0]; bg.uniforms.c.value[i].set(...rgb(b[1])); }); bg.uniforms.n.value = bands.length; bg.uniforms.soft.value = soft; };
    px.setBackground(o.background || [[0, '#0b0d0b']]);
    // fundo próprio: px.setBackdrop(shader, uniforms). O shader recebe a função pxBayer e 'uniform vec2 res' (o tamanho da grade)
    let fundo = bg; px.setBackdrop = (frag, uniforms = {}) => { fundo = pass(BAYER + 'uniform vec2 res;\n' + frag, Object.assign({ res: bg.uniforms.res }, uniforms)); return fundo.uniforms; };

    // outline + ghost + fx + flash, all on the small grid
    const comp = pass(`uniform sampler2D tA, dA, tG, dG, tX; uniform vec2 res; uniform float near, far, edge, flash, lines, cutout; uniform vec3 outline, ghostLine, flashCol;
      float iz(sampler2D d, vec2 uv){ float z = texture2D(d, uv).r; return (far + near - (z * 2.0 - 1.0) * (far - near)) / (2.0 * near * far); }   // 1 / view distance
      void main(){ vec2 p = 1.0 / res;
        vec4 a = texture2D(tA, vUv); vec3 c = a.rgb;
        float wc = iz(dA, vUv), wl = iz(dA, vUv - vec2(p.x, 0.0)), wr = iz(dA, vUv + vec2(p.x, 0.0)), wd = iz(dA, vUv - vec2(0.0, p.y)), wu = iz(dA, vUv + vec2(0.0, p.y));
        float zc = 1.0 / wc;
        // a pixel is outline when a neighbour is nearer than the surface it lies on predicts (so flat floors never stripe)
        float ia = a.a, il = texture2D(tA, vUv - vec2(p.x, 0.0)).a, ir = texture2D(tA, vUv + vec2(p.x, 0.0)).a, id_ = texture2D(tA, vUv - vec2(0.0, p.y)).a, iu = texture2D(tA, vUv + vec2(0.0, p.y)).a;
        float gh = (wl + wr - 2.0 * wc) * zc * zc, gv = (wu + wd - 2.0 * wc) * zc * zc;
        float ch = wl > wr ? il : ir, cv = wd > wu ? id_ : iu;                       // the nearer neighbour of each pair casts the line
        float e = max(step(edge, gh) * step(ch, 0.999), step(edge, gv) * step(cv, 0.999));
        // parts that touch: line on the side with the smaller id (255 never counts)
        float nearSame = step(max(max(abs(wl - wc), abs(wr - wc)), max(abs(wu - wc), abs(wd - wc))) * zc * zc, edge);
        float hi = max(max(il * step(il, 0.999), ir * step(ir, 0.999)), max(id_ * step(id_, 0.999), iu * step(iu, 0.999)));
        e = max(e, nearSame * step(ia, 0.999) * step(0.5 / 255.0, hi - ia));
        if (lines > 0.5 && e > 0.5) c = outline;
        // ghost shells in front of the solids: tint, then their own light line
        vec4 g = texture2D(tG, vUv); float gc = iz(dG, vUv), gL = iz(dG, vUv - vec2(p.x, 0.0)), gr = iz(dG, vUv + vec2(p.x, 0.0)), gd = iz(dG, vUv - vec2(0.0, p.y)), gu = iz(dG, vUv + vec2(0.0, p.y));
        float w0 = 1.0 / far * 1.0001;
        if (gc > w0 && gc > wc) c = mix(c, g.rgb, g.a);
        float gz = 1.0 / gc; float ggap = max(gL + gr - 2.0 * gc, gu + gd - 2.0 * gc) * gz * gz;
        float gn = max(max(gL, gr), max(gu, gd));
        if (lines > 0.5 && ggap > edge && gn > wc) c = ghostLine;
        vec4 x = texture2D(tX, vUv); c = x.rgb + c * (1.0 - x.a);
        c = mix(c, flashCol, flash);
        float al = cutout > 0.5 ? max(max(step(0.5 / 255.0, a.a), e), step(0.004, x.a)) : 1.0;
        gl_FragColor = vec4(c * al, al); }`, { tA: { value: rtA.texture }, dA: { value: rtA.depthTexture }, tG: { value: rtG.texture }, dG: { value: rtG.depthTexture }, tX: { value: rtX.texture }, res: { value: new THREE.Vector2(W, H) }, near: { value: 1 }, far: { value: 120 }, edge: { value: 0.06 }, flash: { value: 0 }, lines: { value: 1 }, cutout: { value: 0 }, outline: { value: v3(o.outline || '#0a0b1d') }, ghostLine: { value: v3(o.ghostLine || '#cfd6ee') }, flashCol: { value: new THREE.Vector3(1, 1, 1) } });
    px.setOutline = (hex) => comp.uniforms.outline.value.set(...rgb(hex));
    px.setGhostLine = (hex) => comp.uniforms.ghostLine.value.set(...rgb(hex));

    // cutaway groups: one per cut material. Each has two "count" materials (back faces +1, front faces -1 in the
    // stencil) and a big cap quad lying on the cut plane, drawn only where the count says "inside the part".
    const cutGroups = new Map(); const zAxis = new THREE.Vector3(0, 0, 1);
    const cutGroup = (mat) => { let g = cutGroups.get(mat); if (g) return g;
      const order = 1 + cutGroups.size, count = (side, op) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: CUT_COUNT_FRAG, uniforms: { cutPlane: mat.uniforms.cutPlane }, side, colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: CUT_CAP_FRAG,
        uniforms: { cutA: mat.uniforms.cutA, cutB: mat.uniforms.cutB, alpha: mat.uniforms.alpha, pid: mat.uniforms.pid, noLine: mat.uniforms.noLine }, side: THREE.DoubleSide,
        stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }));
      cap.scale.setScalar(4000); cap.frustumCulled = false; cap.renderOrder = order + 0.5; cap.onAfterRender = (rr) => rr.clearStencil(); px.scene.add(cap);
      g = { mat, order, back: count(THREE.BackSide, THREE.IncrementWrapStencilOp), front: count(THREE.FrontSide, THREE.DecrementWrapStencilOp), cap }; cutGroups.set(mat, g); return g; };
    const sortIn = (ob) => { const list = []; ob.traverse((m) => list.push(m));
      for (const m of list) { const mat = Array.isArray(m.material) ? m.material[0] : m.material; if (!mat || !mat.userData || mat.userData.pxLayer == null) continue;
        m.layers.set(mat.userData.pxLayer); if (mat.userData.pxLayer === 1) px.hasGhost = true;
        if (mat.userData.cut && m.isMesh && !m.userData.pxCut) { m.userData.pxCut = true; const g = cutGroup(mat); for (const cm of [g.back, g.front]) { const h = new THREE.Mesh(m.geometry, cm); h.renderOrder = g.order; h.frustumCulled = false; m.add(h); } } } };
    // px.add(obj, ...): add to the pixel scene; every mesh goes to the layer of its material (solid / ghost / fx)
    px.add = (...objs) => { for (const ob of objs) { sortIn(ob); px.scene.add(ob); } return objs[0]; };
    // call again after adding children to something already in the scene, or after swapping a material
    px.relayer = (ob) => sortIn(ob);

    let ghostClean = false; const cc = new THREE.Color(); const tmp = new THREE.Vector3();
    px.render = () => {
      const cam = px.camera, prevRT = r.getRenderTarget(), prevAuto = r.autoClear, prevAlpha = r.getClearAlpha(); r.getClearColor(cc);
      const bgWas = px.scene.background; px.scene.background = null;
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      for (const m of CUTS) { const p = m.userData.cut; m.uniforms.cutPlane.value.set(p.normal.x, p.normal.y, p.normal.z, p.constant); }
      for (const g of cutGroups.values()) { const p = g.mat.userData.cut, on = g.mat.visible && g.mat.uniforms.alpha.value > 0.001; g.back.visible = g.front.visible = on; g.cap.visible = on; p.coplanarPoint(g.cap.position); g.cap.quaternion.setFromUnitVectors(zAxis, p.normal); }
      r.setClearColor(0x000000, 0); r.autoClear = false;
      r.setRenderTarget(rtA); r.clear(); quad.material = fundo; r.render(qScene, qCam); cam.layers.set(0); r.render(px.scene, cam);
      if (px.hasGhost || !ghostClean) { r.setRenderTarget(rtG); r.clear(); ghostClean = !px.hasGhost; if (px.hasGhost) { cam.layers.set(1); r.render(px.scene, cam); } }
      r.setRenderTarget(rtX); r.clear(); cam.layers.set(2); r.render(px.scene, cam);
      const u = comp.uniforms; u.near.value = cam.near; u.far.value = cam.far; u.edge.value = px.edge; u.flash.value = K.clamp(px.flash); u.flashCol.value.set(...rgb(px.flashColor)); u.lines.value = px.noLines ? 0 : 1;
      u.cutout.value = px.transparent ? 1 : 0; if (px.transparent) { r.setRenderTarget(null); r.setClearColor(0x000000, 0); r.clear(); }
      r.setRenderTarget(null); quad.material = comp; r.render(qScene, qCam);
      cam.layers.set(0); px.scene.background = bgWas;
      r.setRenderTarget(prevRT); r.autoClear = prevAuto; r.setClearColor(cc, prevAlpha);
    };
    // a tela mudou de tamanho: refaz os alvos e a proporção da câmera
    px.resize = (w, h) => { px.W = w; px.H = h; for (const t of [rtA, rtG, rtX]) t.setSize(w, h); U.uRes.value.set(w, h); bg.uniforms.res.value.set(w, h); comp.uniforms.res.value.set(w, h); px.camera.aspect = w / h; px.camera.updateProjectionMatrix(); ghostClean = false; };
    px.dispose = () => { for (const t of [rtA, rtG, rtX]) t.dispose(); };
    // world point -> [x, y] on the 270x480 grid (y down), for labels and leader lines drawn on the overlay
    px.project = (p) => { tmp.set(p[0], p[1], p[2]).project(px.camera); return [Math.round((tmp.x * 0.5 + 0.5) * px.W), Math.round((1 - (tmp.y * 0.5 + 0.5)) * px.H), tmp.z < 1]; };
    // camera in one call: px.look([x,y,z], [tx,ty,tz], fov, roll)
    px.look = (pos, target, fov, roll) => K.look(px.camera, pos, target, fov, roll);
    // orbit camera: yaw/pitch in degrees around a target at a distance; returns nothing. A long lens (fov 12-20) is the look.
    px.orbit = (yaw, pitch, dist, target = [0, 0, 0], fov, roll) => { const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180; K.look(px.camera, [target[0] + Math.sin(a) * Math.cos(b) * dist, target[1] + Math.sin(b) * dist, target[2] + Math.cos(a) * Math.cos(b) * dist], target, fov, roll); };
    return px;
  };

  // ------------------------------------------------------------------ time: beats, flashes, hit-stop
  // PX.beat(bpm) -> { len, at(n) = time of beat n, n(t) = beat number at time t, frac(t) = 0..1 inside the beat }
  PX.beat = (bpm) => { const len = 60 / bpm; return { bpm, len, at: (n) => n * len, n: (t) => Math.floor(t / len + 1e-6), frac: (t) => { const x = t / len; return x - Math.floor(x + 1e-9); } }; };
  // white flash that jumps up on each hit and decays: px.flash = PX.flashAt(t, [3, 8.5], { amp: 0.4, tau: 0.05 }).
  // Measured on the reference: about 0.35-0.45 of white, gone in 7-12 frames at 60 fps; the last one 0.8 and ~20 frames.
  PX.flashAt = (t, times, o = {}) => { let f = 0; const amp = o.amp == null ? 0.4 : o.amp, tau = o.tau || 0.05; for (const h of times) { const hit = Array.isArray(h) ? h : [h, amp, tau]; const d = t - hit[0]; if (d >= 0) f = Math.max(f, (hit[1] == null ? amp : hit[1]) * Math.exp(-d / (hit[2] || tau))); } return f; };
  // hit-stop: time freezes for `dur` at each hit, then catches up inside `back` seconds (so the total length never changes)
  PX.hitStop = (t, hits, dur = 4 / 60, back = 3 / 60) => { for (const h of hits) { if (t >= h && t < h + dur) return h; if (t >= h + dur && t < h + dur + back) return h + (t - h - dur) / back * (dur + back); } return t; };
  // typewriter: how many characters of a text are visible. measured on the reference: a caption of 20-30 letters is complete in about 0.25 s.
  PX.typed = (t, t0, cps = 90) => Math.max(0, Math.floor((t - t0) * cps));

  // ------------------------------------------------------------------ pixel font (classic 5x7, columns, bit 0 = top row)
  const FONT_HEX = '0000000000' + '00005F0000' + '0007000700' + '147F147F14' + '242A7F2A12' + '2313086462' + '3649552250' + '0005030000' + '001C224100' + '0041221C00' + '082A1C2A08' + '08083E0808' + '0050300000' + '0808080808' + '0060600000' + '2010080402' +
    '3E4141413E' + '00427F4000' + '4261514946' + '2141454B31' + '1814127F10' + '2745454539' + '3C4A494930' + '0171090503' + '3649494936' + '064949291E' + '0036360000' + '0056360000' + '0008142241' + '1414141414' + '4122140800' + '0201510906' +
    '324979413E' + '7E0909097E' + '7F49494936' + '3E41414122' + '7F4141413E' + '7F49494941' + '7F09090901' + '3E4149493A' + '7F0808087F' + '00417F4100' + '2040413F01' + '7F08142241' + '7F40404040' + '7F020C027F' + '7F0204087F' + '3E4141413E' +
    '7F09090906' + '3E4151215E' + '7F09192946' + '4649494931' + '01017F0101' + '3F4040403F' + '1F2040201F' + '7F2018207F' + '6314081463' + '0708700807' + '6151494543' + '00007F4141' + '0204081020' + '41417F0000' + '0402010204' + '4040404040' +
    '0001020400' + '2054545478' + '7F48444438' + '3844444420' + '384444487F' + '3854545418' + '087E090102' + '0814545438' + '7F08040478' + '00447D4000' + '2040443D00' + '007F102844' + '00417F4000' + '7C04180478' + '7C08040478' + '3844444438' +
    '7C14141408' + '081414187C' + '7C08040408' + '4854545420' + '043F444020' + '3C4040207C' + '1C2040201C' + '3C4030403C' + '4428102844' + '0C5050503C' + '4464544C44' + '0008364100' + '00007F0000' + '0041360800' + '0804081008';
  const GLYPH = {};
  for (let i = 0; i < 95; i++) { const cols = []; for (let c = 0; c < 5; c++) cols.push(parseInt(FONT_HEX.substr(i * 10 + c * 2, 2), 16)); GLYPH[String.fromCharCode(32 + i)] = cols; }
  GLYPH['ı'] = [0x00, 0x44, 0x7C, 0x40, 0x00]; // dotless i (base for accented i)
  // extra symbols: play, pause, arrows, bullet, degree, multiplication sign, ellipsis, middle dot, heart, square
  Object.assign(GLYPH, { '▶': [0x7F, 0x3E, 0x1C, 0x08, 0x00], '⏸': [0x7F, 0x7F, 0x00, 0x7F, 0x7F], '→': [0x08, 0x08, 0x2A, 0x1C, 0x08], '←': [0x08, 0x1C, 0x2A, 0x08, 0x08], '↑': [0x04, 0x02, 0x7F, 0x02, 0x04], '↓': [0x10, 0x20, 0x7F, 0x20, 0x10], '•': [0x00, 0x1C, 0x1C, 0x1C, 0x00], '°': [0x00, 0x02, 0x05, 0x02, 0x00], '×': [0x22, 0x14, 0x08, 0x14, 0x22], '…': [0x40, 0x00, 0x40, 0x00, 0x40], '·': [0x00, 0x00, 0x08, 0x00, 0x00], '■': [0x3E, 0x3E, 0x3E, 0x3E, 0x3E], 'º': [0x00, 0x02, 0x05, 0x02, 0x00], 'ª': [0x00, 0x02, 0x05, 0x07, 0x00] });
  // bold shapes drawn by hand (smearing them 1 px would close their gaps)
  const BOLD_GLYPH = { '⏸': [0x7F, 0x7F, 0x00, 0x00, 0x7F, 0x7F], '…': [0x60, 0x60, 0x00, 0x60, 0x60, 0x00, 0x60, 0x60], ':': [0x36, 0x36], '.': [0x60, 0x60], '·': [0x18, 0x18] };
  // accents (rows above the letter, drawn as 5 columns x 2 rows: bit 0 = upper row) and the cedilla (below)
  const ACC = { acute: [0, 0, 1, 2, 0], grave: [0, 2, 1, 0, 0], circ: [0, 2, 1, 2, 0], tilde: [2, 1, 1, 2, 1], uml: [0, 2, 0, 2, 0] };
  const COMBO = { 'Á': ['A', 'acute'], 'À': ['A', 'grave'], 'Â': ['A', 'circ'], 'Ã': ['A', 'tilde'], 'É': ['E', 'acute'], 'Ê': ['E', 'circ'], 'Í': ['I', 'acute'], 'Ó': ['O', 'acute'], 'Ô': ['O', 'circ'], 'Õ': ['O', 'tilde'], 'Ú': ['U', 'acute'], 'Ü': ['U', 'uml'], 'Ç': ['C', 'ced'],
    'á': ['a', 'acute'], 'à': ['a', 'grave'], 'â': ['a', 'circ'], 'ã': ['a', 'tilde'], 'é': ['e', 'acute'], 'ê': ['e', 'circ'], 'í': ['ı', 'acute'], 'ó': ['o', 'acute'], 'ô': ['o', 'circ'], 'õ': ['o', 'tilde'], 'ú': ['u', 'acute'], 'ü': ['u', 'uml'], 'ç': ['c', 'ced'] };
  // a glyph as rows of bits: { w, rows: {y: bitmask}, } with y from -3 (accent) to 8 (cedilla). Proportional: empty side columns are trimmed.
  const glyphCache = {};
  function glyph(ch, bold) {
    const key = ch + (bold ? 'b' : 't'); if (glyphCache[key]) return glyphCache[key];
    let base = ch, acc = null; if (COMBO[ch]) { base = COMBO[ch][0]; acc = COMBO[ch][1]; }
    const hand = bold && BOLD_GLYPH[base], cols = hand || GLYPH[base] || GLYPH['?'], smear = bold && !hand;
    const px_ = []; // [x, y]
    for (let x = 0; x < cols.length; x++) for (let y = 0; y < 7; y++) if (cols[x] >> y & 1) px_.push([x, y]);
    if (acc === 'ced') { px_.push([2, 7], [1, 8], [2, 8]); }
    else if (acc) { const up = base === base.toUpperCase() && base !== 'ı'; const y0 = up ? -3 : -1; ACC[acc].forEach((bits, x) => { if (bits & 2) px_.push([x, y0]); if (bits & 1) px_.push([x, y0 + 1]); }); }
    let x0 = 99, x1 = -1; for (const p of px_) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
    if (x1 < 0) { x0 = 0; x1 = base === ' ' ? 2 : 0; }
    const out = []; for (const p of px_) { out.push([p[0] - x0, p[1]]); if (smear) out.push([p[0] - x0 + 1, p[1]]); }
    return (glyphCache[key] = { w: x1 - x0 + 1 + (smear ? 1 : 0), px: out });
  }
  // PX.measure('TEXT', { font: 'thin' | 'bold', scale }) -> width in grid pixels
  PX.measure = (str, o = {}) => { const bold = o.font === 'bold', s = o.scale || 1, sp = o.spacing == null ? 1 : o.spacing; let w = 0; const chars = [...String(str)]; chars.forEach((ch, i) => { w += glyph(ch, bold).w + (i < chars.length - 1 ? sp : 0); }); return w * s; };
  // PX.text(ctx, 'TEXT', x, y, opts) -> width. y is the top of a capital letter (7 px tall at scale 1; accents on
  // capitals rise 3 px above it). opts: font 'thin' (1 px strokes) | 'bold' (2 px strokes), scale 1 | 2 | 3, color,
  // align 'left' | 'center' | 'right', stroke '#hex' (1 px outline around the letters), shadow '#hex' (1 px drop),
  // chars (draw only the first n characters: typewriter), spacing.
  PX.text = (ctx, str, x, y, o = {}) => {
    const bold = o.font === 'bold', s = o.scale || 1, sp = o.spacing == null ? 1 : o.spacing, chars = [...String(str)], w = PX.measure(str, o);
    let cx = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x); y = Math.round(y);
    const n = o.chars == null ? chars.length : Math.min(chars.length, o.chars);
    const runs = []; let gx = cx;
    for (let i = 0; i < n; i++) { const g = glyph(chars[i], bold); for (const p of g.px) runs.push([gx + p[0] * s, y + p[1] * s]); gx += (g.w + sp) * s; }
    if (o.stroke) { ctx.fillStyle = o.stroke; for (const p of runs) ctx.fillRect(p[0] - 1, p[1] - 1, s + 2, s + 2); }
    if (o.shadow) { ctx.fillStyle = o.shadow; for (const p of runs) ctx.fillRect(p[0] + 1, p[1] + 1, s, s); }
    ctx.fillStyle = o.color || '#ffffff'; for (const p of runs) ctx.fillRect(p[0], p[1], s, s);
    return w;
  };

  // ------------------------------------------------------------------ 2D drawing on the grid
  const R = Math.round;
  PX.rect = (ctx, x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(R(x), R(y), R(w), R(h)); };
  // box with a 1 px border (and an optional second, inner border): the base of every sign, tag and label
  PX.box = (ctx, x, y, w, h, o = {}) => { x = R(x); y = R(y); w = R(w); h = R(h); if (o.shadow) PX.rect(ctx, x + 1, y + 1, w, h, o.shadow); PX.rect(ctx, x, y, w, h, o.border || '#ffffff'); PX.rect(ctx, x + 1, y + 1, w - 2, h - 2, o.fill || '#090818'); if (o.inner) { PX.rect(ctx, x + 2, y + 2, w - 4, h - 4, o.inner); PX.rect(ctx, x + 3, y + 3, w - 6, h - 6, o.fill || '#090818'); } };
  // 1 px line between two grid points (Bresenham), optional dark edge on both sides like the reference leader lines
  PX.line = (ctx, x0, y0, x1, y1, color, edge) => {
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1); const pts = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    for (;;) { pts.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
    if (edge) { ctx.fillStyle = edge; for (const p of pts) ctx.fillRect(p[0] - 1, p[1] - 1, 3, 3); }
    ctx.fillStyle = color; for (const p of pts) ctx.fillRect(p[0], p[1], 1, 1);
  };
  // 1 px circle outline (midpoint), for dials, reticles and rings on the HUD
  PX.circle = (ctx, cx, cy, r, color, fill) => { cx = R(cx); cy = R(cy); r = R(r); if (fill) { ctx.fillStyle = fill; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8)); ctx.fillRect(cx - w, cy + y, 2 * w + 1, 1); } } ctx.fillStyle = color; let x = r, y = 0, e = 1 - r; while (x >= y) { for (const [a, b] of [[x, y], [y, x], [-x, y], [-y, x], [x, -y], [y, -x], [-x, -y], [-y, -x]]) ctx.fillRect(cx + a, cy + b, 1, 1); y++; if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; } } };

  // name plate inside the scene (logo, watermark): PX.plate('wallita', { font: 'thin' | 'bold', fg, bg, border, pad }) -> canvas
  // texture with userData.w / .h in texels. Put it on a PlaneGeometry of (w * k, h * k) where k makes one texel 1 or 2 grid pixels.
  PX.plate = (text, o = {}) => { const font = o.font || 'bold', pad = o.pad == null ? 4 : o.pad, w = PX.measure(text, { font }) + pad * 2 + 2, h = 11 + (pad > 3 ? 2 : 0); const tex = K.canvasTex(w, h, (ctx) => { PX.rect(ctx, 0, 0, w, h, o.border || '#090a06'); PX.rect(ctx, 1, 1, w - 2, h - 2, o.bg || '#6bb90e'); PX.text(ctx, text, pad + 1, (h - 7) >> 1, { font, color: o.fg || '#090a06' }); }, { data: true }); tex.userData = { w, h }; return tex; };

  root.PX = PX;
})(typeof window !== 'undefined' ? window : globalThis);
