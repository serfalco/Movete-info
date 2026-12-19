import sys, io, cairosvg
from PIL import Image
S, O = sys.argv[1], sys.argv[2]
def png(svg, w): return Image.open(io.BytesIO(cairosvg.svg2png(url=f'{S}/{svg}.svg', output_width=w))).convert('RGBA')
for n in [16, 32, 48]:
    png('isotipo', n).save(f'{O}/favicon-{n}x{n}.png', optimize=True)
png('isotipo', 256).save(f'{O}/favicon.ico', sizes=[(16,16),(32,32),(48,48)])
# ico: render each size natively for sharpness
ims = [png('isotipo', n) for n in (16, 32, 48)]
ims[2].save(f'{O}/favicon.ico', format='ICO', sizes=[(16,16),(32,32),(48,48)], append_images=ims[:2])
png('isotipo-cuadrado', 180).convert('RGB').save(f'{O}/apple-touch-icon.png', optimize=True)
for n in (192, 512):
    png('isotipo', n).save(f'{O}/android-chrome-{n}x{n}.png', optimize=True)
png('isotipo-maskable', 512).convert('RGB').save(f'{O}/maskable-512x512.png', optimize=True)
for n in ['og-image', 'og-square']:
    png(n, 1200).convert('RGB').save(f'{O}/{n}.png', optimize=True)
for n in ['logo', 'logo-claro', 'logo-fondo']:
    png(n, 2000).save(f'{O}/{n}.png', optimize=True)
png('isotipo', 1024).save(f'{O}/isotipo-1024.png', optimize=True)
