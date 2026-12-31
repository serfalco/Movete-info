from __future__ import annotations

import argparse
import html as _html
import re
from itertools import zip_longest
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo


MESES = (
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
)

TIME_RE = re.compile(r'<time data-actualizado\b[^>]*>.*?</time>')


def jueves_de_edicion(hoy: date) -> date:
    return hoy - timedelta(days=(hoy.weekday() - 3) % 7)


def actualizar_portada(index_path: Path, hoy: date) -> date:
    jueves = jueves_de_edicion(hoy)
    # Fecha de esta corrida, no la del jueves de la edición. El "hoy" lo pone
    # el navegador (index.html) solo si coincide con el día de la visita.
    reemplazo = (f'<time data-actualizado datetime="{hoy.isoformat()}">'
                 f'Actualizado el {hoy.day}/{hoy.month}</time>')

    contenido = index_path.read_text(encoding="utf-8")
    contenido_nuevo, cantidad = TIME_RE.subn(reemplazo, contenido, count=1)
    if cantidad != 1:
        raise RuntimeError("No se encontró un único marcador data-actualizado en index.html")

    index_path.write_text(contenido_nuevo, encoding="utf-8")
    return jueves


MARCA_SEMANA = re.compile(r'(<!-- PORTADA:SEMANA -->)(.*?)(<!-- /PORTADA:SEMANA -->)', re.S)
MARCA_VIENE = re.compile(r'(<!-- PORTADA:VIENE -->)(.*?)(<!-- /PORTADA:VIENE -->)', re.S)
DAY_RE = re.compile(r'<section class="day-block"[^>]*>\s*<h2>[^<]*?(\d{1,2}) de (\w+)</h2>(.*?)</section>', re.S)
# Las tarjetas traen mas atributos despues de data-category (data-dia,
# data-texto... del buscador, desde el 06/11/2026). Si el regex exige ">" justo
# despues, no encuentra ninguna y "Esta semana" de la portada queda congelada.
CARD_RE = re.compile(r'<article class="event-card[^"]*" data-category="([^"]+)"[^>]*>.*?</article>', re.S)
FUTURE_RE = re.compile(r'<article class="event-card future"[^>]*>.*?</article>', re.S)
TITLE_RE = re.compile(r'<h3><a [^>]*>([^<]+)</a>')
MAX_SEMANA = 60
MAX_VIENE = 6
MAX_POR_RUBRO = 14
# Lo esencial de MoVeTe (Tres, 27/12/2026; la literatura entra). El resto (ferias, fiestas, talleres,
# muestras, otros) viaja oculto en la grilla: aparece al buscarlo o al
# pedirlo con "Ferias y otros", pero no ocupa la portada.
ESCENA = {"teatro", "musica", "stand-up", "humor", "impro", "danza", "infantil",
          "charlas"}
MAX_ESCENA = 36
MAX_MUSICA = 24


INICIO_RE = re.compile(r'data-inicio="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})')


def _inicio(card: str) -> str:
    """Fecha y hora reales: la 1 AM del viernes, listada el jueves, va última."""
    m = INICIO_RE.search(card)
    return m.group(1) if m else "9999"


def _se_lista(card: str) -> bool:
    """Se lista pero no se difunde (data-orden="1", ver difusion.py en
    movete-espectaculos): entra si queda lugar y no encabeza."""
    return ' data-orden="1"' in card


def _puntas(lista: list) -> list:
    """[a, b, c, d, e] -> [a, e, b, d, c]."""
    n = len(lista)
    return [lista[i // 2] if i % 2 == 0 else lista[n - 1 - i // 2] for i in range(n)]


def _fecha_de_bloque(dia: int, mes: int, jueves: date) -> date:
    """Los títulos de En Vivo no traen año ("Viernes 1 de enero"). La ventana
    arranca en la edición y dura días: un mes anterior al del jueves es del año
    siguiente. Sin esto, la última semana de diciembre ponía enero primero."""
    return date(jueves.year + (mes < jueves.month), mes, dia)


def _cards_semana(envivo: str, jueves: date) -> list[tuple[str, str]]:
    """Devuelve (fecha_iso, html) de las tarjetas de la semana, con imagen primero."""
    candidatas = []
    for dia, mes, cuerpo in DAY_RE.findall(envivo):
        if mes not in MESES:
            continue
        iso = _fecha_de_bloque(int(dia), MESES.index(mes) + 1, jueves).isoformat()
        for m in CARD_RE.finditer(cuerpo):
            candidatas.append((iso, m.group(1), m.group(0)))
    # Intercalar días para que todos los días de la semana tengan representación.
    por_dia: dict[str, list] = {}
    for c in candidatas:
        por_dia.setdefault(c[0], []).append(c)
    # Dentro de cada día, una del principio y una del final por turno: si no, un
    # día cargado entra solo con las ferias de la tarde y quedan afuera las
    # fiestas de la trasnoche, que cierran la lista.
    por_dia = {d: _puntas(lista) for d, lista in por_dia.items()}
    candidatas = [c for fila in zip_longest(*por_dia.values()) for c in fila if c]
    # data-mano="1" (dar_una_mano.txt) entra primero; el orden final es por fecha.
    candidatas.sort(key=lambda c: (' data-mano="1"' not in c[2], _se_lista(c[2])))
    vistos, por_rubro, elegidas = set(), {}, []
    # Primero lo esencial, con o sin afiche; lo demás llena los lugares que quedan.
    for escena, tiene_img in ((True, True), (True, False), (False, True), (False, False)):
        for iso, cat, card in candidatas:
            if (cat in ESCENA) != escena or ('event-card-media' in card) != tiene_img:
                continue
            if escena and len(elegidas) >= MAX_ESCENA:
                break
            t = TITLE_RE.search(card)
            clave = (t.group(1) if t else card).strip().lower()
            if clave in vistos or por_rubro.get(cat, 0) >= (MAX_MUSICA if cat == 'musica' else MAX_POR_RUBRO) or cat == 'cine':
                continue
            vistos.add(clave)
            por_rubro[cat] = por_rubro.get(cat, 0) + 1
            elegidas.append((iso, cat, card))
    elegidas = elegidas[:MAX_SEMANA]
    # Orden cronologico: fecha y despues hora (data-inicio="AAAA-MM-DDTHH:MM").
    # Sin hora va al final del dia.
    elegidas.sort(key=lambda x: (x[0], _inicio(x[2])))
    out = []
    for iso, cat, card in elegidas:
        card = card.replace('<article class="event-card', f'<article data-fecha="{iso}"{"" if cat in ESCENA else " hidden"} class="event-card', 1)
        card = re.sub(r'\s*<p class="event-ticket">.*?</p>', '', card, flags=re.S)
        out.append((iso, card))
    return out


def actualizar_bloques(index_path: Path, envivo_path: Path, jueves: date) -> tuple[int, int]:
    if not envivo_path.exists():
        return 0, 0
    envivo = envivo_path.read_text(encoding="utf-8")
    semana = _cards_semana(envivo, jueves)
    viene = []
    m = re.search(r'<section id="lo-que-se-viene".*?</section>', envivo, re.S)
    if m:
        viene = [c for c in FUTURE_RE.findall(m.group(0)) if not _se_lista(c)][:MAX_VIENE]
    contenido = index_path.read_text(encoding="utf-8")
    if semana and MARCA_SEMANA.search(contenido):
        bloque = "\n" + "\n".join(c for _, c in semana) + "\n"
        contenido = MARCA_SEMANA.sub(lambda mm: mm.group(1) + bloque + mm.group(3), contenido, count=1)
    if viene and MARCA_VIENE.search(contenido):
        bloque = "\n" + "\n".join(viene) + "\n"
        contenido = MARCA_VIENE.sub(lambda mm: mm.group(1) + bloque + mm.group(3), contenido, count=1)
    index_path.write_text(contenido, encoding="utf-8")
    return len(semana), len(viene)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Actualiza la fecha semanal de la portada")
    parser.add_argument("--date", help="Fecha de prueba en formato AAAA-MM-DD")
    parser.add_argument("--envivo", type=Path, default=Path(__file__).resolve().with_name("en-vivo") / "index.html")
    parser.add_argument(
        "--index",
        type=Path,
        default=Path(__file__).resolve().with_name("index.html"),
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    hoy = (
        date.fromisoformat(args.date)
        if args.date
        else datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).date()
    )
    jueves = actualizar_portada(args.index, hoy)
    n_sem, n_viene = actualizar_bloques(args.index, args.envivo, jueves)
    print(f"Portada actualizada: {jueves.isoformat()} ({n_sem} de la semana, {n_viene} próximos)")


if __name__ == "__main__":
    main()
