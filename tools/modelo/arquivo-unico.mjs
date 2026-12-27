// Junta o site num HTML só, que abre com dois cliques: node tools/modelo/montar.mjs arquivo && node tools/modelo/arquivo-unico.mjs saida.html
// Os arquivos vão dentro da página e viram endereços temporários (blob) quando ela abre.
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const D = 'dist-arquivo', TIPO = { '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.html': 'text/html' };
const b64 = (p) => readFileSync(join(D, p)).toString('base64'), pacote = readdirSync(D + '/pacote');
const css = readFileSync(join(D, 'pacote', pacote.find((f) => f.endsWith('.css'))), 'utf8').replace(/url\((["']?)\.\.\/([^)"']+)\1\)/g, (_, __, p) => `url(data:${TIPO[extname(p)]};base64,${b64(p)})`);
const js = (await build({ entryPoints: [join(D, 'pacote', pacote.find((f) => /^index.*js$/.test(f)))], bundle: true, format: 'iife', minify: true, write: false, charset: 'utf8' })).outputFiles[0].text;
let html = readFileSync(D + '/index.html', 'utf8');
const usados = [...new Set(html.match(/(?:img|sounds|videos|brawl)\/[\w.-]+/g))].filter((p) => { try { readFileSync(join(D, p)); return true; } catch { return false; } });
const arquivos = Object.fromEntries(usados.map((p) => [p, [TIPO[extname(p)], b64(p)]]));
const abre = `const F=${JSON.stringify(arquivos)};window.ARQ={};for(const p in F){const t=atob(F[p][1]),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);ARQ[p]=URL.createObjectURL(new Blob([u],{type:F[p][0]}))}
for(const e of document.querySelectorAll('*'))for(const a of [...e.attributes])if(a.name!=='data-parede'&&ARQ[a.value])e.setAttribute(a.name,ARQ[a.value]);`;
const seguro = (s) => s.replace(/<\/script/gi, '<\\/script');
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`).replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link[^>]*rel="(?:modulepreload|preload|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace('</body>', () => `<script>{${seguro(abre)}}</script><script>${seguro(js)}</script></body>`);
const saida = process.argv[2]; writeFileSync(saida, html); console.log(saida, (html.length / 1048576).toFixed(1) + ' MB', usados.length + ' arquivos dentro', 'sobras:', (html.match(/(?:src|href)="(?:pacote|fonts)[^"]*"/g) || []).join(' ') || 'nenhuma');
