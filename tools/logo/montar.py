"""Desenha o logo da wallita em pixels para o letreiro 3D do fundo do site.
uso: python3 tools/logo/montar.py logo_verde.png   (PNG do logo com fundo transparente)
grava src/three/modelos/logo-grande.js: um bit por ponto, em base64."""
import base64, sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA'); a = im.split()[3].point(lambda v: 255 if v > 128 else 0)
r, g, b, _ = im.split(); verde = g.point(lambda v: 255 if v > 90 else 0)          # só o traço verde: a sombra escura em volta não conta
a = Image.composite(a, Image.new('L', im.size, 0), verde); a = a.crop(a.getbbox()); saida = {}
for w in (64, 80, 96, 128, 176):
    h = round(w * a.height / a.width); p = a.resize((w, h), Image.BOX).load(); bits = bytearray((w * h + 7) // 8)
    for y in range(h):
        for x in range(w):
            if p[x, y] > 132: i = y * w + x; bits[i >> 3] |= 128 >> (i & 7)
    saida[w] = (h, base64.b64encode(bytes(bits)).decode())
with open('src/three/modelos/logo-grande.js', 'w', encoding='utf-8') as f:
    f.write('// Gerado por tools/logo/montar.py. O logo em pixels: 1 bit por ponto, linha por linha, em base64.\nexport const LOGOS = {\n' + ''.join(f"  {w}: {{ w: {w}, h: {h}, bits: '{b64}' }},\n" for w, (h, b64) in saida.items()) + '};\n')
print({w: (h, len(b)) for w, (h, b) in saida.items()})
