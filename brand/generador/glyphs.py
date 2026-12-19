from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

def text_path(fontfile, text, size, x0=0, baseline=0, tracking=0):
    """Return (svg path d, advance width, bounds) of text drawn as outlines."""
    f = TTFont(fontfile); gs = f.getGlyphSet(); cmap = f.getBestCmap()
    upm = f['head'].unitsPerEm; s = size / upm
    kern = {}
    pen = SVGPathPen(gs); bp = BoundsPen(gs)
    x = x0
    for ch in text:
        g = cmap[ord(ch)]
        for p in (pen, bp):
            tp = TransformPen(p, (s, 0, 0, -s, x, baseline))
            gs[g].draw(tp)
        x += gs[g].width * s + tracking
    import re
    cmds = re.sub(r"-?\d+\.\d+", lambda m: ("%.1f" % float(m.group())).rstrip("0").rstrip("."), pen.getCommands())
    return cmds, x - x0 - tracking, bp.bounds
