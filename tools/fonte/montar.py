# Monta a fonte de pixel dos vídeos como fonte de site (WOFF2): python3 tools/fonte/montar.py letras.json public/fonts
# 1 pixel da letra = 1/8 do corpo: 16px fica com pixels de 2px, 24px com 3px (tamanhos múltiplos de 8 saem nítidos).
import json, sys
import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
D = json.load(open(sys.argv[1], encoding='utf-8')); P = 100
# no vídeo as letras g j p q y ficam espremidas acima da linha; no site elas descem, para ler melhor em texto pequeno
DESCE = {'g': ['.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'], 'p': ['####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'], 'q': ['.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'], 'y': ['#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.']}
# no negrito, o G do vídeo parece um 6 e o @ fecha: desenhados de novo
NEGRITO = {'G': ['.####.', '##..##', '##....', '##.###', '##..##', '##..##', '.####.'], '@': ['.####.', '##..##', '##.###', '##.###', '##.##.', '##....', '.####.']}
for ch, rows in NEGRITO.items(): D['bold'][ch] = {'w': 6, 'px': [[x, y] for y, r in enumerate(rows) for x, c in enumerate(r) if c == '#']}
for ch, rows in DESCE.items():
    pts = [[x, 2 + y] for y, r in enumerate(rows) for x, c in enumerate(r) if c == '#']
    D['thin'][ch] = {'w': 5, 'px': pts}; D['bold'][ch] = {'w': 6, 'px': pts + [[x + 1, y] for x, y in pts]}
for peso, nome in (('thin', 'Regular'), ('bold', 'Bold')):
    fb = FontBuilder(800, isTTF=True); order = ['.notdef']; cmap = {}; glyphs = {}; adv = {}
    p = TTGlyphPen(None); glyphs['.notdef'] = p.glyph(); adv['.notdef'] = (4 * P, 0)
    for ch, g in D[peso].items():
        n = 'u%04X' % ord(ch); order.append(n); cmap[ord(ch)] = n; path = pathops.Path()
        for x, y in g['px']:
            x0, y1 = x * P, (7 - y) * P; y0 = y1 - P
            path.moveTo(x0, y0); path.lineTo(x0, y1); path.lineTo(x0 + P, y1); path.lineTo(x0 + P, y0); path.close()
        path.simplify(fix_winding=True, keep_starting_points=False)
        pen = TTGlyphPen(None)
        for op, pts in path.segments:
            if op == 'moveTo': pen.moveTo(tuple(map(round, pts[0])))
            elif op == 'lineTo': pen.lineTo(tuple(map(round, pts[0])))
            elif op in ('closePath', 'endPath'): pen.closePath()
        glyphs[n] = pen.glyph(); adv[n] = ((g['w'] + (0 if ch == ' ' else 1)) * P, 0)
    cmap[0xA0] = cmap[0x20]
    for a, b in ((0x2019, "'"), (0x201C, '"'), (0x201D, '"'), (0x2013, '-')): cmap[a] = cmap[ord(b)]
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (w, glyphs[n].xMin if hasattr(glyphs[n], 'xMin') else 0) for n, (w, _) in adv.items()})
    fb.setupHorizontalHeader(ascent=900, descent=-200); fb.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=1000, usWinDescent=200, usWeightClass=700 if peso == 'bold' else 400, sCapHeight=700, sxHeight=500)
    fb.setupNameTable({'familyName': 'Wallita Pixel', 'styleName': nome}); fb.setupPost(); f = fb.font; f.flavor = 'woff2'; f.save(f'{sys.argv[2]}/wallita-pixel-{nome.lower()}.woff2')
