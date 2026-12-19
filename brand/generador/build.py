import os, sys; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from glyphs import text_path
F900 = os.path.join(AQUI, 'fuentes', 'LF-900.ttf')
OUT = sys.argv[1]
INK, PAPER, RED, GREEN = '#1a1611', '#ece3c6', '#b23529', '#b3bd33'

def logo(fg, bg=None, name='logo'):
    size = 200
    d, w, (x1, y1, x2, y2) = text_path(F900, 'MoVeTe', size, x0=0, baseline=0, tracking=-4)
    pad = 24; r = 22
    dotx = x2 + 14 + r; doty = y2 - r  # dot sits on baseline like a period
    W = dotx + r + pad; H = (y2 - y1) + 2 * pad
    tx, ty = pad - x1, pad - y1
    rect = f'<rect width="{W:.0f}" height="{H:.0f}" fill="{bg}"/>' if bg else ''
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" role="img" aria-label="MoVeTe">
  {rect}<g transform="translate({tx:.1f} {ty:.1f})"><path d="{d}" fill="{fg}"/><circle cx="{dotx:.1f}" cy="{doty:.1f}" r="{r}" fill="{GREEN}"/></g>
</svg>
'''
    open(f'{OUT}/{name}.svg', 'w').write(svg)

def isotipo(name='isotipo', rx=14, full=False, scale=1.0):
    # 64x64: red tile, cream M, green dot. scale<1 shrinks content (maskable safe zone)
    size = 46
    d, w, (x1, y1, x2, y2) = text_path(F900, 'M', size)
    gw, gh = x2 - x1, y2 - y1
    r = 6
    total = gw + 3 + 2 * r
    cx = 32 - total / 2 * scale
    s = scale
    tx = 32 + (-total / 2 - x1) * s; ty = 32 + (-gh / 2 - y1) * s
    dotx = 32 + (-total / 2 + gw + 3 + r) * s; doty = 32 + (gh / 2 - r) * s
    tile = f'<rect width="64" height="64" fill="{RED}"/>' if full else f'<rect width="64" height="64" rx="{rx}" fill="{RED}"/>'
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="MoVeTe">
  {tile}
  <path transform="translate({tx:.2f} {ty:.2f}) scale({s})" d="{d}" fill="{PAPER}"/>
  <circle cx="{dotx:.2f}" cy="{doty:.2f}" r="{r*s:.2f}" fill="{GREEN}"/>
</svg>
'''
    open(f'{OUT}/{name}.svg', 'w').write(svg)

logo(INK, None, 'logo')
logo(PAPER, None, 'logo-claro')
logo(INK, PAPER, 'logo-fondo')
isotipo('isotipo')
isotipo('isotipo-cuadrado', full=True)
isotipo('isotipo-maskable', full=True, scale=0.72)
