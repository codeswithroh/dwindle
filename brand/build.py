from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).parent
PUBLIC = HERE.parent / "web" / "public"
FONT = HERE.parent / "web/node_modules/@fontsource-variable/urbanist/files/urbanist-latin-wght-normal.woff2"

WORD = "dwindle"
HEAVY, LIGHT = 900, 100
TRACKING = -0.045
INK, PAPER, RUST = "#17181c", "#ffffff", "#e2502a"
BARS = (92, 52, 26, 10)
GAP = 30


def svg(width: float, height: float, body: str, title: str = "Dwindle") -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:g} {height:g}" role="img" aria-label="{title}">'
        f"{body}</svg>\n"
    )


def word_path() -> tuple[str, tuple[float, float, float, float]]:
    font = TTFont(FONT)
    names = font.getBestCmap()
    em = font["head"].unitsPerEm
    commands, boxes = [], []
    x = 0.0
    for index, letter in enumerate(WORD):
        weight = HEAVY - (HEAVY - LIGHT) * index / (len(WORD) - 1)
        glyphs = font.getGlyphSet(location={"wght": weight})
        glyph = glyphs[names[ord(letter)]]
        outline, bounds = SVGPathPen(glyphs, ntos=lambda value: f"{value:.0f}"), BoundsPen(glyphs)
        for pen in (outline, bounds):
            glyph.draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        commands.append(outline.getCommands())
        boxes.append(bounds.bounds)
        x += glyph.width + TRACKING * em
    left, top, right, bottom = zip(*boxes)
    return "".join(commands), (min(left), min(top), max(right), max(bottom))


def wordmark(color: str) -> str:
    path, (left, top, right, bottom) = word_path()
    return svg(right - left, bottom - top, f'<path transform="translate({-left:g} {-top:g})" fill="{color}" d="{path}"/>')


def bars(size: int, height: int) -> str:
    x = (size - sum(BARS) - GAP * (len(BARS) - 1)) / 2
    y = (size - height) / 2
    drawn = []
    for index, width in enumerate(BARS):
        color = RUST if index == len(BARS) - 1 else PAPER
        drawn.append(f'<rect x="{x:g}" y="{y:g}" width="{width}" height="{height}" fill="{color}"/>')
        x += width + GAP
    return "".join(drawn)


def leaf(size: int, large: int, small: int) -> str:
    far = size
    return (
        f'<path fill="{INK}" d="M{large} 0H{far - small}Q{far} 0 {far} {small}V{far - large}'
        f'A{large} {large} 0 0 1 {far - large} {far}H{small}Q0 {far} 0 {far - small}V{large}A{large} {large} 0 0 1 {large} 0Z"/>'
    )


def mark() -> str:
    return svg(512, 512, leaf(512, 190, 28) + bars(512, 256))


def app_icon() -> str:
    return svg(512, 512, f'<rect width="512" height="512" fill="{INK}"/>' + bars(512, 256))


def main() -> None:
    (HERE / "wordmark.svg").write_text(wordmark(INK))
    (HERE / "wordmark-white.svg").write_text(wordmark(PAPER))
    (HERE / "app-icon.svg").write_text(app_icon())
    for target in (HERE, PUBLIC):
        (target / "mark.svg").write_text(mark())


if __name__ == "__main__":
    main()
