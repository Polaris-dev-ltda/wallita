// O papel de parede padrão: a colina do Windows em versão wallita. É desenhada na hora, no tamanho exato da tela, então
// serve em qualquer formato sem esticar e não baixa nenhuma imagem além do logo, que vira uma pedra cravada na colina.
type Cor = [number, number, number];
const cores = (...h: string[]): Cor[] => h.map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)) as Cor);
const CEU = cores('#101c19', '#142420', '#1a2e28', '#213a31', '#2a483b', '#355846', '#436a52'), NUVEM = cores('#2b483b', '#385846', '#486a54', '#5b7d63', '#719176');
const MORRO = cores('#0b140a', '#10200c', '#172e10', '#1f3e13', '#295017', '#35641b', '#43791f', '#528c26'), LONGE = cores('#13241c', '#193023', '#203d29', '#294b2f');
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const sorte = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function ruido(x: number, y: number) {
  const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), p = sorte(a, b), q = sorte(a, b + 1);
  return (p + (sorte(a + 1, b) - p) * s) * (1 - t) + (q + (sorte(a + 1, b + 1) - q) * s) * t;
}
const camadas = (x: number, y: number, n: number) => { let r = 0, f = 0.5; for (let i = 0; i < n; i++) { r += ruido(x, y) * f; x = x * 2.03 + 17; y = y * 2.03 + 9; f /= 2; } return r / (1 - f * 2); };
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// x e y vão de 0 a 1 na tela; cada função devolve a altura do morro
const longe = (x: number) => 0.615 - 0.03 * Math.sin(x * 4.4 + 0.5) - 0.012 * Math.sin(x * 11);
const colina = (x: number) => 0.7 - 0.135 * Math.exp(-(((x - 0.66) / 0.33) ** 2)) + 0.03 * x;
const frente = (x: number) => 0.735 + 0.2 * suave(0.05, 0.95, x) - 0.03 * Math.sin(x * 3.2);

export function pintaPaisagem(cv: HTMLCanvasElement, w: number, h: number, logo?: CanvasImageSource) {
  cv.width = w; cv.height = h; const c = cv.getContext('2d')!, img = c.createImageData(w, h), d = img.data, e = 1 / h, prop = w / h;
  const poe = (i: number, rampa: Cor[], v: number, b: number) => { const k = rampa[Math.max(0, Math.min(rampa.length - 1, Math.floor(v * (rampa.length - 1) + b)))]; d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = 255; };
  for (let px = 0; px < w; px++) {
    const x = px / w, X = x * prop, l = longe(x), m = colina(x), f = frente(x), im = (colina(x + 0.01) - colina(x - 0.01)) * 50, jf = (frente(x + 0.01) - frente(x - 0.01)) * 50;
    for (let py = 0; py < h; py++) {
      const y = py * e, i = (py * w + px) * 4, b = BAYER[(py & 3) * 4 + (px & 3)];
      if (y > f || y > m) {
        // grama: sombra de nuvem passando, luz vindo da esquerda e tufos que crescem perto da câmera
        const perto = y > f, topo = perto ? f : m, fundo = (y - topo) / (1 - topo), sombra = camadas(X * 1.7 + (perto ? 5 : 0), y * 5.5, 3), tufo = ruido(X * (perto ? 70 : 110), y * (perto ? 150 : 240));
        poe(i, MORRO, (perto ? 0.42 : 0.62) - (perto ? jf : im) * 0.35 + (sombra - 0.5) * 0.75 + (tufo - 0.5) * 0.16 - fundo * (perto ? 0.55 : 0.75) + 0.2 * (1 - suave(0, 0.035, y - topo)), b);
      } else if (y > l) poe(i, LONGE, 0.75 - (y - l) * 7 + (camadas(X * 9, y * 22, 2) - 0.5) * 0.5, b);
      else {
        const v = y / l, zx = X * (2.1 + (1 - v) * 0.2) + 3.4, zy = y * (4.6 + v * 5), n = camadas(zx, zy, 5), corpo = suave(0.53, 0.72, n + 0.07 * Math.sin(X * 2.6 + 1) - 0.05 * suave(0.75, 1, v));
        if (corpo > b * 0.55 + 0.12) poe(i, NUVEM, 0.12 + corpo * 0.5 + (n - camadas(zx - 0.09, zy - 0.16, 4)) * 2.1 + v * 0.12, b); else poe(i, CEU, v * v * 0.8 + v * 0.18, b);
      }
    }
  }
  c.putImageData(img, 0, 0);
  if (logo) crava(c, w, h, logo);
}

// O logo como uma pedra que caiu do céu: torta, com espessura, enterrada até o joelho e com o chão rachado em volta
const PEDRA = cores('#1b231d', '#2a352c', '#3b483c', '#4f5e4f', '#667664', '#80907b', '#9dab95'), TERRA = cores('#0a0f08', '#141a0e', '#221f12', '#332d1a', '#463d24');
function crava(c: CanvasRenderingContext2D, w: number, h: number, logo: CanvasImageSource) {
  const t = Math.round(Math.min(h * 0.25, w * 0.35)), lado = Math.ceil(t * 1.6), s = document.createElement('canvas'); s.width = s.height = lado; const k = s.getContext('2d', { willReadFrequently: true })!;
  k.imageSmoothingQuality = 'high'; k.translate(lado / 2, lado / 2); k.rotate(0.33); k.drawImage(logo, -t * 0.52, -t / 2, t * 1.04, t); const q = k.getImageData(0, 0, lado, lado).data;
  const corpo = (x: number, y: number) => x >= 0 && y >= 0 && x < lado && y < lado && q[(y * lado + x) * 4 + 3] > 120 && q[(y * lado + x) * 4 + 2] < 105, alto = (x: number, y: number) => { const i = (y * lado + x) * 4; return corpo(x, y) && q[i + 1] - q[i + 2] > 45; };
  const cx = Math.round(w * 0.66), chao = (x: number) => colina(x / w) * h, x0 = cx - Math.round(lado / 2), y0 = Math.round(chao(cx) - lado * 0.655), grossura = Math.max(3, Math.round(t * 0.06)), raio = t * 0.5, centro = cx - t * 0.1;
  const ponto = (x: number, y: number, r: Cor[], v: number) => { const b = BAYER[(y & 3) * 4 + (x & 3)], z = r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + b)))]; c.fillStyle = `rgb(${z})`; c.fillRect(x, y, 1, 1); };
  // borda da cratera, atrás e na frente da pedra
  const borda = (x: number) => { const d = (x - centro) / raio; return Math.abs(d) >= 1 ? -99 : Math.sqrt(1 - d * d); };
  const fundo = (x: number) => chao(x) + t * 0.035;
  for (let x = Math.floor(centro - raio); x <= centro + raio; x++) { const e = borda(x); if (e < 0) continue; const a = fundo(x) - e * t * 0.05 - ruido(x * 0.35, 3) * 3, z = fundo(x) + e * t * 0.11; for (let y = Math.floor(a); y <= z; y++) ponto(x, y, TERRA, 0.1 + (1 - (y - a) / (z - a)) * 0.3 + (ruido(x * 0.4, y * 0.6) - 0.5) * 0.4); }
  // sombra e pedra: primeiro a espessura, depois a frente
  const limite = (x: number) => fundo(x) + Math.max(0, borda(x)) * t * 0.05 + (ruido(x * 0.5, 8) - 0.5) * 3;
  for (let g = grossura; g > 0; g--) for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (corpo(x, y)) { const X = x0 + x + g, Y = y0 + y + Math.round(g * 0.35); if (Y < limite(X)) ponto(X, Y, PEDRA, 0.02 + ruido(x * 0.3, y * 0.3) * 0.2); }
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (corpo(x, y)) {
    const X = x0 + x, Y = y0 + y; if (Y >= limite(X)) continue; const relevo = alto(x, y), n = camadas(x * 0.16, y * 0.16, 3), racha = Math.abs(ruido(x * 0.11 + 40, y * 0.11 + 7) - 0.5) < 0.022;
    let v = relevo ? 0.76 : 0.24; v += (n - 0.5) * 0.7; if (relevo && !alto(x - 1, y - 1)) v += 0.22; if (relevo && !alto(x + 1, y + 1)) v -= 0.25; if (!corpo(x - 1, y - 1)) v += 0.2; if (racha) v -= 0.4;
    const baixo = (limite(X) - Y) / (t * 0.3); if (baixo < 1) v -= (1 - baixo) * 0.28; ponto(X, Y, PEDRA, v);
    if (baixo < 1.4 && ruido(x * 0.22 + 9, y * 0.22) > 0.62 + baixo * 0.12 && relevo) ponto(X, Y, MORRO, 0.62 + (n - 0.5) * 0.5);                 // musgo perto do chão
  }
  // rachaduras saindo da cratera
  for (let i = 0; i < 11; i++) { const lado2 = i % 2 ? 1 : -1; let x = centro + lado2 * raio * (0.25 + sorte(i, 1) * 0.7), y = fundo(x) + Math.max(0, borda(x)) * t * 0.1; const dx = lado2 * (0.35 + sorte(i, 2) * 1.1), dy = 0.18 + sorte(i, 3) * 0.55, n = t * (0.16 + sorte(i, 4) * 0.3);
    for (let j = 0; j < n; j++) { x += dx + (sorte(i, j + 9) - 0.5) * 1.5; y += dy * (0.4 + sorte(j, i + 5) * 1.1); const X = Math.round(x), Y = Math.round(y); if (Y < chao(X) + 1) continue; ponto(X, Y, TERRA, 0); if (j < n * 0.55) ponto(X + 1, Y, TERRA, 0.05); if (j < n * 0.75) ponto(X, Y + 1, MORRO, 0.85); } }
  // placas de terra levantadas e pedrinhas jogadas em volta
  for (let i = 0; i < 26; i++) { const d = (sorte(i, 20) * 2 - 1) * 1.25, x = Math.round(centro + d * raio), perto = Math.abs(d) < 1, y = Math.round(fundo(x) + (perto ? Math.sqrt(1 - d * d) * t * 0.1 : 0) + (perto ? -1 : sorte(i, 22) * t * 0.12)), r = Math.max(1, Math.round(t * (perto ? 0.02 + sorte(i, 21) * 0.032 : 0.008 + sorte(i, 21) * 0.018))), pedra = i % 3 === 0;
    for (let b = -r; b <= r; b++) for (let a = -r - 1; a <= r + 1; a++) if (Math.abs(a) * 0.75 + Math.abs(b) + (ruido(a + i * 7, b + 3) - 0.5) * 1.4 <= r) ponto(x + a, y + b, pedra ? PEDRA : TERRA, (pedra ? 0.5 : 0.55) - (a + b * 1.6) / (r + 1) * 0.28);
    if (!pedra) for (let a = -r; a <= r; a++) ponto(x + a, y - r + Math.abs(a) - 0, MORRO, 0.8); }
}

const tela = document.getElementById('paisagem') as HTMLCanvasElement, logo = new Image(); let medida = '', espera = 0;
const pinta = () => {
  if (document.body.classList.contains('com-palco') || document.body.classList.contains('com-foto')) return;
  const p = innerWidth > 1700 ? 3 : 2, w = Math.ceil(innerWidth / p), h = Math.ceil(innerHeight / p), nova = `${w}x${h}`; if (nova === medida) return; medida = nova;
  tela.style.width = w * p + 'px'; tela.style.height = h * p + 'px'; pintaPaisagem(tela, w, h, logo.naturalWidth ? logo : undefined);
};
logo.onload = logo.onerror = pinta; logo.src = tela.dataset.logo!;
addEventListener('resize', () => { clearTimeout(espera); espera = window.setTimeout(pinta, 120); }); document.addEventListener('fundo:muda', pinta);
const mini = document.getElementById('miniPaisagem') as HTMLCanvasElement;
document.querySelector('[data-barra="parede"]')!.addEventListener('click', () => { if (!mini.dataset.feita) { mini.dataset.feita = '1'; pintaPaisagem(mini, 160, 100, logo.naturalWidth ? logo : undefined); } });
