// A agenda vem da planilha do Google da banda. Este arquivo lê a planilha e serve para as duas pontas:
// na hora de montar o site (index.astro) e de novo no navegador (scripts/agenda.ts), para um show novo aparecer sem publicar nada.
const PLANILHA = 'https://docs.google.com/spreadsheets/d/1lJnLSAmD84LHRwj9aQt0b55iogYz97pFGsz9pd3hgH8';
export const PLANILHA_MONTAGEM = `${PLANILHA}/export?format=csv&gid=0`;
export const PLANILHA_NAVEGADOR = `${PLANILHA}/gviz/tq?tqx=out:csv&gid=0`;

export interface Show { dia: number; mes: number; local: string; cidade: string }
export interface ShowNaData extends Show { faltam: number; data: Date }
export const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

/** Aceita "DD.MM - LOCAL / CIDADE", "DD/MM - LOCAL / CIDADE" e "DD/MM,CIDADE,LOCAL". */
export function lerLinha(linha: string): Show | null {
  const texto = linha.trim().replace(/^"|"$/g, '').trim();
  const traco = texto.match(/^["']?(\d{1,2})[./](\d{1,2})\s*[-–]\s*(.+)$/);
  if (traco) {
    const resto = traco[3].replace(/",.*$/, '').replace(/"/g, '').trim(), barra = resto.lastIndexOf('/');
    return valido({ dia: +traco[1], mes: +traco[2], local: barra > 0 ? resto.slice(0, barra).trim() : '', cidade: (barra > 0 ? resto.slice(barra + 1) : resto).trim() });
  }
  const partes = texto.split(',').map((p) => p.trim().replace(/^"|"$/g, '')), data = partes[0].match(/^(\d{1,2})[./](\d{1,2})/);
  return data && partes.length > 1 ? valido({ dia: +data[1], mes: +data[2], cidade: partes[1] || '', local: partes[2] || '' }) : null;
}
const valido = (s: Show) => (s.dia >= 1 && s.dia <= 31 && s.mes >= 1 && s.mes <= 12 ? s : null);

export const lerPlanilha = (csv: string) => csv.split('\n').map(lerLinha).filter((s): s is Show => !!s);

/** A planilha não tem ano: cada data vale para a próxima vez que ela acontece. O que acabou de passar sai da lista. */
export function proximos(shows: Show[], hoje = new Date()): ShowNaData[] {
  const zero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return shows.map((s) => {
    let data = new Date(zero.getFullYear(), s.mes - 1, s.dia); if (data < zero) data = new Date(zero.getFullYear() + 1, s.mes - 1, s.dia);
    return { ...s, data, faltam: Math.round((+data - +zero) / 864e5) };
  }).filter((s) => s.faltam < 300).sort((a, b) => a.faltam - b.faltam);
}

export const falta = (n: number) => (n === 0 ? 'é hoje!' : n === 1 ? 'é amanhã!' : `faltam ${n} dias`);

const MIUDAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'no', 'na']);
/** A planilha vem em maiúsculas: "FOZ DO IGUAÇU - PR" vira "Foz do Iguaçu, PR". */
export function arruma(texto: string) {
  const uf = texto.trim().match(/^(.+?)\s*[-,/]\s*([a-z]{2})$/i), nome = (uf ? uf[1] : texto.trim()).toLowerCase();
  const certo = nome.split(/\s+/).map((p, i) => (i && MIUDAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ');
  return uf ? `${certo}, ${uf[2].toUpperCase()}` : certo;
}
