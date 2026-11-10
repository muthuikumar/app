"""GridDare brand assets — approved "Blocked Grid" direction (Brand Book 08 Nov 2026).

Symbol: rounded puzzle-board outline with three charcoal obstacles (long bar, short bar, small square)
plus one electric-lime highlight. Symbolic only — never used for puzzle geometry.
Run: python3 /app/scripts/brand_assets_v2.py   (Pillow + fonttools; OFL fonts in scripts/fonts)
"""
import json
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
PUB = ROOT.parent / "frontend" / "public"
BRAND = PUB / "brand"
FONT_HEAD = ROOT / "fonts" / "Montserrat-ExtraBold.ttf"
FONT_UI = ROOT / "fonts" / "Poppins-Medium.ttf"

TOKENS = {
    "color": {"navy": "#0B1220", "lime": "#C8F542", "white": "#F8FAFC", "charcoal": "#3A3F46", "muted": "#94A3B8",
              "obstacle": {"top": "#6B7380", "bottom": "#3A3F46", "edge": "#8A93A0"}},
    "font": {"display": "Montserrat, system-ui, sans-serif", "body": "Poppins, system-ui, sans-serif"},
    "radius": {"control": "12px", "card": "16px"},
    "tagline": {"primary": "Set the Blocks. Solve the Dare.", "campaign": "Create. Challenge. Conquer."},
}
C = TOKENS["color"]

# Symbol geometry on a 100×100 canvas (outline + 4 inner bars).
FRAME = (5, 5, 90, 90, 14, 6)  # x, y, w, h, radius, stroke
BARS = [  # x, y, w, h, colour-key
    (12, 44, 12, 38, "charcoal"),
    (30, 70, 12, 12, "charcoal"),
    (50, 35, 35, 13, "lime"),
    (50, 54, 35, 13, "charcoal"),
]


def symbol_body(stroke, charcoal, lime, inner_fill="none"):
    x, y, w, h, r, s = FRAME
    parts = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{inner_fill}" stroke="{stroke}" stroke-width="{s}"/>']
    for bx, by, bw, bh, k in BARS:
        parts.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="2.5" fill="{lime if k == "lime" else charcoal}"/>')
    return "".join(parts)


def write_symbol(path, stroke=C["white"], charcoal=C["charcoal"], lime=C["lime"], bg=None, pad=0, bg_radius=0):
    size = 100 + 2 * pad
    bg_el = f'<rect width="{size}" height="{size}" rx="{bg_radius}" fill="{bg}"/>' if bg else ""
    path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="GridDare puzzle-board symbol">'
                    f'{bg_el}<g transform="translate({pad} {pad})">{symbol_body(stroke, charcoal, lime)}</g></svg>')


def text_path(text, font_path, size, x, y):
    font = TTFont(font_path)
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    s = size / font["head"].unitsPerEm
    pen = SVGPathPen(gs)
    cursor = 0
    for ch in text:
        name = cmap[ord(ch)]
        gs[name].draw(TransformPen(pen, (s, 0, 0, -s, x + cursor * s, y)))
        cursor += font["hmtx"][name][0]
    return pen.getCommands(), cursor * s


def write_horizontal(path, stroke, charcoal, lime, grid, dare, tag):
    gx = 128
    g_d, g_w = text_path("Grid", FONT_HEAD, 62, gx, 62)
    d_d, d_w = text_path("Dare", FONT_HEAD, 62, gx + g_w, 62)
    t_d, t_w = text_path(TOKENS["tagline"]["primary"], FONT_UI, 19, gx + 2, 92)
    w = gx + max(g_w + d_w, t_w) + 8
    path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} 100" role="img" aria-label="GridDare — Set the Blocks. Solve the Dare.">'
                    f'{symbol_body(stroke, charcoal, lime)}<path d="{g_d}" fill="{grid}"/><path d="{d_d}" fill="{dare}"/><path d="{t_d}" fill="{tag}"/></svg>')


def draw_symbol(d, ox, oy, k, stroke=C["white"], charcoal=C["charcoal"], lime=C["lime"]):
    x, y, w, h, r, s = FRAME
    d.rounded_rectangle([ox + (x) * k, oy + (y) * k, ox + (x + w) * k, oy + (y + h) * k], radius=r * k, outline=stroke, width=max(1, round(s * k)))
    for bx, by, bw, bh, key in BARS:
        d.rounded_rectangle([ox + bx * k, oy + by * k, ox + (bx + bw) * k, oy + (by + bh) * k], radius=2.5 * k, fill=lime if key == "lime" else charcoal)


def raster_icon(size, path, pad_ratio=0.16, rounded=True):
    ss = 4
    S = size * ss
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 0.22, fill=C["navy"])
    else:
        d.rectangle([0, 0, S, S], fill=C["navy"])
    k = S * (1 - 2 * pad_ratio) / 100
    draw_symbol(d, S * pad_ratio, S * pad_ratio, k, charcoal="#59606B" if size <= 64 else C["charcoal"])
    im.resize((size, size), Image.LANCZOS).save(path)


def horizontal_png(path):
    W, H = 1200, 300
    ss = 2
    im = Image.new("RGB", (W * ss, H * ss), C["navy"])
    d = ImageDraw.Draw(im)
    draw_symbol(d, 50 * ss, 40 * ss, 2.2 * ss)
    head = ImageFont.truetype(str(FONT_HEAD), 120 * ss)
    ui = ImageFont.truetype(str(FONT_UI), 38 * ss)
    d.text((320 * ss, 40 * ss), "Grid", font=head, fill=C["white"])
    d.text((320 * ss + d.textlength("Grid", font=head), 40 * ss), "Dare", font=head, fill=C["lime"])
    d.text((326 * ss, 200 * ss), TOKENS["tagline"]["primary"], font=ui, fill=C["white"])
    im.resize((W, H), Image.LANCZOS).save(path, optimize=True)


def og_card(path):
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), C["navy"])
    d = ImageDraw.Draw(im)
    draw_symbol(d, 90, 120, 2.0)
    head = ImageFont.truetype(str(FONT_HEAD), 104)
    d.text((330, 128), "Grid", font=head, fill=C["white"])
    d.text((330 + d.textlength("Grid", font=head), 128), "Dare", font=head, fill=C["lime"])
    d.text((336, 262), TOKENS["tagline"]["primary"], font=ImageFont.truetype(str(FONT_UI), 36), fill=C["white"])
    d.rounded_rectangle([90, 450, 680, 520], radius=18, fill=C["lime"])
    d.text((120, 465), "I made a puzzle for you. Can you solve it?", font=ImageFont.truetype(str(FONT_UI), 26), fill=C["navy"])
    bx, by, cell = 880, 310, 32
    d.rounded_rectangle([bx - 10, by - 10, bx + 8 * cell + 10, by + 8 * cell + 10], radius=16, fill="#121B2E", outline="#2C3A55", width=3)
    for r in range(8):
        for c in range(8):
            d.rounded_rectangle([bx + c * cell + 2, by + r * cell + 2, bx + (c + 1) * cell - 2, by + (r + 1) * cell - 2], radius=4, fill="#1A2540")
    for r, c, w, h in [(0, 0, 3, 1), (4, 2, 1, 2), (4, 7, 1, 1)]:  # real 8×8 starter layout
        d.rounded_rectangle([bx + c * cell + 2, by + r * cell + 2, bx + (c + w) * cell - 2, by + (r + h) * cell - 2], radius=4,
                            fill=C["obstacle"]["top"], outline=C["obstacle"]["edge"], width=2)
    im.save(path, optimize=True)


def main():
    BRAND.mkdir(parents=True, exist_ok=True)
    for old in BRAND.glob("griddare-*"):
        old.unlink()
    write_symbol(BRAND / "griddare-symbol.svg")
    write_symbol(BRAND / "griddare-symbol-light.svg", stroke=C["navy"], charcoal=C["charcoal"], lime="#7FA00F")
    write_symbol(BRAND / "griddare-symbol-monochrome.svg", stroke="currentColor", charcoal="currentColor", lime="currentColor")
    write_symbol(BRAND / "griddare-app-icon.svg", bg=C["navy"], pad=16, bg_radius=30)
    write_symbol(PUB / "favicon.svg", bg=C["navy"], pad=10, bg_radius=26, charcoal="#59606B")
    write_horizontal(BRAND / "griddare-horizontal.svg", C["white"], C["charcoal"], C["lime"], C["white"], C["lime"], C["white"])
    write_horizontal(BRAND / "griddare-horizontal-light.svg", C["navy"], C["charcoal"], "#7FA00F", C["navy"], C["navy"], C["navy"])
    horizontal_png(BRAND / "griddare-horizontal.png")
    raster_icon(512, BRAND / "griddare-app-icon-512.png")
    raster_icon(192, PUB / "icons" / "pwa-192.png")
    raster_icon(512, PUB / "icons" / "pwa-512.png")
    raster_icon(512, PUB / "icons" / "maskable-512.png", pad_ratio=0.24, rounded=False)
    raster_icon(180, PUB / "icons" / "apple-touch-icon.png", rounded=False)
    raster_icon(32, PUB / "favicon-32.png", pad_ratio=0.08)
    og_card(BRAND / "og-card.png")
    (BRAND / "brand-tokens.json").write_text(json.dumps(TOKENS, indent=2))
    for stale in [PUB / "icons" / "icon-192.png", PUB / "icons" / "icon-512.png", PUB / "favicon.png"]:
        stale.unlink(missing_ok=True)
    print("ok")


if __name__ == "__main__":
    main()
