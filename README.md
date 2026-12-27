# Site da wallita

Área de trabalho com janelas, em Astro. O fundo é uma colina em pixel desenhada na hora (`src/scripts/paisagem.ts`); a banda no palco em Pixel 3D é um dos papéis de parede e só carrega quando escolhida.

## Rodar

```sh
npm install
npm run dev       # abre em localhost:4321
npm run build     # gera a pasta dist/
npm run modelo    # gera dist-modelo/: cópia de demonstração, com endereços relativos e sem players de fora
```

## Onde mexer

| Para mudar | Arquivo |
| --- | --- |
| Links, textos, vídeos, tabs, camiseta, papéis de parede | `src/data/site.ts` |
| Shows | a planilha do Google (o site lê sozinho). `src/data/shows.json` só vale se ela não responder |
| Conteúdo de cada janela | `src/components/janelas/` |
| Popups | `src/components/Popups.astro` e `src/scripts/popups.ts` |
| Barra, menu, papel de parede, desenhar | `src/components/Barra.astro` e `src/scripts/barra.ts` |
| Lugar de cada ícone | `LUGARES` em `src/data/site.ts` |
| Palco 3D | `src/three/palco.js` |
| O jogo | `public/brawl/index.html` |

## Imagens geradas

Precisam do Playwright instalado (`export NODE_PATH=$(npm root -g)`).

- `npm run icones`: fotografa os ícones 3D de `src/three/modelos/icones.js` e grava `public/img/icones-*.webp`. A ordem das linhas é a ordem de `ICONES` em `site.ts`.
- `node tools/modelo/arquivo-unico.mjs saida.html`: depois do `node tools/modelo/montar.mjs arquivo`, junta tudo num HTML só.
- `npm run fundo`: fotografa o palco (`public/img/palco.webp`, que aparece antes do 3D carregar) e a imagem de compartilhar o link.
- `tools/logo/montar.py` e `tools/fonte/`: o logo em pixels do letreiro e a letra Wallita Pixel.

## Pasta Stuff

Cada clique sorteia um Short da lista `SHORTS` de `src/data/site.ts`. Saiu Short novo no canal? Inclua o código dele ali. O "como soar" também entra no sorteio e sai daqui mesmo.

No computador o site pede `public/videos/como_faz_o_som.mp4` (qualidade cheia, 36 MB, fica só no repositório oficial). No celular, ou se ele não existir, usa `como_faz_o_som-leve.mp4`.
