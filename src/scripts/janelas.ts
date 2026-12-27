// Janelas: abrir, fechar, arrastar, aumentar, minimizar. Avisa o resto do site por eventos: 'janela:abre' e 'janela:fecha'.
export const celular = matchMedia('(max-width: 719px), (max-height: 519px)');
export const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const barra = document.getElementById('barra')!, abertas = document.getElementById('abertas')!;
const janelas = new Map([...document.querySelectorAll<HTMLElement>('.janela')].map((j) => [j.dataset.id!, j]));
const MARGEM = 14;
let topo = 100, degrau = 0;
/** Uma fila só para janelas e vírus: o último clicado fica na frente de todos. */
export const naFrente = (el: HTMLElement) => { el.style.zIndex = String(++topo + (celular.matches ? 9000 : 0)); };
const noTopo = (el: HTMLElement) => +el.style.zIndex === topo + (celular.matches ? 9000 : 0);

export const area = () => ({ w: innerWidth, h: barra.getBoundingClientRect().top });
export const abertasAgora = () => [...janelas.values()].filter((j) => !j.hidden && !j.classList.contains('fechando'));
const avisa = (nome: string, id: string) => document.dispatchEvent(new CustomEvent(nome, { detail: { id } }));
const prende = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));

/** Deixa a caixa inteira dentro da tela, sempre: é isso que impede qualquer coisa de sair pela borda. */
export function encaixa(el: HTMLElement, x: number, y: number) {
  const a = area(), x0 = prende(x, MARGEM, a.w - el.offsetWidth - MARGEM), y0 = prende(y, MARGEM, a.h - el.offsetHeight - MARGEM);
  el.style.left = Math.round(x0) + 'px'; el.style.top = Math.round(y0) + 'px';
}

export function arrasta(el: HTMLElement, alca: HTMLElement, pode = () => true) {
  alca.addEventListener('pointerdown', (e) => {
    if (e.button || !pode() || (e.target as HTMLElement).closest('button, a')) return;
    const dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop; alca.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => encaixa(el, m.clientX - dx, m.clientY - dy), solta = () => { alca.removeEventListener('pointermove', move); alca.removeEventListener('pointerup', solta); alca.removeEventListener('pointercancel', solta); };
    alca.addEventListener('pointermove', move); alca.addEventListener('pointerup', solta); alca.addEventListener('pointercancel', solta);
  });
}

/** Mostra ou esconde com a animação de pontinhos. */
export function aparece(el: HTMLElement) { el.classList.remove('fechando'); el.hidden = false; el.classList.add('abrindo'); setTimeout(() => el.classList.remove('abrindo'), 240); }
export function some(el: HTMLElement, depois?: () => void) { el.classList.remove('abrindo'); el.classList.add('fechando'); setTimeout(() => { if (!el.classList.contains('fechando')) return; el.classList.remove('fechando'); el.hidden = true; depois?.(); }, calmo.matches ? 0 : 160); }

function frente(j: HTMLElement) {
  for (const o of janelas.values()) o.classList.toggle('frente', o === j);
  naFrente(j); marcaBarra();
}
function mede(j: HTMLElement) {
  // a altura segue o conteúdo, a não ser que a pessoa tenha puxado o canto ou que a janela seja de jogo ou vídeo
  const a = area(), maxi = j.classList.contains('maxi'), l = maxi ? a.w - MARGEM * 2 : Math.min(+(j.dataset.l || j.dataset.larg!), a.w - MARGEM * 2), h = j.dataset.h || j.dataset.alt;
  j.style.width = l + 'px'; j.style.maxHeight = a.h - MARGEM * 2 + 'px'; j.style.height = maxi ? a.h - MARGEM * 2 + 'px' : h ? Math.min(+h, a.h - MARGEM * 2) + 'px' : 'auto';
}

/** Muda a largura de uma janela aberta mantendo o centro no lugar. */
export function alarga(id: string, largura: number) { const j = janelas.get(id)!; if (celular.matches || j.classList.contains('maxi') || j.offsetWidth >= largura) return; const meio = j.offsetLeft + j.offsetWidth / 2; j.dataset.l = String(largura); mede(j); encaixa(j, meio - j.offsetWidth / 2, j.offsetTop - 60); }

export function abre(id: string, origem?: HTMLElement | null) {
  const j = janelas.get(id); if (!j) return;
  if (j.hidden || j.classList.contains('fechando')) {
    aparece(j); j.dataset.volta = origem?.id || ''; voltaPara.set(j, origem || (document.activeElement as HTMLElement));
    if (!j.dataset.aberta) { const a = area(); mede(j); const n = degrau++ % 5; encaixa(j, (a.w - j.offsetWidth) / 2 + (n - 1) * 26, (a.h - j.offsetHeight) / 2 + (n - 1) * 22); j.dataset.aberta = '1'; }
    botaoNaBarra(j); avisa('janela:abre', id);
    const rota = '#' + j.dataset.hash; if (celular.matches) { if (location.hash !== rota || !history.state?.janela) history.pushState({ janela: id }, '', rota); } else history.replaceState(history.state, '', rota);
  }
  frente(j); j.focus({ preventScroll: true });
}
const voltaPara = new WeakMap<HTMLElement, HTMLElement>();
export function fecha(j: HTMLElement, peloVoltar = false) {
  if (j.hidden || j.classList.contains('fechando')) return;
  if (!peloVoltar && history.state?.janela) { history.back(); return; }          // no celular o X e o botão voltar do aparelho fazem a mesma coisa
  some(j); delete j.dataset.aberta; j.classList.remove('maxi'); delete j.dataset.l; delete j.dataset.h;
  abertas.querySelector(`[data-de="${j.dataset.id}"]`)?.remove(); avisa('janela:fecha', j.dataset.id!);
  if (!history.state?.janela && location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  const outra = abertasAgora().sort((a, b) => +b.style.zIndex - +a.style.zIndex)[0]; if (outra) frente(outra); else marcaBarra();
  const v = voltaPara.get(j); if (v?.isConnected) v.focus({ preventScroll: true });
}
function minimiza(j: HTMLElement) { some(j); j.classList.remove('frente'); marcaBarra(); avisa('janela:minimiza', j.dataset.id!); }
function maximiza(j: HTMLElement) {
  const m = j.classList.toggle('maxi'); if (m) { j.dataset.px = String(j.offsetLeft); j.dataset.py = String(j.offsetTop); } mede(j); encaixa(j, m ? 0 : +j.dataset.px!, m ? 0 : +j.dataset.py!);
}

// ---- barra de baixo
function botaoNaBarra(j: HTMLElement) {
  if (abertas.querySelector(`[data-de="${j.dataset.id}"]`)) return;
  const b = document.createElement('button'); b.dataset.de = j.dataset.id; b.append(j.querySelector('.mini')!.cloneNode(), Object.assign(document.createElement('span'), { textContent: j.dataset.nome }));
  b.addEventListener('click', () => { if (j.hidden) { aparece(j); frente(j); avisa('janela:abre', j.dataset.id!); } else if (noTopo(j)) minimiza(j); else frente(j); }); abertas.append(b);
}
function marcaBarra() { for (const b of abertas.children) { const j = janelas.get((b as HTMLElement).dataset.de!)!; b.classList.toggle('frente', !j.hidden && !j.classList.contains('fechando') && j.classList.contains('frente')); } }

// ---- ligações
// clique dentro do jogo ou de um player não chega à página: quem ganhou o foco vem para a frente
addEventListener('blur', () => setTimeout(() => { const a = document.activeElement; if (a?.tagName !== 'IFRAME') return; const j = a.closest<HTMLElement>('.janela'), p = a.closest<HTMLElement>('.pop'); if (j && !noTopo(j)) frente(j); else if (p) naFrente(p); }));
const cresceu = new ResizeObserver((es) => { for (const { target } of es) { const j = target as HTMLElement; if (!celular.matches && !j.hidden && !j.classList.contains('medindo')) encaixa(j, j.offsetLeft, j.offsetTop); } });
for (const j of janelas.values()) {
  cresceu.observe(j); arrasta(j, j.querySelector('.faixa')!, () => !celular.matches && !j.classList.contains('maxi'));
  j.addEventListener('pointerdown', () => { if (!noTopo(j)) frente(j); });
  j.querySelector('.faixa')!.addEventListener('dblclick', (e) => { if (!celular.matches && !(e.target as HTMLElement).closest('button')) maximiza(j); });
  j.addEventListener('click', (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')?.dataset.cmd; if (c === 'fecha') fecha(j); else if (c === 'minimiza') minimiza(j); else if (c === 'maximiza') maximiza(j); });
  const canto = j.querySelector<HTMLElement>('.canto')!;
  canto.addEventListener('pointerdown', (e) => { if (celular.matches) return; e.preventDefault(); canto.setPointerCapture(e.pointerId); const l = j.offsetWidth - e.clientX, h = j.offsetHeight - e.clientY; j.classList.add('medindo');
    const move = (m: PointerEvent) => { const a = area(); j.dataset.l = String(prende(m.clientX + l, 230, a.w - j.offsetLeft - MARGEM)); j.dataset.h = String(prende(m.clientY + h, 150, a.h - j.offsetTop - MARGEM)); mede(j); };
    const solta = () => { canto.removeEventListener('pointermove', move); j.classList.remove('medindo'); }; canto.addEventListener('pointermove', move); canto.addEventListener('pointerup', solta, { once: true }); canto.addEventListener('pointercancel', solta, { once: true }); });
}
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-abre]'); if (!b || (e as MouseEvent).ctrlKey || (e as MouseEvent).metaKey) return;
  e.preventDefault(); if (b.classList.contains('icone')) gira(b); abre(b.dataset.abre!, b);
});
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.defaultPrevented) return; const j = abertasAgora().sort((a, b) => +b.style.zIndex - +a.style.zIndex)[0]; if (j) fecha(j); });
addEventListener('popstate', () => { const id = history.state?.janela; for (const j of abertasAgora()) if (j.dataset.id !== id) fecha(j, true); if (id && janelas.get(id)?.hidden) abre(id); });
const porHash = () => [...janelas.values()].find((j) => '#' + j.dataset.hash === location.hash)?.dataset.id;
addEventListener('hashchange', () => { const id = porHash(); if (id && janelas.get(id)!.hidden) abre(id); });
let espera = 0;
addEventListener('resize', () => { cancelAnimationFrame(espera); espera = requestAnimationFrame(() => { for (const j of abertasAgora()) { mede(j); encaixa(j, j.offsetLeft, j.offsetTop); } }); });

// ---- os ícones giram quando o mouse passa, e de vez em quando um gira sozinho
const icones = [...document.querySelectorAll<HTMLElement>('.icone')];
export function gira(i: HTMLElement) { if (calmo.matches || i.classList.contains('gira')) return; i.classList.add('gira'); setTimeout(() => i.classList.remove('gira'), 980); }
for (const i of icones) { i.addEventListener('pointerenter', (e) => { if ((e as PointerEvent).pointerType === 'mouse') gira(i); }); i.addEventListener('focus', () => { if (i.matches(':focus-visible')) gira(i); }); }
setInterval(() => { if (!document.hidden && !abertasAgora().length) gira(icones[Math.floor(Math.random() * icones.length)]); }, 5200);

// link direto (site/#agenda): espera os outros scripts se ligarem antes de abrir
setTimeout(() => { const id = porHash(); if (!id) return; if (celular.matches) history.replaceState(null, '', location.pathname + location.search); abre(id); });
