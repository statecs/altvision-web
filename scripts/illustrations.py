"""Generates the guide illustrations in public/illustrations/ as SVG files in
the AltVision palette. Edit a figure here, then run:

    python3 scripts/illustrations.py public/illustrations

The guides reference them as figure blocks in src/content/guides.json, which
also hold each figure's alt text, caption and size (keep the size in step
with the height passed to svg() below).

Each figure is also written as <name>-dark.svg for the dark theme: the same
drawing with the palette swapped (DARK below). Colours outside the palette,
such as wood and brick, stay as they are.
"""
import os, re, sys
from xml.sax.saxutils import escape

OUT = sys.argv[1]
W, H = 800, 450

PAPER = '#F4F7FC'
DEEP = '#E4ECF8'
WHITE = '#FFFFFF'
INK = '#131C2B'
SOFT = '#5A6B84'
AZURE = '#345A85'
BRIGHT = '#5B8FDC'
LINE = '#C3D1E6'
WARN = '#B3412E'
WARN_BG = '#F8E3DF'
OK_BG = '#DCE8F8'
# Panels that stay dark in both themes (a console, a badge) and their text:
# a hair off INK and PAPER, so the dark swap can tell them apart from
# ordinary ink and text
NIGHT = '#141D2C'
NIGHT_TEXT = '#F5F8FC'

# Dark theme counterparts, in step with the .dark colours in src/index.css
DARK = {
    PAPER: '#0E1522',
    DEEP: '#182234',
    WHITE: '#1E2A40',
    INK: '#E4EBF5',
    SOFT: '#98A9C0',
    AZURE: '#8DB4EC',
    BRIGHT: '#6F9FE6',
    LINE: '#33425C',
    WARN: '#F08A75',
    WARN_BG: '#3A2228',
    OK_BG: '#1F3150',
    NIGHT: '#070B13',
    NIGHT_TEXT: '#E4EBF5',
}
_DARK_RE = re.compile('|'.join(re.escape(c) for c in DARK), re.IGNORECASE)


def dark(doc):
    return _DARK_RE.sub(lambda m: DARK[m.group(0).upper()], doc)


SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
SERIF = "Georgia, 'Times New Roman', serif"
MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"


def t(x, y, s, size=18, weight=400, fill=INK, anchor='start', family=SANS, extra=''):
    return (f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="{anchor}" {extra}>{escape(s)}</text>')


def lines(x, y, rows, size=18, gap=None, **kw):
    gap = gap or round(size * 1.35)
    return ''.join(t(x, y + i * gap, r, size, **kw) for i, r in enumerate(rows))


def r(x, y, w, h, fill=WHITE, stroke=INK, sw=2, rx=10, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'


def line(x1, y1, x2, y2, stroke=INK, sw=2, extra=''):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" {extra}/>'


def arrow(x1, y1, x2, y2, stroke=INK, sw=2):
    return line(x1, y1, x2, y2, stroke, sw, 'marker-end="url(#arrow)"')


def photo(x, y, w, h, sky=OK_BG):
    """A simple landscape 'photo': sun and two hills."""
    return (r(x, y, w, h, fill=sky, stroke=INK, sw=2, rx=6)
            + f'<circle cx="{x + w * 0.72}" cy="{y + h * 0.32}" r="{min(w, h) * 0.11}" fill="{BRIGHT}"/>'
            + f'<path d="M{x + 2} {y + h - 2} L{x + w * 0.35} {y + h * 0.45} L{x + w * 0.6} {y + h * 0.75} L{x + w * 0.75} {y + h * 0.58} L{x + w - 2} {y + h - 2} Z" fill="{AZURE}"/>')


def check(cx, cy, fill=AZURE):
    return (f'<circle cx="{cx}" cy="{cy}" r="13" fill="{fill}"/>'
            f'<path d="M{cx - 6} {cy} l4 4.5 l8 -9" fill="none" stroke="{WHITE}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>')


def cross(cx, cy):
    return (f'<circle cx="{cx}" cy="{cy}" r="13" fill="{WARN}"/>'
            f'<path d="M{cx - 5} {cy - 5} l10 10 M{cx + 5} {cy - 5} l-10 10" stroke="{WHITE}" stroke-width="2.6" stroke-linecap="round"/>')


def svg(name, title, body, h=H):
    doc = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h}" width="{W}" height="{h}" role="img">
<title>{escape(title)}</title>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="{INK}"/></marker></defs>
<rect width="{W}" height="{h}" rx="18" fill="{DEEP}"/>
{body}
</svg>
'''
    with open(os.path.join(OUT, f'{name}.svg'), 'w') as f:
        f.write(doc)
    with open(os.path.join(OUT, f'{name}-dark.svg'), 'w') as f:
        f.write(dark(doc))


# 1. WordPress: two places to set alt text
def field(x, y, w, label, value, hl=False):
    return (t(x, y, label, 15, 600, AZURE if hl else SOFT)
            + r(x, y + 8, w, 34, fill=WHITE, stroke=AZURE if hl else LINE, sw=3 if hl else 1.5, rx=5)
            + (t(x + 10, y + 31, value, 15, 400, INK) if value else ''))

body = (
    t(40, 52, '1  Media library', 22, 700, INK, family=SERIF)
    + t(40, 78, 'The default for every new use of the image', 16, 400, SOFT)
    + r(40, 96, 340, 320)
    + photo(60, 116, 120, 90)
    + t(196, 140, 'bridge.jpg', 15, 600)
    + t(196, 162, '1600 × 1067', 14, 400, SOFT)
    + field(60, 236, 300, 'Alternative Text', 'Runners crossing a bridge', hl=True)
    + field(60, 300, 300, 'Title', 'bridge')
    + field(60, 364, 300, 'Caption', '')
    + t(420, 52, '2  Image block', 22, 700, INK, family=SERIF)
    + t(420, 78, 'Only this placement, in this post', 16, 400, SOFT)
    + r(420, 96, 340, 320)
    + r(440, 116, 170, 128, fill=WHITE, stroke=BRIGHT, sw=3, rx=4)
    + photo(450, 126, 150, 108)
    + r(624, 116, 116, 280, fill=PAPER, stroke=LINE, sw=1.5, rx=6)
    + t(636, 142, 'Block', 15, 700)
    + t(636, 178, 'Alternative', 14, 600, AZURE)
    + t(636, 196, 'text', 14, 600, AZURE)
    + r(636, 206, 92, 76, fill=WHITE, stroke=AZURE, sw=3, rx=5)
    + lines(644, 228, ['Runners', 'crossing a', 'bridge'], 13, 18)
    + line(440, 270, 610, 270, LINE, 6) + line(440, 292, 580, 292, LINE, 6) + line(440, 314, 600, 314, LINE, 6)
)
svg('wordpress-alt-text-fields', 'Where to set alt text in WordPress', body)


# 2. WCAG: what to write for each kind of image
cards = [
    ('Informative', 'Describe what', 'it shows', 'photo'),
    ('Decorative', 'Empty alt:', 'alt=""', 'wave'),
    ('Functional', 'Say what it', 'does', 'link'),
    ('Text in image', 'Repeat the', 'text', 'text'),
    ('Complex', 'Short alt + the', 'data in the page', 'chart'),
]
body = t(400, 60, 'WCAG 1.1.1: what to write for each kind of image', 24, 700, INK, 'middle', SERIF)
cw, gap, x0 = 136, 13, 26
for i, (name, a, b, icon) in enumerate(cards):
    x = x0 + i * (cw + gap)
    body += r(x, 96, cw, 244)
    ix, iy = x + 18, 118
    if icon == 'photo':
        body += photo(ix, iy, 100, 76)
    elif icon == 'wave':
        body += r(ix, iy, 100, 76, fill=PAPER, stroke=LINE, sw=1.5, rx=6)
        body += f'<path d="M{ix + 8} {iy + 40} q12 -16 24 0 t24 0 t24 0 t20 0" fill="none" stroke="{BRIGHT}" stroke-width="5" stroke-linecap="round"/>'
    elif icon == 'link':
        body += r(ix + 14, iy + 12, 72, 52, fill=INK, stroke=INK, rx=8)
        body += f'<circle cx="{ix + 46}" cy="{iy + 36}" r="12" fill="none" stroke="{WHITE}" stroke-width="3.5"/>'
        body += line(ix + 55, iy + 45, ix + 64, iy + 54, WHITE, 4)
    elif icon == 'text':
        body += r(ix, iy, 100, 76, fill=AZURE, stroke=INK, rx=6)
        body += t(ix + 50, iy + 36, 'SALE', 22, 800, WHITE, 'middle')
        body += t(ix + 50, iy + 60, '-30%', 18, 700, WHITE, 'middle')
    elif icon == 'chart':
        body += r(ix, iy, 100, 76, fill=WHITE, stroke=LINE, sw=1.5, rx=6)
        for j, hgt in enumerate([22, 36, 30, 52]):
            body += f'<rect x="{ix + 14 + j * 20}" y="{iy + 66 - hgt}" width="13" height="{hgt}" fill="{BRIGHT if j < 3 else AZURE}"/>'
    body += t(x + cw / 2, 232, name, 17, 700, INK, 'middle')
    body += line(x + 20, 250, x + cw - 20, 250, LINE, 1.5)
    is_code = b == 'alt=""'
    body += t(x + cw / 2, 286, a, 16, 400, INK, 'middle')
    body += t(x + cw / 2, 310, b, 16, 600 if is_code else 400, AZURE if is_code else INK, 'middle', MONO if is_code else SANS)
svg('wcag-image-types', 'What WCAG 1.1.1 asks for each kind of image', body, 370)


# 3. Good alt text: same image, different context
sofa = (
    f'<rect x="330" y="150" width="140" height="54" rx="12" fill="{WARN}"/>'
    f'<rect x="316" y="176" width="28" height="48" rx="8" fill="{WARN}"/>'
    f'<rect x="456" y="176" width="28" height="48" rx="8" fill="{WARN}"/>'
    f'<rect x="336" y="196" width="128" height="28" rx="6" fill="#C9614D"/>'
    + line(326, 224, 326, 240, INK, 4) + line(474, 224, 474, 240, INK, 4)
)
body = (
    t(400, 56, 'Same photo, different page, different alt text', 24, 700, INK, 'middle', SERIF)
    + r(300, 92, 200, 172, fill=OK_BG, stroke=INK, rx=8)
    + f'<rect x="300" y="240" width="200" height="24" fill="#C8B79A"/>'
    + r(300, 92, 200, 172, fill='none', stroke=INK, rx=8)
    + sofa
    + arrow(300, 230, 196, 290) + arrow(500, 230, 604, 290)
    + r(30, 300, 350, 120) + t(50, 330, 'On a furniture product page', 16, 700, AZURE)
    + lines(50, 362, ['"Red velvet three-seat sofa', 'with rounded arms"'], 18)
    + r(420, 300, 350, 120) + t(440, 330, 'In an article about lighting', 16, 700, AZURE)
    + lines(440, 362, ['"Afternoon sun from a tall', 'window falls across the sofa"'], 18)
)
svg('same-image-different-alt', 'The same photo needs different alt text in different contexts', body)


# 4. Find missing alt text
body = (
    r(40, 34, 720, 286, fill=WHITE)
    + f'<path d="M40 44 a10 10 0 0 1 10 -10 h700 a10 10 0 0 1 10 10 v26 h-720 z" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>'
    + ''.join(f'<circle cx="{62 + i * 18}" cy="52" r="5" fill="{LINE}"/>' for i in range(3))
    + r(130, 42, 420, 20, fill=WHITE, stroke=LINE, sw=1.5, rx=10)
    + t(144, 57, 'example.com/blog/summer-trip', 13, 400, SOFT)
    + line(70, 98, 330, 98, INK, 8) + line(70, 120, 260, 120, LINE, 6)
)
for i, (ok, label) in enumerate([(True, 'alt="Ferry in harbour"'), (False, 'No alt attribute'), (True, 'alt="" (decorative)')]):
    x = 70 + i * 228
    if ok:
        body += photo(x, 146, 196, 112)
        body += check(x + 182, 160)
        body += t(x, 284, label, 13, 400, SOFT, family=MONO)
    else:
        body += photo(x, 146, 196, 112)
        body += r(x - 6, 140, 208, 124, fill='none', stroke=WARN, sw=4, rx=8, extra='stroke-dasharray="10 6"')
        body += r(x + 40, 186, 120, 30, fill=WARN, stroke=WARN, rx=15)
        body += t(x + 100, 207, 'Missing alt', 15, 700, WHITE, 'middle')
        body += t(x, 284, label, 13, 700, WARN, family=MONO)
body += (
    r(40, 338, 720, 86, fill=NIGHT, stroke=NIGHT)
    + t(64, 372, "> document.querySelectorAll('img:not([alt])')", 16, 400, NIGHT_TEXT, family=MONO)
    + t(64, 402, '← NodeList [img]   1 image without alt', 16, 400, BRIGHT, family=MONO)
)
svg('find-missing-alt-text', 'A page check that flags an image without alt text', body)


# 5. Decorative decision tree
def node(x, y, w, h, rows, fill=WHITE, stroke=INK, color=INK, weight=600, size=17, family=SANS):
    out = r(x, y, w, h, fill=fill, stroke=stroke, rx=12)
    gap = round(size * 1.3)
    top = y + h / 2 - (len(rows) - 1) * gap / 2 + size * 0.35
    for i, row in enumerate(rows):
        out += t(x + w / 2, top + i * gap, row, size, weight, color, 'middle', family)
    return out

body = (
    node(220, 28, 360, 70, ['Is the image the only content', 'of a link or button?'])
    + arrow(330, 98, 200, 150) + t(244, 130, 'Yes', 16, 700, AZURE, 'end')
    + arrow(470, 98, 560, 150) + t(530, 130, 'No', 16, 700, AZURE)
    + node(40, 152, 300, 70, ['Describe where it goes', 'or what it does'], fill=OK_BG, stroke=AZURE, color=AZURE)
    + node(420, 152, 340, 70, ['Would a reader miss anything', 'if it were gone?'])
    + arrow(520, 222, 420, 290) + t(450, 260, 'Yes', 16, 700, AZURE, 'end')
    + arrow(660, 222, 680, 290) + t(682, 260, 'No', 16, 700, AZURE)
    + node(240, 292, 300, 70, ['Describe what it shows', '(informative)'], fill=OK_BG, stroke=AZURE, color=AZURE)
    + node(580, 292, 180, 70, ['alt=""', 'decorative'], fill=INK, stroke=INK, color=WHITE)
    + t(400, 412, 'Never leave the alt attribute out: a missing alt makes screen readers read the file name.', 15, 400, SOFT, 'middle')
)
svg('decorative-decision-tree', 'Deciding between descriptive and empty alt text', body)


# 6. SEO: stuffed vs descriptive
cake = lambda x, y: (
    r(x, y, 140, 104, fill=PAPER, stroke=INK, rx=6)
    + f'<path d="M{x + 28} {y + 82} L{x + 70} {y + 30} L{x + 112} {y + 82} Z" fill="#5B3A2E"/>'
    + f'<path d="M{x + 28} {y + 82} L{x + 70} {y + 30} L{x + 112} {y + 82}" fill="none" stroke="#2E1C15" stroke-width="5" stroke-linejoin="round"/>'
    + f'<circle cx="{x + 60}" cy="{y + 40}" r="6" fill="{WARN}"/><circle cx="{x + 76}" cy="{y + 44}" r="6" fill="{WARN}"/>'
    + line(x + 20, y + 88, x + 120, y + 88, INK, 3)
)
body = (
    t(400, 54, 'A keyword belongs in alt text only if it is true of the image', 23, 700, INK, 'middle', SERIF)
    + r(30, 86, 355, 330) + cross(355, 116)
    + t(52, 122, 'Keyword stuffing', 18, 700, WARN)
    + cake(52, 144)
    + lines(52, 290, ['alt="vegan cake, chocolate cake,', 'best vegan chocolate cake', 'recipe, easy cake"'], 15, 22, family=MONO, fill=SOFT,
            extra='text-decoration="line-through"')
    + t(52, 390, 'Ignored by search, tiring to hear', 15, 400, SOFT)
    + r(415, 86, 355, 330) + check(740, 116)
    + t(437, 122, 'Describes the image', 18, 700, AZURE)
    + cake(437, 144)
    + t(437, 290, 'alt="Slice of', 15, 400, INK, family=MONO)
    + f'<rect x="435" y="298" width="208" height="26" rx="4" fill="{OK_BG}"/>'
    + t(437, 316, 'vegan chocolate cake', 15, 700, AZURE, family=MONO)
    + t(437, 340, 'with dark ganache and', 15, 400, INK, family=MONO)
    + t(437, 362, 'fresh raspberries"', 15, 400, INK, family=MONO)
    + t(437, 390, 'Natural, specific, searchable', 15, 400, SOFT)
)
svg('seo-keywords-alt-text', 'Keyword-stuffed alt text compared with descriptive alt text', body)


# 7. Product gallery
def table_front(x, y):
    return (f'<rect x="{x + 18}" y="{y + 40}" width="124" height="14" rx="3" fill="#B98B57"/>'
            + line(x + 30, y + 54, x + 38, y + 96, '#8A6239', 6) + line(x + 130, y + 54, x + 122, y + 96, '#8A6239', 6))

def table_grain(x, y):
    return (f'<rect x="{x + 6}" y="{y + 6}" width="148" height="98" rx="4" fill="#C99A64"/>'
            + ''.join(f'<path d="M{x + 6} {y + 24 + i * 18} q40 -10 74 0 t74 0" fill="none" stroke="#9E7140" stroke-width="2.5"/>' for i in range(5)))

def table_scale(x, y):
    return (table_front(x, y) + r(x + 56, y + 22, 50, 18, fill=INK, stroke=INK, rx=2))

def table_room(x, y):
    return (table_front(x, y)
            + ''.join(f'<circle cx="{x + 40 + i * 27}" cy="{y + 28}" r="9" fill="{AZURE}"/>' for i in range(4)))

shots = [
    (table_front, 'Front view', ['Solid oak dining table,', 'front view, seats six']),
    (table_grain, 'Close-up', ['Oiled oak top showing', 'the natural grain']),
    (table_scale, 'Scale', ['Table with a laptop', 'on top, for scale']),
    (table_room, 'In use', ['Table set for dinner', 'with four people seated']),
]
body = t(400, 54, 'Every photo in a gallery says what is different about it', 23, 700, INK, 'middle', SERIF)
for i, (draw, label, alt) in enumerate(shots):
    x = 24 + i * 192
    body += r(x, 84, 176, 256)
    body += r(x + 8, 92, 160, 110, fill=PAPER, stroke=LINE, sw=1.5, rx=6)
    body += draw(x + 8, 92)
    body += t(x + 16, 232, f'{i + 1} / 4  ·  {label}', 14, 700, AZURE)
    body += line(x + 16, 246, x + 160, 246, LINE, 1.5)
    body += t(x + 16, 274, 'alt=', 14, 400, SOFT, family=MONO)
    body += lines(x + 16, 300, alt, 15, 22)
svg('product-gallery-alt-text', 'Distinct alt text for each photo in a product gallery', body, 370)


# 8. Charts: short alt + data in the page
bars = [('Jul', 1200), ('Aug', 1600), ('Sep', 2050)]
body = (
    t(400, 54, 'Charts need two layers', 24, 700, INK, 'middle', SERIF)
    + r(30, 84, 330, 336)
    + t(52, 116, 'Sign-ups, Q3', 16, 700)
    + line(70, 380, 330, 380, INK, 2) + line(70, 140, 70, 380, INK, 2)
)
for i, (m, v) in enumerate(bars):
    h = v / 2050 * 210
    x = 100 + i * 75
    body += f'<rect x="{x}" y="{380 - h}" width="48" height="{h}" fill="{BRIGHT if i < 2 else AZURE}"/>'
    body += t(x + 24, 402, m, 15, 400, SOFT, 'middle')
body += (
    t(394, 112, '1', 20, 800, AZURE, family=SERIF) + t(420, 112, 'Short alt text: the main point', 17, 700)
    + r(394, 126, 376, 96, fill=WHITE)
    + lines(412, 156, ['"Bar chart: sign-ups grew each', 'month in Q3, from 1,200 in July', 'to 2,050 in September"'], 15, 22)
    + t(394, 262, '2', 20, 800, AZURE, family=SERIF) + t(420, 262, 'The data, in the page', 17, 700)
    + r(394, 276, 376, 144, fill=WHITE)
    + t(414, 306, 'Month', 15, 700, SOFT) + t(750, 306, 'Sign-ups', 15, 700, SOFT, 'end')
)
for i, (m, v) in enumerate(bars):
    y = 340 + i * 30
    body += line(410, y - 22, 754, y - 22, LINE, 1.5)
    body += t(414, y, {'Jul': 'July', 'Aug': 'August', 'Sep': 'September'}[m], 16) + t(750, y, f'{v:,}', 16, 600, INK, 'end')
svg('chart-alt-text-layers', 'A chart with short alt text and the full data in a table', body)


# 9. Alt vs caption vs title
body = (
    t(400, 52, 'Who sees alt text, captions and titles', 24, 700, INK, 'middle', SERIF)
    + r(250, 84, 300, 300, fill=WHITE)
    + photo(270, 104, 260, 170)
    + t(270, 304, 'About 20,000 runners took part', 15, 400, INK)
    + t(270, 326, 'this year. Photo: A. Larsson', 15, 400, INK)
    + r(262, 286, 276, 52, fill='none', stroke=BRIGHT, sw=2.5, rx=6, extra='stroke-dasharray="6 4"')
    # tooltip
    + r(430, 228, 150, 34, fill=INK, stroke=INK, rx=6) + t(505, 250, 'bridge-marathon', 14, 400, PAPER, 'middle', MONO)
    + f'<path d="M470 196 l0 26 l7 -6 l5 11 l5 -2 l-5 -11 l9 0 z" fill="{WHITE}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
    # labels
    + r(26, 100, 196, 142, fill=OK_BG, stroke=AZURE)
    + t(44, 130, 'alt', 20, 800, AZURE, family=MONO)
    + lines(44, 160, ['Read by screen', 'readers. Replaces', 'the image.'], 16, 22)
    + arrow(222, 170, 268, 180)
    + r(26, 268, 196, 116, fill=WHITE, stroke=INK)
    + t(44, 298, 'caption', 20, 800, INK, family=MONO)
    + lines(44, 328, ['Visible to', 'everyone.'], 16, 22)
    + arrow(222, 320, 260, 314)
    + r(590, 120, 184, 142, fill=WARN_BG, stroke=WARN)
    + t(608, 150, 'title', 20, 800, WARN, family=MONO)
    + lines(608, 180, ['Hover tooltip.', 'Not on touch or', 'keyboard. Avoid.'], 16, 22)
    + arrow(590, 220, 584, 240)
    + t(400, 418, 'Alt describes the picture; the caption adds what the picture cannot show.', 15, 400, SOFT, 'middle')
)
svg('alt-caption-title', 'Where alt text, a caption and a title attribute appear', body)


# 10. EAA plan
steps = ['Find gaps', 'Fix templates', 'Fix content', 'Prevent new gaps', 'Publish statement']
notes = ['Check key pages', 'Logos, icons, buttons', 'Products, articles', 'Alt text on upload', 'How to report issues']
body = (
    t(400, 60, 'Getting images ready for the European Accessibility Act', 23, 700, INK, 'middle', SERIF)
    + r(256, 84, 288, 38, fill=INK, stroke=INK, rx=19)
    + t(400, 109, 'Applies since 28 June 2025', 16, 700, WHITE, 'middle')
)
for i, (label, note) in enumerate(zip(steps, notes)):
    cx = 92 + i * 154
    body += f'<circle cx="{cx}" cy="206" r="44" fill="{OK_BG if i == 0 else WHITE}" stroke="{AZURE}" stroke-width="3"/>'
    body += t(cx, 218, str(i + 1), 32, 800, AZURE, 'middle', SERIF)
    body += t(cx, 284, label, 15, 700, INK, 'middle')
    body += t(cx, 310, note, 14, 400, SOFT, 'middle')
    if i < 4:
        body += arrow(cx + 50, 206, cx + 106, 206, AZURE, 3)
body += (
    line(60, 344, 740, 344, LINE, 1.5)
    + t(400, 380, 'EN 301 549, built on WCAG level AA, is the usual way to show compliance', 16, 400, SOFT, 'middle')
)
svg('eaa-plan', 'Five steps to get images ready for the European Accessibility Act', body, 410)

# Category covers: big shapes and little text, so they read at card size
CH = 500


def pencil(x, y, angle=-35, length=230):
    return (f'<g transform="translate({x} {y}) rotate({angle})">'
            f'<rect x="0" y="-16" width="{length}" height="32" rx="4" fill="{BRIGHT}" stroke="{INK}" stroke-width="3"/>'
            f'<rect x="{length - 40}" y="-16" width="40" height="32" fill="{WARN_BG}" stroke="{INK}" stroke-width="3"/>'
            f'<path d="M0 -16 L-44 0 L0 16 Z" fill="#E9D3B4" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M-30 -5 L-44 0 L-30 5 Z" fill="{INK}"/>'
            '</g>')


# Writing alt text: a photo, the alt text being written beside it
body = (
    f'<circle cx="640" cy="110" r="150" fill="{OK_BG}"/>'
    + r(60, 90, 360, 270, fill=WHITE, stroke=INK, sw=3, rx=14)
    + photo(84, 114, 312, 222)
    + r(300, 250, 440, 150, fill=WHITE, stroke=INK, sw=3, rx=14)
    + t(330, 300, 'alt="', 30, 700, AZURE, family=MONO)
    + line(330, 340, 690, 340, INK, 10) + line(330, 372, 560, 372, INK, 10)
    + f'<rect x="572" y="360" width="6" height="26" fill="{AZURE}"/>'
    + pencil(600, 230, length=170)
    + r(70, 400, 150, 54, fill=INK, stroke=INK, rx=27)
    + t(145, 435, 'alt=""', 22, 700, PAPER, 'middle', MONO)
)
svg('category-writing', 'Writing alt text', body, CH)


# WordPress, stores and SEO: a shop page and an image search
body = (
    f'<circle cx="150" cy="420" r="170" fill="{OK_BG}"/>'
    + r(50, 60, 470, 380, fill=WHITE, stroke=INK, sw=3, rx=14)
    + f'<path d="M50 74 a14 14 0 0 1 14 -14 h442 a14 14 0 0 1 14 14 v30 h-470 z" fill="{PAPER}" stroke="{INK}" stroke-width="3"/>'
    + ''.join(f'<circle cx="{78 + i * 22}" cy="82" r="6" fill="{LINE}"/>' for i in range(3))
    + r(80, 130, 200, 160, fill=PAPER, stroke=LINE, sw=2, rx=8)
    + f'<rect x="100" y="190" width="160" height="22" rx="4" fill="#B98B57"/>'
    + line(116, 212, 126, 270, '#8A6239', 9) + line(244, 212, 234, 270, '#8A6239', 9)
    + line(310, 150, 480, 150, INK, 12) + line(310, 184, 440, 184, LINE, 9) + line(310, 212, 460, 212, LINE, 9)
    + r(310, 244, 130, 44, fill=INK, stroke=INK, rx=8)
    + line(80, 330, 480, 330, LINE, 9) + line(80, 360, 400, 360, LINE, 9) + line(80, 390, 440, 390, LINE, 9)
    + r(400, 170, 360, 64, fill=WHITE, stroke=INK, sw=3, rx=32)
    + f'<circle cx="440" cy="202" r="13" fill="none" stroke="{INK}" stroke-width="4"/>' + line(450, 212, 460, 222, INK, 5)
    + t(472, 211, 'oak dining table', 24, 500, INK)
    + ''.join(r(420 + i * 116, 262, 100, 78, fill=OK_BG, stroke=AZURE if i == 0 else LINE, sw=4 if i == 0 else 2, rx=8)
              + f'<rect x="{436 + i * 116}" y="{296}" width="68" height="12" rx="3" fill="#B98B57"/>'
              + line(444 + i * 116, 308, 448 + i * 116, 330, '#8A6239', 5) + line(496 + i * 116, 308, 492 + i * 116, 330, '#8A6239', 5)
              for i in range(3))
)
svg('category-wordpress-stores-seo', 'WordPress, stores and SEO', body, CH)


# Standards and testing: a checklist, a WCAG AA badge and a magnifier
body = (
    f'<circle cx="660" cy="400" r="160" fill="{OK_BG}"/>'
    + r(90, 50, 330, 410, fill=WHITE, stroke=INK, sw=3, rx=16)
    + r(185, 34, 140, 44, fill=AZURE, stroke=INK, sw=3, rx=10)
)
for i, ok in enumerate([True, True, False, True]):
    y = 130 + i * 82
    body += (check(140, y) if ok else cross(140, y)).replace('r="13"', 'r="20"').replace('stroke-width="2.6"', 'stroke-width="3.4"')
    body += line(180, y - 8, 380, y - 8, INK if ok else WARN, 10) + line(180, y + 16, 320 - (i % 2) * 40, y + 16, LINE, 8)
body += (
    f'<circle cx="590" cy="170" r="104" fill="{NIGHT}"/>'
    + f'<circle cx="590" cy="170" r="86" fill="none" stroke="{BRIGHT}" stroke-width="4"/>'
    + t(590, 160, 'WCAG', 26, 700, NIGHT_TEXT, 'middle')
    + t(590, 206, 'AA', 48, 800, BRIGHT, 'middle', SERIF)
    + f'<path d="M530 262 l-26 86 l40 -20 l22 36 l16 -84 z" fill="{AZURE}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
    + f'<path d="M650 262 l26 86 l-40 -20 l-22 36 l-16 -84 z" fill="{AZURE}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
    + f'<circle cx="590" cy="170" r="104" fill="none" stroke="{INK}" stroke-width="3"/>'
    + f'<circle cx="640" cy="380" r="58" fill="{WHITE}" stroke="{INK}" stroke-width="10"/>'
    + line(682, 422, 738, 478, INK, 18)
    + photo(608, 356, 64, 46)
)
svg('category-standards-testing', 'Standards and testing', body, CH)

print('ok')
