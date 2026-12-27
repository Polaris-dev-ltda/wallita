// @ts-check
import { defineConfig } from 'astro/config';

// A pasta base só muda no modelo de demonstração (tools/modelo/montar.mjs)
export default defineConfig({ site: 'https://wallita.vercel.app', base: process.env.PASTA_BASE || '/', build: { assets: 'pacote' }, devToolbar: { enabled: false } });
