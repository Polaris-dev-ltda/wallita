// Tudo que é texto, link e lista do site fica aqui. Para trocar um link ou incluir um vídeo, é só mexer neste arquivo.

/** Endereço de um arquivo da pasta public. */
export const arq = (caminho: string) => import.meta.env.BASE_URL.replace(/\/?$/, '/') + caminho;

/** Modelo de demonstração: roda num lugar que não deixa abrir Spotify e YouTube por dentro da página, então eles viram links. */
export const DEMO = import.meta.env.PUBLIC_DEMO === '1';

/** O YouTube não toca dentro de um arquivo aberto do computador nem do modelo: nesses casos o vídeo abre como link. */
export const semYoutube = () => DEMO || location.protocol === 'file:';

export const LINKS = {
  spotify: 'https://open.spotify.com/intl-pt/artist/2KPeAwg1B1P3WROMy9JdQk',
  spotifyPlayer: 'https://open.spotify.com/embed/artist/2KPeAwg1B1P3WROMy9JdQk?utm_source=generator&theme=0',
  youtube: 'https://www.youtube.com/@WallitaBand',
  instagram: 'https://www.instagram.com/wallitaband/',
  facebook: 'https://www.facebook.com/profile.php?id=61579995254572',
  wikipedia: 'https://pt.wikipedia.org/wiki/Trepanação',
};

const FONE = '5545991587581';
export const zap = (texto: string) => `https://wa.me/${FONE}?text=${encodeURIComponent(texto)}`;

export type Grupo = 'banda' | 'bagunca';
export interface Icone { id: string; nome: string; titulo: string; grupo: Grupo; hash: string; larg: number; alt: number }

/** Onde cada ícone fica, em % da mesa, levemente bagunçado como no site antigo. Quatro lugares: tela deitada, deitada com o palco 3D, em pé, em pé com o palco 3D. */
export const LUGARES: Record<string, string> = {
  audio: '98 85|99 79|98 75|1 2',
  videos: '97 3|99 5|96 2|34 5',
  agenda: '93 44|81 48|93 28|66 0',
  merch: '76 9|82 8|49 21|99 4',
  tabs: '11 45|18 45|7 29|1 47',
  brawl: '59 26|97 42|50 42|33 52',
  fotos: '2 86|2 88|6 77|66 45',
  leiame: '22 84|20 82|41 100|99 50',
  stuff: '38 49|1 47|2 53|0 97',
  downloads: '42 4|20 6|50 0|33 100',
  secreto: '70 84|81 85|88 97|67 94',
  lixeira: '2 3|2 5|4 4|100 99',
};

/** A ordem é a mesma das linhas de public/img/icones-*.webp (tools/icones/render.mjs). larg e alt: tamanho da janela no computador (alt 0 = a altura do conteúdo). */
export const ICONES: Icone[] = [
  { id: 'audio', nome: 'Áudio', titulo: 'Áudio', grupo: 'banda', hash: 'audio', larg: 320, alt: 0 },
  { id: 'videos', nome: 'Vídeos', titulo: 'Vídeos', grupo: 'banda', hash: 'videos', larg: 620, alt: 0 },
  { id: 'agenda', nome: 'Agenda', titulo: 'Agenda de shows', grupo: 'banda', hash: 'agenda', larg: 340, alt: 0 },
  { id: 'merch', nome: 'Merch', titulo: 'Merch, loja oficial', grupo: 'banda', hash: 'merch', larg: 520, alt: 0 },
  { id: 'tabs', nome: 'Tabs', titulo: 'Tabs oficiais', grupo: 'banda', hash: 'tabs', larg: 540, alt: 0 },
  { id: 'brawl', nome: 'wallita brawl.exe', titulo: 'wallita brawl.exe', grupo: 'banda', hash: 'brawl', larg: 960, alt: 610 },
  { id: 'fotos', nome: 'Fotos', titulo: 'Fotos', grupo: 'bagunca', hash: 'fotos', larg: 540, alt: 0 },
  { id: 'leiame', nome: 'Leia-me.txt', titulo: 'Leia-me.txt', grupo: 'bagunca', hash: 'leiame', larg: 260, alt: 0 },
  { id: 'stuff', nome: 'Stuff', titulo: 'Stuff', grupo: 'bagunca', hash: 'stuff', larg: 290, alt: 610 },
  { id: 'downloads', nome: 'Downloads', titulo: 'Downloads', grupo: 'bagunca', hash: 'baixar', larg: 270, alt: 0 },
  { id: 'secreto', nome: 'Secreto', titulo: 'Secreto, ???', grupo: 'bagunca', hash: 'secreto', larg: 234, alt: 384 },
  { id: 'lixeira', nome: 'Lixeira', titulo: 'Lixeira', grupo: 'bagunca', hash: 'lixeira', larg: 320, alt: 0 },
];

/** nome e tipo são o título que está no YouTube, sem o "wallita" da frente. */
export const VIDEOS = [
  { yt: '4PoEB4fZyz8', nome: 'MAKE YOU BLUSH', tipo: 'Official Music Video', capa: 'img/clipe-myb.webp' },
  { yt: 'MRw31qOzXG0', nome: 'atma Null', tipo: 'Live in Toledo, PR', capa: 'img/clipe-atma.webp' },
  { yt: '-Vi6gWsFviA', nome: 'BANDA independente + TOUR em São Paulo = BIZONHO', tipo: 'Vlog da turnê', capa: 'img/clipe-vivo.webp' },
];

/** Shorts que a pasta Stuff sorteia: o código no fim de youtube.com/shorts/... O 'como soar' é o vídeo da pasta public/videos. */
export const SHORTS = ['como soar', 'MKihRo-Gv-E', '6FI-F5uuu-w', 'xXcg_BbyIoU', 'TJ-ZN3P4hSk', '3OlTnW4Swuw', '3Nla6rl5AK0', '_alYTd1RVNs', 'F58k_kNnhoE', 'cZIEWMpkWGI', 'YYecxzdBawk'];

export const TABS = [
  { nome: 'atma Null', texto: 'Tabs oficiais de guitarra e baixo.', imagem: 'img/tabs-atma.webp', pedido: 'atma Null', cor: 'verde' },
  { nome: 'MAKE YOU BLUSH', texto: 'Tabs oficiais de guitarra, baixo e bateria.', imagem: 'img/tabs-myb.webp', pedido: 'MAKE YOU BLUSH', cor: 'amarelo' },
].map((t) => ({ ...t, link: zap(`FALA COMIGO xups, aka Davillita, o guitarrista mais lindo e perfeito do universo 💚\n\nQUERO as TABS da "${t.pedido}"!!`) }));

export const CAMISETA = { preco: 'R$ 75,00', pix: 'wallitaband@gmail.com', cores: ['Preta', 'Branca'], tamanhos: ['M', 'G', 'GG', 'XG'], cidades: ['Sou de Cascavel, PR', 'Não sou de Cascavel, PR'] };
/** O pedido que chega no WhatsApp, só com o que a pessoa escolheu. */
export const pedidoCamiseta = (cor: string, tamanho: string, cidade: string) => zap(`FALA COMIGO! Quero comprar uma camiseta da wallita! 🤘

*Cor:* ${cor}
*Tamanho:* ${tamanho}
*Cidade:* ${cidade}

*Valor:* ${CAMISETA.preco}${cidade === CAMISETA.cidades[0] ? '\n*Entrega:* em Cascavel, já mando meu endereço' : ' + frete\n*Entrega:* pelo correio, vamos combinar o frete'}
*pix:* ${CAMISETA.pix}

Valeu! 💚`);

/** [arquivo, nome]. A miniatura é o mesmo nome com -p. */
export const PAREDES: [string, string][] = [
  ['capa', 'Capa do single'], ['foto1', 'Foto 1'], ['foto2', 'Foto 2'], ['foto3', 'Foto 3'], ['foto4', 'Foto 4'], ['foto5', 'Foto 5'], ['foto6', 'Foto 6'],
  ['parede7', 'Foto 7'], ['parede8', 'Foto 8'], ['parede9', 'Foto 9'], ['parede10', 'Foto 10'], ['parede11', 'Foto 11'], ['logo', 'Logo wallita'], ['solteira', 'Solteira'], ['solteira2', 'Solteira 2'],
];

export const CORES = ['#ff0000', '#ff6600', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ffffff', '#000000'];
