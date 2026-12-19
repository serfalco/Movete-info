# Marca MoVeTe

Pack de marca de movete.info (diciembre 2026). Todo es vectorial: los textos están convertidos a trazos, así que los SVG se ven igual en cualquier compu, sin instalar fuentes.

## Archivos

| Archivo | Para qué |
|---|---|
| `svg/logo.svg` | Logo maestro: "MoVeTe." en tinta, fondo transparente. Para fondos claros. |
| `svg/logo-claro.svg` | El mismo en color papel, para fondos oscuros. |
| `svg/logo-fondo.svg` | Logo sobre fondo papel (rectángulo incluido). |
| `svg/isotipo.svg` | "M." sobre cuadrado rojo redondeado. Es el favicon (`/favicon.svg`). Se lee a 16 px. |
| `svg/isotipo-cuadrado.svg` | Isotipo sin esquinas redondeadas (iOS las redondea solo). |
| `svg/isotipo-maskable.svg` | Isotipo con margen de zona segura para Android (íconos "maskable"). |
| `svg/og-image.svg`, `svg/og-square.svg` | Imagen para compartir en redes, 1200x630 y 1200x1200. |
| `png/` | Las mismas piezas exportadas en PNG (logos a 2000 px de ancho, isotipo a 1024). |
| `generador/` | Scripts que arman todo lo anterior (ver abajo). |

En la raíz del sitio quedan los derivados que usa el `<head>`: `favicon.svg`, `favicon.ico` (16/32/48), `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `apple-touch-icon.png` (180, sin transparencia), `android-chrome-192x192.png`, `android-chrome-512x512.png`, `maskable-512x512.png` y `site.webmanifest`. Las imágenes para compartir están en `assets/images/og-image.png` y `assets/images/og-square.png`.

## Colores

Son los del sitio (`assets/css/movete.css`).

| Nombre | Hex | Uso |
|---|---|---|
| Tinta | `#1a1611` | Texto del logo, fondo del modo oscuro |
| Papel | `#ece3c6` | Fondo del sitio, "M" del isotipo |
| Rojo | `#b23529` | Fondo del isotipo, acento, `theme-color` |
| Verde | `#b3bd33` | El punto del logo |

La franja de colores de las og-image usa los colores de los rubros (`--c-teatro`, `--c-musica`, etc.).

## Tipografía

**Libre Franklin** (Google Fonts, licencia SIL Open Font License, uso libre y gratis): https://fonts.google.com/specimen/Libre+Franklin

- Logo e isotipo: Libre Franklin Black (900).
- Frases de las og-image: Libre Franklin ExtraBold (800).

El sitio en sí sigue usando sus fuentes de sistema (Franklin Gothic / Bahnschrift); Libre Franklin es su pariente libre y solo se usa en las piezas de marca.

## Cómo regenerar

Herramientas gratis: Python 3 con `fonttools`, `cairosvg` y `Pillow`.

```bash
pip install fonttools cairosvg Pillow
cd brand/generador
mkdir -p fuentes
# Bajar las fuentes de Google Fonts (Black y ExtraBold) como fuentes/LF-900.ttf y fuentes/LF-800.ttf.
# Las URLs salen de: https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@800;900
python3 build.py ../svg      # logos e isotipos
python3 og.py ../svg         # og-image y og-square
python3 icons.py ../svg ../png
```

`icons.py` deja en `../png` también los favicons e íconos; copiarlos a la raíz del sitio si cambian.
