// O que acontece dentro das janelas. Regra geral: nada de fora (YouTube, Spotify, jogo, vídeo) carrega antes da janela abrir.
import { abre, alarga, area, celular, encaixa } from './janelas';
import { pedidoCamiseta, semYoutube, DEMO, SHORTS } from '../data/site';
import { arruma, falta, lerPlanilha, MESES, PLANILHA_NAVEGADOR, proximos, type Show } from '../lib/agenda';
const janela = (id: string) => document.getElementById('j-' + id)!;
const quadro = (src: string, title: string, allow: string) => Object.assign(document.createElement('iframe'), { title, allow, referrerPolicy: 'strict-origin-when-cross-origin', allowFullscreen: true, src });

document.addEventListener('janela:abre', (e) => { const { id } = (e as CustomEvent).detail, j = janela(id);
  for (const d of j.querySelectorAll<HTMLElement>('[data-embutir]:empty')) d.append(quadro(d.dataset.embutir!, d.dataset.nome!, 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'));
  for (const v of j.querySelectorAll<HTMLVideoElement>('video[data-capa]')) if (!v.poster) v.poster = v.dataset.capa!;
  if (id === 'brawl') { const d = document.getElementById('jogo')!; if (!d.firstChild) d.append(quadro(d.dataset.jogo!, 'wallita brawl, o jogo', 'autoplay; fullscreen')); }
  if (id === 'stuff') outroShort();
  if (id === 'secreto') (document.getElementById('secretoVideo') as HTMLVideoElement).play().catch(() => {});
});
const para = (e: Event) => { const { id } = (e as CustomEvent).detail; for (const v of janela(id).querySelectorAll('video')) v.pause(); };
document.addEventListener('janela:minimiza', (e) => { para(e); if ((e as CustomEvent).detail.id === 'stuff') shorts.replaceChildren(); });
document.addEventListener('janela:fecha', (e) => { para(e); const { id } = (e as CustomEvent).detail;
  if (id === 'stuff') shorts.replaceChildren();
  if (id === 'brawl') document.getElementById('jogo')!.replaceChildren();                                              // fecha o jogo de verdade: solta a memória e o som
  if (id === 'videos') { const t = document.getElementById('videoTela')!; t.replaceChildren(); t.hidden = true; } if (id === 'fotos') amplia(-1);
  if (id === 'audio' || id === 'lixeira') for (const d of janela(id).querySelectorAll('[data-embutir]')) d.replaceChildren(); });

// ---- stuff: um Short diferente a cada clique (no ícone ou no botão). Só repete depois de passar por todos
const shorts = document.getElementById('shorts')!; let fila: string[] = [], ultimo = '';
function proximoShort() {
  if (!fila.length) { fila = [...SHORTS]; for (let i = fila.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [fila[i], fila[k]] = [fila[k], fila[i]]; } if (fila.at(-1) === ultimo) fila.unshift(fila.pop()!); }
  return ultimo = fila.pop()!;
}
function comoSoar() {
  const v = document.createElement('video'), { capa, grande, leve } = shorts.dataset, economiza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  Object.assign(v, { controls: true, loop: true, playsInline: true, poster: capa!, src: DEMO || celular.matches || economiza ? leve! : grande! });
  v.addEventListener('error', () => { if (v.src.endsWith(leve!)) return; v.src = leve!; v.play().catch(() => {}); }, { once: true }); shorts.replaceChildren(v); v.play().catch(() => {});
}
function outroShort() {
  const id = semYoutube() ? 'como soar' : proximoShort(); if (id === 'como soar') comoSoar();
  else shorts.replaceChildren(quadro(`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&rel=0&playsinline=1`, 'Short da wallita', 'accelerometer; autoplay; encrypted-media; fullscreen; gyroscope; picture-in-picture'));
}
document.getElementById('outroShort')!.addEventListener('click', () => { if (semYoutube()) open('https://www.youtube.com/shorts/' + SHORTS[1 + Math.floor(Math.random() * (SHORTS.length - 1))], '_blank', 'noopener'); else outroShort(); });
// com a janela já aberta, clicar de novo no ícone também troca
document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.icone[data-abre="stuff"]') && !janela('stuff').hidden) outroShort(); }, true);

// ---- vídeos: toca dentro do site. Onde o YouTube não deixa, vira link
if (!semYoutube()) document.addEventListener('click', (e) => { const a = (e.target as HTMLElement).closest<HTMLElement>('[data-video]'); if (!a) return; e.preventDefault();
  const pop = a.closest<HTMLElement>('.pop'), tela = pop ? Object.assign(document.createElement('div'), { className: 'tela' }) : document.getElementById('videoTela')!;
  tela.replaceChildren(quadro(`https://www.youtube-nocookie.com/embed/${a.dataset.video}?autoplay=1&rel=0&playsinline=1`, a.getAttribute('aria-label')!, 'accelerometer; autoplay; encrypted-media; fullscreen; gyroscope; picture-in-picture'));
  if (pop) { pop.classList.add('tocando'); a.replaceWith(tela); encaixa(pop, pop.offsetLeft - 108, pop.offsetTop - 30); } else { tela.hidden = false; alarga('videos', Math.round(Math.max(620, Math.min(900, (area().h - 300) * 16 / 9 + 32)))); tela.scrollIntoView({ block: 'nearest' }); } });
for (const i of document.querySelectorAll<HTMLImageElement>('[data-reserva]')) i.addEventListener('error', () => { i.src = i.dataset.reserva!; }, { once: true });

// ---- merch: monta o pedido do WhatsApp com o que está marcado
const loja = document.getElementById('loja') as HTMLFormElement, pedir = document.getElementById('pedir') as HTMLAnchorElement;
loja.addEventListener('change', () => { const d = new FormData(loja); pedir.href = pedidoCamiseta(String(d.get('cor')), String(d.get('tamanho')), String(d.get('cidade'))); }); loja.addEventListener('submit', (e) => e.preventDefault());

// ---- fotos: mural e foto grande, com seta, teclado e arrastar para o lado
const mural = [...document.querySelectorAll<HTMLElement>('[data-foto]')], grande = document.getElementById('ampliada')!, imagem = grande.querySelector('img')!; let qual = -1;
function amplia(n: number) { qual = n < 0 ? -1 : (n + mural.length) % mural.length; grande.hidden = qual < 0; if (qual < 0) return; const p = mural[qual].querySelector('img')!; imagem.src = p.dataset.grande!; imagem.alt = p.alt; }
mural.forEach((b, n) => b.addEventListener('click', () => { janela('fotos').querySelector('.corpo')!.scrollTop = 0; amplia(n); grande.querySelector<HTMLElement>('.prox')!.focus({ preventScroll: true }); }));
grande.addEventListener('click', (e) => { const p = (e.target as HTMLElement).closest<HTMLElement>('[data-passa]')?.dataset.passa; if (p) { const era = qual; amplia(p === '0' ? -1 : qual + +p); if (p === '0') mural[era].focus(); } });
janela('fotos').addEventListener('keydown', (e) => { if (qual < 0) return; if (e.key === 'ArrowRight') amplia(qual + 1); else if (e.key === 'ArrowLeft') amplia(qual - 1); else if (e.key === 'Escape') { e.stopPropagation(); amplia(-1); } });
let toque = 0; grande.addEventListener('pointerdown', (e) => { toque = e.clientX; }); grande.addEventListener('pointerup', (e) => { const d = e.clientX - toque; if (Math.abs(d) > 45) amplia(qual + (d < 0 ? 1 : -1)); });

// ---- agenda: confere a planilha de novo no navegador, então show novo aparece sem publicar o site
const lista = document.getElementById('ingressos')!, vazio = document.getElementById('semShows')!, aviso = document.getElementById('proximo')!, texto = document.getElementById('proximoTexto')!;
function mostra(shows: Show[]) {
  const s = proximos(shows); vazio.hidden = s.length > 0; aviso.hidden = !s.length;
  lista.replaceChildren(...s.map((x, i) => { const li = document.createElement('li'); if (!i) li.className = 'primeiro'; const el = (t: string, tx = '') => Object.assign(document.createElement(t), { textContent: tx });
    const data = document.createElement('time'); data.dateTime = `${x.data.getFullYear()}-${String(x.mes).padStart(2, '0')}-${String(x.dia).padStart(2, '0')}`; data.append(el('b', String(x.dia).padStart(2, '0')), MESES[x.mes - 1]);
    const p = document.createElement('p'); p.append(el('strong', x.local || x.cidade), el('span', x.local ? x.cidade : '')); li.append(data, p, el('em', falta(x.faltam))); return li; }));
  if (s[0]) texto.textContent = `${s[0].dia} ${MESES[s[0].mes - 1]}, ${s[0].local || s[0].cidade}`;
}
mostra(JSON.parse(lista.dataset.shows!));
if (!DEMO) fetch(PLANILHA_NAVEGADOR, { signal: AbortSignal.timeout?.(6000) }).then((r) => (r.ok ? r.text() : '')).then((csv) => { const s = lerPlanilha(csv).map((x) => ({ ...x, local: arruma(x.local), cidade: arruma(x.cidade) })); if (s.length) mostra(s); }).catch(() => { /* sem planilha fica a lista que veio pronta */ });
export { abre };
