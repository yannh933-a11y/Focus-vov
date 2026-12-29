"""Gera willcare-zero.woff2: o algarismo 0 da Atkinson Hyperlegible Next sem o corte interno.

Mantém o contorno de fora, a largura e o eixo de peso da própria Atkinson; só o vazio de dentro é
redesenhado, em cada peso, dentro das medidas do vazio original. Só é preciso rodar de novo se a
Atkinson mudar de versão. Na pasta willcare:
    pip install fonttools brotli && python3 src/estilos/fontes/gerar-zero.py

Atkinson Hyperlegible Next: licença SIL Open Font License 1.1, que permite versões modificadas.
A licença original segue gravada dentro do arquivo gerado.
"""
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.iup import iup_delta

AQUI = Path(__file__).parent
ORIGEM = AQUI.parents[2] / 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2'

fonte = TTFont(ORIGEM)
opcoes = Options(layout_features=[], name_IDs=['*'], notdef_outline=False)
recorte = Subsetter(opcoes)
recorte.populate(unicodes=[0x30])
recorte.subset(fonte)

glifo = fonte['glyf']['zero']
pontos, fins, marcas = glifo.getCoordinates(fonte['glyf'])
total, fora = len(pontos), fins[0] + 1
assert len(fins) == 3, 'O zero da Atkinson mudou de desenho: confira antes de gerar.'


def redesenhar(coordenadas):
    """Contorno de fora igual; o de dentro é o de fora encolhido até as medidas do vazio original."""
    externo, interno = coordenadas[:fora], coordenadas[fora:]

    def escala(eixo):
        a0, a1 = min(p[eixo] for p in externo), max(p[eixo] for p in externo)
        b0, b1 = min(p[eixo] for p in interno), max(p[eixo] for p in interno)
        return lambda v: round(b0 + (v - a0) * (b1 - b0) / (a1 - a0))

    x, y = escala(0), escala(1)
    vazio = [(x(px), y(py)) for px, py in externo]
    return list(externo) + [vazio[0]] + vazio[:0:-1]  # sentido contrário: é um furo


base = list(pontos)
novo = redesenhar(base)
variacoes = []
for variacao in fonte['gvar'].variations['zero']:
    pontos_do_glifo, metricas = variacao.coordinates[:total], variacao.coordinates[total:]
    if None in pontos_do_glifo:
        pontos_do_glifo = iup_delta(pontos_do_glifo, base, fins)
    neste_peso = redesenhar([(px + dx, py + dy) for (px, py), (dx, dy) in zip(base, pontos_do_glifo)])
    deltas = [(ax - bx, ay - by) for (ax, ay), (bx, by) in zip(neste_peso, novo)]
    variacoes.append(TupleVariation(variacao.axes, deltas + list(metricas)))
fonte['gvar'].variations['zero'] = variacoes

marcas_de_fora = list(marcas[:fora])
glifo.coordinates = GlyphCoordinates(novo)
glifo.flags = type(marcas)(marcas_de_fora + [marcas_de_fora[0]] + marcas_de_fora[:0:-1])
glifo.endPtsOfContours = [fora - 1, 2 * fora - 1]
glifo.numberOfContours = 2
if hasattr(glifo, 'program'):
    glifo.program.fromBytecode(b'')

for registro in fonte['name'].names:
    if registro.nameID in (1, 3, 4, 6, 16):
        registro.string = 'WillCareZero' if registro.nameID in (3, 6) else 'WillCare Zero'
fonte.flavor = 'woff2'
destino = AQUI / 'willcare-zero.woff2'
fonte.save(destino)
print(f'{destino.name}: {destino.stat().st_size} bytes')
