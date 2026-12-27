// O risco do desenho: pixel grande, borda tremida e uma textura para cada cor. São três versões do mesmo desenho,
// cada uma sorteada de um jeito, trocando de lugar várias vezes por segundo: é isso que faz o risco tremer.
import { calmo } from './janelas';
const PIXEL = 3, VERSOES = 3;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const sorte = (x: number, y: number, s: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
type Tinta = { tons: [string, string, string]; raio: number; /** devolve o tom (0 escuro, 1 cor, 2 claro) ou -1 para não pintar */ pinta: (x: number, y: number, dx: number, dy: number, d: number, s: number) => number };

const TINTAS: Record<string, Tinta> = {
  // vermelho: sangue, com escorridos (ver escorre)
  '#ff0000': { tons: ['#7d0a0a', '#e01818', '#ff6a55'], raio: 2.6, pinta: (x, y, dx, dy, d, s) => (d > 0.7 + sorte(x, y, s) * 0.45 ? -1 : d > 0.6 ? 0 : dx + dy < -1.6 && sorte(x, y, 3) > 0.45 ? 2 : 1) },
  // laranja: fogo, que sobe e vai se desfazendo
  '#ff6600': { tons: ['#c23a00', '#ff7a14', '#ffd75a'], raio: 5.5, pinta: (x, y, dx, dy, _d, s) => { const alto = -dy / 5.5, largo = Math.abs(dx) / 2.6; if (dy > 1.8 || largo > 1 - Math.max(0, alto) * 0.5) return -1; const v = 1 - Math.max(0, alto) - sorte(x, y, s) * 0.55; return v < 0.12 ? -1 : v > 0.72 ? 2 : v > 0.38 ? 1 : 0; } },
  // amarelo: giz, falhado na diagonal
  '#ffff00': { tons: ['#c9a800', '#ffe62e', '#fffbb0'], raio: 2.8, pinta: (x, y, _x, _y, d, s) => (d > 1 || sorte(x, y, s) > 0.86 - d * 0.42 || ((x + y * 2) % 5 === 0 && sorte(x, y, 9) > 0.25) ? -1 : sorte(x, y, 5) > 0.8 ? 2 : 1) },
  // verde: gosma, com brilho e contorno escuro
  '#00ff00': { tons: ['#2f6d08', '#6bb90e', '#c8f57a'], raio: 3.3, pinta: (x, y, dx, dy, d, s) => (d > 0.86 + sorte(x >> 1, y >> 1, s) * 0.3 ? -1 : d > 0.74 ? 0 : dx < 0 && dy < -0.5 && dy > -2.2 && sorte(x >> 1, 1, 4) > 0.35 ? 2 : 1) },
  // ciano: tela de TV, linha sim, linha não, com linhas puxadas para o lado
  '#00ffff': { tons: ['#0f6f86', '#2fdcec', '#d2ffff'], raio: 3, pinta: (x, y, dx, dy, _d, s) => { const puxa = sorte(0, y, s) > 0.8 ? 2 : 0; if (Math.abs(dx - puxa) > 2.6 || Math.abs(dy) > 2.6) return -1; return y & 1 ? (sorte(x, y, s) > 0.55 ? 0 : -1) : sorte(x >> 2, y, s) > 0.82 ? 2 : 1; } },
  // azul: retícula de impressora, forte no meio e sumindo na borda
  '#0000ff': { tons: ['#1a2bb0', '#3e5bff', '#9fb2ff'], raio: 4.2, pinta: (x, y, _x, _y, d, s) => { const v = 1.25 - d * 1.2 + (sorte(x, y, s) - 0.5) * 0.12; return BAYER[(y & 3) * 4 + (x & 3)] > v ? -1 : d < 0.25 ? 2 : d < 0.65 ? 1 : 0; } },
  // rosa: arquivo corrompido, em blocos fora do lugar
  '#ff00ff': { tons: ['#7a1fd0', '#ff3fc4', '#7dfff2'], raio: 4.6, pinta: (x, y, dx, dy, _d, s) => { const bx = x >> 1, by = y >> 1, solto = sorte(bx, by, s) > 0.93; if (!solto && (Math.abs(dx) > 2.4 || Math.abs(dy) > 2.4)) return -1; const v = sorte(bx, by, s + 7); return v > 0.88 ? 2 : v < 0.2 ? 0 : 1; } },
  // branco: pontilhado
  '#ffffff': { tons: ['#8f988a', '#f4f1e4', '#ffffff'], raio: 4.8, pinta: (x, y, _x, _y, d, s) => (sorte(x, y, s) > (1 - d) * (1 - d) * 1.25 || d > 1 ? -1 : sorte(x, y, 6) > 0.75 ? 0 : 1) },
  // preto: tinta grunge, com respingos (ver respinga)
  '#000000': { tons: ['#000000', '#080a08', '#1d231c'], raio: 3.4, pinta: (x, y, _x, _y, d, s) => (d > 0.62 + sorte(x, y, s) * 0.5 || sorte(x, y, 8) > 0.94 ? -1 : sorte(x, y, 2) > 0.9 ? 2 : 1) },
};

export function criaPincel(tela: HTMLCanvasElement) {
  const c = tela.getContext('2d')!, folhas = Array.from({ length: VERSOES }, () => document.createElement('canvas')), k = folhas.map((f) => f.getContext('2d')!); let qual = 0, passo = 0, sujo = false, bate = 0;
  const mostra = () => { c.clearRect(0, 0, tela.width, tela.height); c.drawImage(folhas[qual], 0, 0); sujo = false; };
  const px = (v: number, x: number, y: number, cor: string) => { k[v].fillStyle = cor; k[v].fillRect(x, y, 1, 1); };
  function carimba(x: number, y: number, cor: string) {
    const t = TINTAS[cor] ?? TINTAS['#ffffff'], r = Math.ceil(t.raio); passo++;
    for (let v = 0; v < VERSOES; v++) { const X = Math.round(x + (sorte(passo >> 2, 0, v) - 0.5) * 1.6), Y = Math.round(y + (sorte(passo >> 2, 1, v) - 0.5) * 1.6);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const tom = t.pinta(X + dx, Y + dy, dx, dy, Math.hypot(dx, dy) / t.raio, v + 1); if (tom >= 0) px(v, X + dx, Y + dy, t.tons[tom]); }
      if (cor === '#ff0000' && sorte(passo, 5, 1) > 0.955) { const n = 4 + sorte(passo, 6, 1) * 13; for (let i = 0; i < n; i++) { px(v, X, Y + i + 1, t.tons[i > n - 3 ? 1 : 0]); if (i > n - 3) px(v, X + 1, Y + i + 1, t.tons[0]); } }
      if (cor === '#000000' && sorte(passo, 5, 1) > 0.86) { const a = sorte(passo, 7, 1) * 6.28, d = 4 + sorte(passo, 8, 1) * 6, q = sorte(passo, 9, 1) > 0.6 ? 2 : 1; k[v].fillStyle = t.tons[1]; k[v].fillRect(Math.round(X + Math.cos(a) * d), Math.round(Y + Math.sin(a) * d), q, q); }
    } sujo = true;
  }
  return {
    ajusta() { const l = Math.ceil(innerWidth / PIXEL), a = Math.ceil(innerHeight / PIXEL); for (const f of [tela, ...folhas]) { const antes = f.width && f.height && f !== tela ? k[folhas.indexOf(f)].getImageData(0, 0, f.width, f.height) : null; f.width = l; f.height = a; if (antes) k[folhas.indexOf(f)].putImageData(antes, 0, 0); } tela.style.width = l * PIXEL + 'px'; tela.style.height = a * PIXEL + 'px'; mostra(); },
    risca(de: [number, number], ate: [number, number], cor: string) { const [x0, y0] = de.map((v) => v / PIXEL), [x1, y1] = ate.map((v) => v / PIXEL), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 1; i <= n; i++) carimba(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, cor); if (sujo) requestAnimationFrame(() => { if (sujo) mostra(); }); },
    limpa() { for (const x of k) x.clearRect(0, 0, x.canvas.width, x.canvas.height); mostra(); },
    liga() { clearInterval(bate); if (!calmo.matches) bate = window.setInterval(() => { if (document.hidden) return; qual = (qual + 1) % VERSOES; mostra(); }, 140); },
    desliga() { clearInterval(bate); this.limpa(); },
  };
}
