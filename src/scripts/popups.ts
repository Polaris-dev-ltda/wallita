// Os popups de vírus. Sozinhos: alguns no começo da visita, espalhados pela tela. Quem volta em menos de 30 minutos não vê de novo.
// Pelo botão VÍRUS: vêm todos, a qualquer hora. Nenhum sai da tela; no celular vem um de cada vez.
import { abertasAgora, aparece, area, arrasta, calmo, celular, encaixa, naFrente, some } from './janelas';
import { calaSom, som } from './barra';
const pops = new Map([...document.querySelectorAll<HTMLElement>('.pop')].map((p) => [p.dataset.pop!, p]));
const SOZINHOS = ['solteiras', 'clipe', 'merch', 'amigao', 'rip', 'oferta']; const DESCANSO = 30 * 60 * 1000;
let soltos = 0, fila: string[] = [];
const visiveis = () => [...pops.values()].filter((p) => !p.hidden && !p.classList.contains('fechando'));

function mostra(id: string) {
  const p = pops.get(id)!; if (!p.hidden) { naFrente(p); return; }
  const outros = visiveis().map((o) => [o.offsetLeft + o.offsetWidth / 2, o.offsetTop + o.offsetHeight / 2]); aparece(p); naFrente(p);
  // espalha: sorteia lugares, com mais chance perto do centro da tela, e fica com o mais longe dos popups que já estão abertos
  const a = area(), sobraX = Math.max(0, a.w - p.offsetWidth), sobraY = Math.max(0, a.h - p.offsetHeight); let melhor = [0.5, 0.4], longe = -1;
  for (let i = 0; i < (outros.length ? 5 : 1); i++) { const x = 0.5 + (Math.random() + Math.random() - 1) * 0.36, y = 0.5 + (Math.random() + Math.random() - 1) * 0.46, d = Math.min(1e6, ...outros.map(([ox, oy]) => Math.hypot(x * sobraX + p.offsetWidth / 2 - ox, (y * sobraY + p.offsetHeight / 2 - oy) * 1.4))); if (d > longe) { longe = d; melhor = [x, y]; } }
  encaixa(p, sobraX * melhor[0], sobraY * melhor[1]);
  p.querySelectorAll('img').forEach((i) => i.addEventListener('load', () => encaixa(p, p.offsetLeft, p.offsetTop), { once: true }));
}
const capas = new Map([...pops.values()].filter((p) => p.querySelector('.capa')).map((p) => [p, p.querySelector('.capa')!]));
function fecha(p: HTMLElement) { if (p.dataset.pop === 'fogos') { calaSom(); acesos = false; } some(p); if (p.classList.contains('tocando')) { const t = p.querySelector('.tela')!; t.replaceWith(capas.get(p)!); p.classList.remove('tocando'); p.style.width = ''; } if (celular.matches && fila.length) setTimeout(() => mostra(fila.shift()!), 260); }

for (const p of pops.values()) { arrasta(p, p.querySelector('header')!); p.addEventListener('pointerdown', () => { naFrente(p); }); p.querySelector('[data-tchau]')!.addEventListener('click', () => fecha(p)); p.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-abre]')) fecha(p); }); }
addEventListener('resize', () => { for (const p of visiveis()) { if (p.style.width) larguraDoClipe(p, p.offsetWidth); encaixa(p, p.offsetLeft, p.offsetTop); } });

// ---- o vírus do clipe, tocando: puxa o canto (ou aperta o quadradinho) para mudar o tamanho, sempre em 16 por 9 e dentro da tela
function larguraDoClipe(p: HTMLElement, l: number) {
  if (celular.matches) { p.style.width = ''; return; }
  const a = area(), resto = p.offsetHeight - p.querySelector<HTMLElement>('.tela')!.offsetHeight, cabe = Math.min(a.w - 28, (a.h - 28 - resto) * 16 / 9); p.style.width = Math.round(Math.max(300, Math.min(l, cabe))) + 'px';
}
{ const p = pops.get('clipe')!, canto = p.querySelector<HTMLElement>('.canto')!; let antes = 0;
  canto.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); naFrente(p); canto.setPointerCapture(e.pointerId); antes = 0; const x = e.clientX, y = e.clientY, l = p.offsetWidth;
    const move = (m: PointerEvent) => { larguraDoClipe(p, l + Math.max(m.clientX - x, (m.clientY - y) * 16 / 9)); encaixa(p, p.offsetLeft, p.offsetTop); }, solta = () => { for (const f of ['pointerup', 'pointercancel']) canto.removeEventListener(f, solta); canto.removeEventListener('pointermove', move); };
    canto.addEventListener('pointermove', move); canto.addEventListener('pointerup', solta); canto.addEventListener('pointercancel', solta); });
  p.querySelector('[data-maior]')!.addEventListener('click', () => { const l = p.offsetWidth, meioX = p.offsetLeft + l / 2, meioY = p.offsetTop + p.offsetHeight / 2; larguraDoClipe(p, antes || 9999); antes = antes ? 0 : l; encaixa(p, meioX - p.offsetWidth / 2, meioY - p.offsetHeight / 2); }); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !abertasAgora().length) { const p = visiveis().sort((a, b) => +b.style.zIndex - +a.style.zIndex)[0]; if (p) fecha(p); } });

// ---- sozinhos, só no começo e só se faz mais de 30 minutos desde a última vez
const visto = () => { try { return +(localStorage.getItem('wallita-virus') || 0); } catch { return 0; } }, marcaVisto = () => { try { localStorage.setItem('wallita-virus', String(Date.now())); } catch { /* navegador sem memória */ } };
const ordem = SOZINHOS.slice().sort(() => Math.random() - 0.5), QUANTOS = celular.matches ? 3 : 4; if (Date.now() - visto() < DESCANSO) soltos = QUANTOS;
const solta = () => { if (soltos >= QUANTOS) return;
  if (!document.hidden && !abertasAgora().length && document.getElementById('desenho')!.hidden && !(celular.matches && visiveis().length)) { if (!soltos) marcaVisto(); mostra(ordem[soltos++]); }
  setTimeout(solta, 550); };
setTimeout(solta, 900);

// ---- todos juntos
document.querySelector('[data-barra="virus"]')!.addEventListener('click', () => { soltos = QUANTOS; const todos = SOZINHOS.filter((id) => pops.get(id)!.hidden).sort(() => Math.random() - 0.5); if (!todos.length) { for (const p of visiveis()) fecha(p); return; }
  if (celular.matches) { fila = todos.slice(1); mostra(todos[0]); } else todos.forEach((id, i) => setTimeout(() => mostra(id), i * 110)); });

// ---- cada um com a sua graça
document.querySelector('[data-voa]')!.addEventListener('click', () => { const p = pops.get('oferta')!; p.classList.add('voando'); setTimeout(() => { p.classList.remove('voando'); p.hidden = true; if (celular.matches && fila.length) mostra(fila.shift()!); }, calmo.matches ? 50 : 1300); });
pops.get('merch')!.querySelector('.grito')!.addEventListener('click', () => som('merch')); pops.get('merch')!.querySelector('[data-abre]')!.addEventListener('click', () => som('merch'));

const choro = document.getElementById('choro')!, respeito = () => { for (let i = 0; i < 26; i++) { const e = document.createElement('i'), d = 1.6 + Math.random() * 1.8; e.textContent = '😭'; e.style.cssText = `left:${Math.random() * 96}%;font-size:${24 + Math.random() * 30}px;animation-duration:${d}s;animation-delay:${Math.random() * 0.7}s;--g:${Math.random() * 80 - 40}deg`; choro.append(e); setTimeout(() => e.remove(), (d + 0.8) * 1000); } };
document.querySelector('[data-respeito]')!.addEventListener('click', respeito); document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !pops.get('rip')!.hidden) respeito(); });

// ---- fogos em pixel
const cv = document.getElementById('fogos') as unknown as HTMLCanvasElement, c = cv.getContext('2d')!, CORES = ['#ff4d3d', '#ff9a2e', '#ffd13a', '#a6df4b', '#4fd6e8', '#5a7bff', '#ff5fa8', '#f4f1e4']; let acesos = false;
document.querySelector('[data-fogos]')!.addEventListener('click', () => { fecha(pops.get('solteiras')!); mostra('fogos'); som('fogos', true); if (acesos) return; acesos = true;
  let faiscas: { x: number; y: number; vx: number; vy: number; v: number; c: string }[] = [], n = 0;
  const quadro = () => { if (!acesos) return; if (n++ % 11 === 0) { const x = 20 + Math.random() * 160, y = 14 + Math.random() * 60, k = CORES[Math.floor(Math.random() * CORES.length)]; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, f = 0.7 + (i % 2) * 0.7 + Math.random() * 0.3; faiscas.push({ x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f, v: 1, c: k }); } }
    c.fillStyle = 'rgb(7 9 15 / .34)'; c.fillRect(0, 0, 200, 110); faiscas = faiscas.filter((f) => (f.v -= 0.024) > 0); for (const f of faiscas) { f.x += f.vx; f.y += f.vy; f.vy += 0.022; f.vx *= 0.985; c.fillStyle = f.v > 0.8 ? '#ffffff' : f.c; const t = f.v > 0.5 ? 2 : 1; c.fillRect(Math.round(f.x), Math.round(f.y), t, t); } setTimeout(() => requestAnimationFrame(quadro), 16); }; quadro(); });
