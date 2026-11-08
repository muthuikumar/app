"""GridDare brand asset generator: SVG logo system + PNG icons + social share card.

Run: python3 /app/scripts/brand_assets.py  (requires Pillow + fonttools; fonts in scripts/fonts are OFL)
"""
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "frontend" / "public"
BRAND = OUT / "brand"
FONT_HEAD = ROOT / "fonts" / "Montserrat-ExtraBold.ttf"
FONT_UI = ROOT / "fonts" / "Poppins-Medium.ttf"

NAVY, LIME, WHITE, SLATE = "#0B1220", "#C8F542", "#F8FAFC", "#475569"

# The G: a 5×5 puzzle grid. "A" marks the lime accent tile; "/" and "\\" are chamfered corner tiles.
G_GRID = [
    "/####",
    "#....",
    "#..A#",
    "#...#",
    "\\####",
]
PITCH, TILE, RADIUS = 20, 17, 3.5


def tiles():
    for r, row in enumerate(G_GRID):
        for c, ch in enumerate(row):
            if ch != ".":
                yield r, c, ch


def tile_svg(r, c, ch, fill, accent):
    x, y = c * PITCH, r * PITCH
    color = accent if ch == "A" else fill
    if ch == "/":  # top-left chamfer
        return f'<path d="M{x + 7} {y}H{x + TILE - RADIUS}Q{x + TILE} {y} {x + TILE} {y + RADIUS}V{y + TILE - RADIUS}Q{x + TILE} {y + TILE} {x + TILE - RADIUS} {y + TILE}H{x + RADIUS}Q{x} {y + TILE} {x} {y + TILE - RADIUS}V{y + 7}Z" fill="{color}"/>'
    if ch == "\\":  # bottom-left chamfer
        return f'<path d="M{x + RADIUS} {y}H{x + TILE - RADIUS}Q{x + TILE} {y} {x + TILE} {y + RADIUS}V{y + TILE - RADIUS}Q{x + TILE} {y + TILE} {x + TILE - RADIUS} {y + TILE}H{x + 7}L{x} {y + TILE - 7}V{y + RADIUS}Q{x} {y} {x + RADIUS} {y}Z" fill="{color}"/>'
    return f'<rect x="{x}" y="{y}" width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{color}"/>'


def mark_group(fill, accent, dx=0, dy=0, scale=1.0):
    body = "".join(tile_svg(r, c, ch, fill, accent) for r, c, ch in tiles())
    return f'<g transform="translate({dx} {dy}) scale({scale})">{body}</g>'


MARK_SIZE = 4 * PITCH + TILE  # 97


def text_path(text, font_path, size, x, y):
    font = TTFont(font_path)
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    upm = font["head"].unitsPerEm
    s = size / upm
    pen = SVGPathPen(gs)
    cursor = 0
    for ch in text:
        name = cmap[ord(ch)]
        gs[name].draw(TransformPen(pen, (s, 0, 0, -s, x + cursor * s, y)))
        cursor += font["hmtx"][name][0]
    return pen.getCommands(), cursor * s


def lockup(fill, accent, grid_color, dare_color, path):
    h = MARK_SIZE
    g_d, g_w = text_path("Grid", FONT_HEAD, 64, h + 28, 72)
    d_d, d_w = text_path("Dare", FONT_HEAD, 64, h + 28 + g_w, 72)
    w = h + 28 + g_w + d_w + 4
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h}" role="img" aria-label="GridDare">'
           f'{mark_group(fill, accent)}<path d="{g_d}" fill="{grid_color}"/><path d="{d_d}" fill="{dare_color}"/></svg>')
    path.write_text(svg)


def mark_svg(fill, accent, path, bg=None, bg_radius=0, pad=0):
    size = MARK_SIZE + 2 * pad
    bg_el = f'<rect width="{size}" height="{size}" rx="{bg_radius}" fill="{bg}"/>' if bg else ""
    path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="GridDare">{bg_el}{mark_group(fill, accent, pad, pad)}</svg>')


def draw_mark(draw, x0, y0, scale, fill, accent):
    for r, c, ch in tiles():
        x, y = x0 + c * PITCH * scale, y0 + r * PITCH * scale
        t, rad, cut = TILE * scale, RADIUS * scale, 7 * scale
        color = accent if ch == "A" else fill
        if ch in "/\\":
            pts = [(x + cut, y), (x + t, y), (x + t, y + t), (x, y + t), (x, y + cut)] if ch == "/" else [(x, y), (x + t, y), (x + t, y + t), (x + cut, y + t), (x, y + t - cut)]
            draw.polygon(pts, fill=color)
        else:
            draw.rounded_rectangle([x, y, x + t, y + t], radius=rad, fill=color)


def app_icon(size, path, pad_ratio=0.2, rounded=True):
    ss = 4
    S = size * ss
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 0.22, fill=LIME)
    else:
        d.rectangle([0, 0, S, S], fill=LIME)
    inner = S * (1 - 2 * pad_ratio)
    scale = inner / MARK_SIZE
    draw_mark(d, S * pad_ratio, S * pad_ratio, scale, NAVY, WHITE)
    im.resize((size, size), Image.LANCZOS).save(path)


def og_card(path):
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(im)
    for i in range(0, W, 40):
        d.line([(i, 0), (i, H)], fill="#101a2c")
    for j in range(0, H, 40):
        d.line([(0, j), (W, j)], fill="#101a2c")
    draw_mark(d, 90, 150, 2.0, WHITE, LIME)
    head = ImageFont.truetype(str(FONT_HEAD), 104)
    ui = ImageFont.truetype(str(FONT_UI), 38)
    d.text((340, 170), "Grid", font=head, fill=WHITE)
    gw = d.textlength("Grid", font=head)
    d.text((340 + gw, 170), "Dare", font=head, fill=LIME)
    d.text((344, 300), "Create. Challenge. Conquer.", font=ui, fill="#CBD5E1")
    small = ImageFont.truetype(str(FONT_UI), 30)
    d.rounded_rectangle([90, 470, 640, 540], radius=18, fill=LIME)
    d.text((118, 482), "I made a puzzle for you. Can you solve it?", font=ImageFont.truetype(str(FONT_UI), 24), fill=NAVY)
    # True geometry: 8×8 board with the three black blocks of the original layout.
    bx, by, cell = 930, 372, 28
    d.rounded_rectangle([bx - 10, by - 10, bx + 8 * cell + 10, by + 8 * cell + 10], radius=16, fill="#121B2E", outline="#2C3A55", width=3)
    for r in range(8):
        for c in range(8):
            d.rounded_rectangle([bx + c * cell + 2, by + r * cell + 2, bx + (c + 1) * cell - 2, by + (r + 1) * cell - 2], radius=4, fill="#1A2540")
    for r, c, w, h in [(0, 0, 3, 1), (4, 2, 1, 2), (4, 7, 1, 1)]:
        d.rounded_rectangle([bx + c * cell + 2, by + r * cell + 2, bx + (c + w) * cell - 2, by + (r + h) * cell - 2], radius=4, fill="#05070c", outline=SLATE, width=2)
    del small
    im.save(path, optimize=True)


def main():
    BRAND.mkdir(parents=True, exist_ok=True)
    (OUT / "icons").mkdir(exist_ok=True)
    mark_svg(WHITE, LIME, BRAND / "griddare-mark-dark.svg")
    mark_svg(NAVY, LIME, BRAND / "griddare-mark-light.svg")
    mark_svg("currentColor", "currentColor", BRAND / "griddare-mark-mono.svg")
    mark_svg(NAVY, WHITE, BRAND / "griddare-app-icon.svg", bg=LIME, bg_radius=26, pad=20)
    mark_svg(NAVY, WHITE, OUT / "favicon.svg", bg=LIME, bg_radius=26, pad=20)
    lockup(WHITE, LIME, WHITE, LIME, BRAND / "griddare-logo-dark.svg")
    lockup(NAVY, LIME, NAVY, "#5E7D00", BRAND / "griddare-logo-light.svg")
    lockup("#000000", "#000000", "#000000", "#000000", BRAND / "griddare-logo-mono.svg")
    app_icon(512, BRAND / "griddare-app-icon-512.png")
    app_icon(192, OUT / "icons" / "icon-192.png")
    app_icon(512, OUT / "icons" / "icon-512.png")
    app_icon(512, OUT / "icons" / "maskable-512.png", pad_ratio=0.28, rounded=False)
    app_icon(180, OUT / "icons" / "apple-touch-icon.png", rounded=False)
    app_icon(32, OUT / "favicon.png", pad_ratio=0.14)
    og_card(BRAND / "og-card.png")
    print("brand assets written to", BRAND)


if __name__ == "__main__":
    main()
