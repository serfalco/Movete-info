import os, sys; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from glyphs import text_path
F9, F8 = os.path.join(AQUI, 'fuentes', 'LF-900.ttf'), os.path.join(AQUI, 'fuentes', 'LF-800.ttf')
OUT = sys.argv[1]
INK, PAPER, RED, GREEN = '#1a1611', '#ece3c6', '#b23529', '#b3bd33'
RUBROS = ['#b23529','#6e6b9e','#d81e63','#7b3ff2','#0f9d8f','#ef8a17','#c58a00','#2f8fd6','#b0468c','#8fae1f']

def logo_group(x, y, size):
    d, w, (x1, y1, x2, y2) = text_path(F9, 'MoVeTe', size, tracking=-size*0.02)
    r = size * 0.11
    dotx = x2 + size*0.07 + r
    return (f'<g transform="translate({x - x1:.1f} {y:.1f})"><path d="{d}" fill="{INK}"/>'
            f'<circle cx="{dotx:.1f}" cy="{y2 - r:.1f}" r="{r:.1f}" fill="{GREEN}"/></g>'), dotx + r - x1, y2 - y1

def text(t, x, y, size, color, font=F8, anchor='start'):
    d, w, b = text_path(font, t, size)
    if anchor == 'middle': x -= w / 2
    return f'<path transform="translate({x:.1f} {y:.1f})" d="{d}" fill="{color}"/>', w

def stripe(x, y, w, h):
    n = len(RUBROS); sw = w / n
    return ''.join(f'<rect x="{x + i*sw:.1f}" y="{y}" width="{sw + .5:.1f}" height="{h}" fill="{c}"/>' for i, c in enumerate(RUBROS))

def og(W, H, name):
    parts = [f'<rect width="{W}" height="{H}" fill="{PAPER}"/>']
    sq = W == H
    size = 210 if not sq else 230
    g, lw, lh = logo_group(0, 0, size)
    lx = (W - lw) / 2
    ly = H * (0.43 if not sq else 0.47)
    g, lw, lh = logo_group(lx, ly, size)
    parts.append(g)
    t1, _ = text('Agenda cultural de La Plata', W/2, ly + (95 if not sq else 120), 58 if not sq else 64, INK, anchor='middle')
    t2, _ = text('Cine · teatro · música · stand up', W/2, ly + (165 if not sq else 205), 40 if not sq else 46, RED, anchor='middle')
    t3, _ = text('movete.info', W/2, H - (70 if not sq else 110), 40 if not sq else 48, INK, font=F9, anchor='middle')
    parts += [t1, t2, t3, stripe(0, H - 24, W, 24), stripe(0, 0, W, 24)]
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">' + ''.join(parts) + '</svg>'
    open(f'{OUT}/{name}.svg', 'w').write(svg)

og(1200, 630, 'og-image')
og(1200, 1200, 'og-square')
