"""Generate lightweight, original SVG thumbnails for the game catalog.

The generated files are intentionally self-contained: no fonts, network requests,
or external image assets are required. AI-generated JPEGs in this directory take
precedence for the games that already have them.
"""
from __future__ import annotations

import html
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src" / "data" / "gamesCatalog.ts"
OUT = ROOT / "public" / "game-art"
OUT.mkdir(parents=True, exist_ok=True)


def read_games():
    source = CATALOG.read_text(encoding="utf-8")
    pattern = re.compile(
        r"\{\s*id: '([^']+)',\s*number: (\d+),\s*title: '([^']+)',[\s\S]*?"
        r"category: '([^']+)',[\s\S]*?accentHex: '([^']+)'"
    )
    games = [
        {"id": m.group(1), "number": int(m.group(2)), "title": m.group(3),
         "category": m.group(4), "accent": m.group(5)}
        for m in pattern.finditer(source)
    ]
    assert len(games) == 93, f"Expected 93 games, found {len(games)}"
    return games


PALETTES = {
    "cards": [("#123E32", "#071B18"), ("#3B2430", "#171322"), ("#173B4A", "#0B1B2A"), ("#49321B", "#1D1712")],
    "board": [("#153E35", "#091D1B"), ("#3C2B1B", "#19120D"), ("#252C51", "#11132A"), ("#17404A", "#0B1D25")],
    "family": [("#4B2525", "#1D1219"), ("#293C50", "#101A28"), ("#473021", "#1C1412"), ("#362747", "#17111F")],
    "kids": [("#4B2450", "#1B1530"), ("#174B50", "#0B2429"), ("#53321D", "#25170F"), ("#302B59", "#15132B")],
    "sports": [("#123E52", "#091C2B"), ("#194A38", "#0A211B"), ("#4B3220", "#21150E"), ("#302A55", "#14122A")],
    "brain": [("#302552", "#14132A"), ("#173E50", "#0B1D2A"), ("#422B4B", "#1D1225"), ("#1D4438", "#0C211C")],
}


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def rect(x, y, w, h, fill, rx=0, stroke="none", sw=0, opacity=1, transform=""):
    t = f' transform="{transform}"' if transform else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}"{t}/>'


def circle(cx, cy, r, fill, stroke="none", sw=0, opacity=1):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}"/>'


def ellipse(cx, cy, rx, ry, fill, opacity=1, transform=""):
    t = f' transform="{transform}"' if transform else ""
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" opacity="{opacity}"{t}/>'


def path(d, fill="none", stroke="none", sw=0, opacity=1, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def polygon(points, fill, stroke="none", sw=0, opacity=1):
    return f'<polygon points="{points}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}"/>'


def star(cx, cy, r, fill, opacity=1, rotation=0):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5 + math.radians(rotation)
        rr = r if i % 2 == 0 else r * 0.43
        pts.append(f"{cx + math.cos(a) * rr:.1f},{cy + math.sin(a) * rr:.1f}")
    return polygon(" ".join(pts), fill, opacity=opacity)


def suit(kind, x, y, size, color):
    s = size
    if kind == "diamond":
        return polygon(f"{x},{y-s} {x+s*0.72},{y} {x},{y+s} {x-s*0.72},{y}", color)
    if kind == "heart":
        return path(f"M {x} {y+s*0.85} C {x-s*1.1} {y+s*0.15}, {x-s*0.95} {y-s*0.75}, {x-s*0.42} {y-s*0.75} C {x-s*0.1} {y-s*0.75}, {x} {y-s*0.35}, {x} {y-s*0.2} C {x} {y-s*0.35}, {x+s*0.1} {y-s*0.75}, {x+s*0.42} {y-s*0.75} C {x+s*0.95} {y-s*0.75}, {x+s*1.1} {y+s*0.15}, {x} {y+s*0.85} Z", color)
    if kind == "spade":
        return path(f"M {x} {y-s} C {x-s*0.25} {y-s*0.35}, {x-s} {y-s*0.1}, {x-s*0.72} {y+s*0.35} C {x-s*0.48} {y+s*0.7}, {x-s*0.12} {y+s*0.42}, {x} {y+s*0.2} C {x+s*0.12} {y+s*0.42}, {x+s*0.48} {y+s*0.7}, {x+s*0.72} {y+s*0.35} C {x+s} {y-s*0.1}, {x+s*0.25} {y-s*0.35}, {x} {y-s} Z", color) + path(f"M {x-s*0.18} {y+s*0.25} L {x-s*0.35} {y+s*0.9} L {x+s*0.35} {y+s*0.9} L {x+s*0.18} {y+s*0.25} Z", color)
    # club
    return circle(x, y-s*0.42, s*0.42, color) + circle(x-s*0.42, y+s*0.05, s*0.42, color) + circle(x+s*0.42, y+s*0.05, s*0.42, color) + path(f"M {x-s*0.16} {y+s*0.18} L {x-s*0.32} {y+s*0.9} L {x+s*0.32} {y+s*0.9} L {x+s*0.16} {y+s*0.18} Z", color)


def card(x, y, w, h, rotation, accent, suit_kind="heart", face=False):
    cx, cy = x + w / 2, y + h / 2
    fill = "#FFF8E8" if face else "#F7E8C8"
    ink = "#243044" if suit_kind in ("spade", "club") else "#C43D55"
    return f'''<g transform="translate({x} {y}) rotate({rotation} {w/2} {h/2})" filter="url(#shadow)">
      {rect(0, 0, w, h, fill, 10, "#D6A84E", 2)}
      {rect(6, 6, w-12, h-12, "none", 7, accent, 1.5, 0.65)}
      {path(f"M 10 {h*0.28} Q {w/2} {h*0.08} {w-10} {h*0.28}", "none", accent, 1.2, 0.45)}
      {suit(suit_kind, w/2, h*0.53, min(w, h)*0.19, ink)}
      {suit(suit_kind, 13, 17, 5, ink)}
      {suit(suit_kind, w-13, h-17, 5, ink)}
    </g>'''


def dice(x, y, size, accent="#F7DC8B", rotation=0):
    dots = [(0.27, 0.27), (0.73, 0.27), (0.5, 0.5), (0.27, 0.73), (0.73, 0.73)]
    out = [f'<g transform="translate({x} {y}) rotate({rotation} {size/2} {size/2})" filter="url(#shadow)">', rect(0, 0, size, size, "#FFF4D6", 10, accent, 2)]
    out += [circle(size*a, size*b, size*0.065, "#6B4A24") for a, b in dots]
    out.append("</g>")
    return "".join(out)


def token(x, y, r, color, accent="#F7DC8B"):
    return circle(x, y, r, color, accent, 2) + circle(x, y, r*0.58, "none", "#FFFFFF", 1, 0.35)


def pawn(x, y, color, scale=1):
    return f'<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">{circle(0, -22, 10, color, "#FFF1C7", 1.5)}{path("M -9 -12 Q -18 10 -22 24 L 22 24 Q 18 10 9 -12 Z", color)}{ellipse(0, 25, 25, 7, "#000000", 0.22)}</g>'


def ball(x, y, r, color, accent="#FFFFFF"):
    return circle(x, y, r, color, accent, 1.5) + ellipse(x-r*0.25, y-r*0.3, r*0.28, r*0.16, "#FFFFFF", 0.45, f"rotate(-25 {x-r*0.25} {y-r*0.3})")


def board_grid(x, y, cell, rows, cols, colors, line="#FFFFFF"):
    out = [rect(x-5, y-5, cols*cell+10, rows*cell+10, "#111820", 12, "#D6A84E", 2)]
    for r in range(rows):
        for c in range(cols):
            color = colors[(r+c) % len(colors)]
            out.append(rect(x+c*cell, y+r*cell, cell, cell, color, 2, line, 0.7, 0.9))
    return "".join(out)


def animal(x, y, scale, color, accent="#FFF4D6"):
    return f'''<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">
      {ellipse(0, 20, 42, 28, color)}{circle(0, -12, 30, color)}
      {circle(-22, -35, 13, color)}{circle(22, -35, 13, color)}
      {circle(-22, -35, 7, accent, opacity=0.65)}{circle(22, -35, 7, accent, opacity=0.65)}
      {circle(-10, -16, 4, "#17202A")}{circle(10, -16, 4, "#17202A")}
      {path("M -7 0 Q 0 8 7 0", "none", "#17202A", 3)}
      {ellipse(0, 25, 20, 12, accent, 0.35)}
    </g>'''


def car(x, y, scale, color):
    return f'''<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">
      {path("M -65 10 L -48 -18 L 28 -18 L 55 10 L 65 10 L 65 35 L -65 35 Z", color)}
      {path("M -35 -15 L -20 -38 L 22 -38 L 40 -15 Z", "#BFE8F2")}
      {circle(-38, 35, 15, "#17202A", "#F7DC8B", 3)}{circle(40, 35, 15, "#17202A", "#F7DC8B", 3)}
      {rect(-55, 12, 18, 8, "#FFF2A6", 4)}{rect(38, 12, 18, 8, "#FFF2A6", 4)}
    </g>'''


def balloon(x, y, scale, color):
    return f'''<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">
      {ellipse(0, 0, 30, 39, color)}{polygon("-6,37 6,37 0,47", color)}
      {path("M 0 47 Q -18 65 0 82 Q 18 98 0 115", "none", "#F7DC8B", 2)}
      {ellipse(-9, -12, 7, 12, "#FFFFFF", 0.35)}
    </g>'''


def fish(x, y, scale, color):
    return f'''<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">
      {ellipse(0, 0, 45, 25, color)}{polygon("35,0 70,-25 70,25", color)}
      {circle(-20, -6, 4, "#17202A")}{path("M -5 -20 Q 5 -38 15 -20", color)}
    </g>'''


def book(x, y, scale, color):
    return f'''<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">
      {path("M -70 -45 Q -35 -58 0 -38 Q 35 -58 70 -45 L 70 50 Q 35 37 0 55 Q -35 37 -70 50 Z", color)}
      {path("M 0 -38 L 0 55", "none", "#F7DC8B", 3)}
      {path("M -55 -25 Q -30 -32 -10 -22 M 10 -22 Q 30 -32 55 -25 M -55 -5 Q -30 -12 -10 -2 M 10 -2 Q 30 -12 55 -5", "none", "#FFF4D6", 3, 0.65)}
    </g>'''


def puzzle_piece(x, y, size, color, rotation=0):
    return f'''<g transform="translate({x} {y}) rotate({rotation} {size/2} {size/2})" filter="url(#shadow)">
      {path(f"M 0 0 H {size*0.38} C {size*0.25} {-size*0.18} {size*0.62} {-size*0.18} {size*0.5} 0 H {size} V {size*0.38} C {size*1.18} {size*0.25} {size*1.18} {size*0.62} {size} {size*0.5} V {size} H 0 Z", color, "#FFF4D6", 2)}
    </g>'''


def trophy(x, y, scale, color="#F7C948"):
    return f'''<g transform="translate({x} {y}) scale({scale})" filter="url(#shadow)">
      {path("M -35 -45 H 35 V -10 Q 35 25 0 35 Q -35 25 -35 -10 Z", color, "#FFF0A6", 2)}
      {path("M -35 -35 Q -65 -35 -55 -5 Q -48 10 -32 5 M 35 -35 Q 65 -35 55 -5 Q 48 10 32 5", "none", color, 8)}
      {rect(-8, 32, 16, 30, color, 3)}{rect(-30, 58, 60, 12, color, 5)}
      {star(0, -10, 14, "#FFF4D6")}
    </g>'''


def icon_for(motif, accent, variant=0):
    """Original vector scene elements, centered around (320, 180)."""
    a = accent
    light = "#FFF4D6"
    dark = "#17202A"
    out = []
    # Card-based scenes use actual illustrated cards rather than repeated symbols.
    if motif in {"fan", "fan_red", "crown_cards", "tangled_cards", "card_sets", "joker_cards", "luxury_cards", "card_piles", "double_deck", "capture_cards", "ten_cards", "card_race", "arabic_cards", "mor_piles", "gulf_bidding", "estimate_cards", "penalty_cards"}:
        layouts = {
            "fan": [(-105, -65, -18), (0, -92, 0), (105, -65, 18)],
            "fan_red": [(-110, -55, -24), (-5, -90, -4), (100, -55, 22)],
            "crown_cards": [(-120, -45, -22), (-40, -85, -8), (40, -85, 8), (120, -45, 22)],
            "tangled_cards": [(-100, -70, -35), (-25, -40, 28), (65, -75, -12), (110, 15, 35)],
            "card_sets": [(-120, -65, -12), (-40, -65, 0), (40, -65, 0), (120, -65, 12)],
            "joker_cards": [(-105, -60, -18), (0, -85, 0), (105, -60, 18)],
            "luxury_cards": [(-110, -65, -20), (0, -95, 0), (110, -65, 20)],
            "card_piles": [(-110, -45, -10), (-55, -75, 8), (45, -75, -8), (110, -45, 10)],
            "double_deck": [(-115, -55, -22), (-45, -85, -8), (45, -85, 8), (115, -55, 22)],
            "capture_cards": [(-110, -55, -20), (0, -85, 0), (110, -55, 20)],
            "ten_cards": [(-125, -45, -18), (-75, -75, -8), (-25, -85, 0), (25, -85, 0), (75, -75, 8), (125, -45, 18)],
            "card_race": [(-125, 25, -25), (-55, -15, -12), (20, -55, 0), (95, -95, 12)],
            "arabic_cards": [(-110, -60, -20), (0, -90, 0), (110, -60, 20)],
            "mor_piles": [(-105, -50, -12), (0, -85, 0), (105, -50, 12)],
            "gulf_bidding": [(-110, -60, -20), (0, -90, 0), (110, -60, 20)],
            "estimate_cards": [(-110, -55, -15), (0, -85, 0), (110, -55, 15)],
            "penalty_cards": [(-110, -55, -20), (0, -85, 0), (110, -55, 20)],
        }
        positions = layouts[motif]
        suits = ["spade", "heart", "club", "diamond"]
        cards = []
        for i, (x, y, rot) in enumerate(positions):
            cards.append(card(x, y, 76, 112, rot, a, suits[(i + variant) % 4], face=(i == len(positions)//2)))
        # Layout coordinates are relative to the center of the 640×360 canvas.
        out.append(f'<g transform="translate(320 180)">{"".join(cards)}</g>')
        if motif in {"crown_cards", "luxury_cards", "gulf_bidding"}:
            out.append(f'<g transform="translate(320 54)">{polygon("-34,12 -42,-22 -16,-5 0,-35 16,-5 42,-22 34,12", a, light, 2)}</g>')
        if motif == "joker_cards":
            out.append(f'<g transform="translate(435 92) rotate(18)">{card(-38, -55, 76, 112, 0, "#F59E0B", "diamond", True)}</g>')
        if motif == "card_race":
            out.append(path("M 80 280 Q 320 220 560 80", "none", a, 5, 0.55, 'stroke-dasharray="10 14"'))
        return "".join(out)

    # Board and tabletop scenes.
    if motif in {"ludo", "parcheesi"}:
        out.append(board_grid(205, 65, 58, 4, 4, ["#F7DC8B", "#E76F51", "#2A9D8F", "#457B9D"]))
        out.append(rect(275, 135, 90, 90, "#FFF4D6", 12, a, 3))
        for i, color in enumerate(["#E76F51", "#2A9D8F", "#457B9D", "#F4A261"]):
            out.append(pawn(235 + (i % 2)*170, 105 + (i // 2)*150, color, 0.65))
        out.append(dice(450, 235, 54, a, 12))
        return "".join(out)
    if motif == "chess":
        out.append(board_grid(190, 55, 52, 4, 4, ["#E9D8B4", "#6B4530"]))
        out.append(f'<g transform="translate(320 170)" filter="url(#shadow)">{polygon("-35,65 -25,-20 -12,-20 -20,-55 0,-75 20,-55 12,-20 25,-20 35,65", "#FFF4D6", a, 3)}{rect(-42, 62, 84, 14, a, 6)}</g>')
        out.append(pawn(245, 235, "#E76F51", 0.7) + pawn(395, 235, "#2A9D8F", 0.7))
        return "".join(out)
    if motif == "checkers":
        out.append(board_grid(200, 55, 60, 4, 4, ["#E9D8B4", "#6B4530"]))
        for i in range(8):
            out.append(token(230 + (i % 4)*60, 85 + (i // 4)*120, 18, "#E76F51" if i % 2 else "#17202A"))
        out.append(token(395, 205, 22, "#F7C948"))
        return "".join(out)
    if motif == "domino":
        for i, (x, y, rot) in enumerate([(185, 90, -18), (275, 65, 0), (365, 65, 0), (455, 90, 18)]):
            out.append(f'<g transform="translate({x} {y}) rotate({rot} 35 70)" filter="url(#shadow)">{rect(0, 0, 70, 140, "#FFF4D6", 10, a, 2)}{path("M 0 70 H 70", "none", a, 2)}{circle(20, 25, 7, dark)}{circle(50, 45, 7, "#C43D55")}{circle(25, 105, 7, "#2A9D8F")}{circle(50, 115, 7, dark)}</g>')
        return "".join(out)
    if motif == "backgammon":
        out.append(rect(145, 70, 350, 220, "#8B5A2B", 18, "#F7DC8B", 3))
        for i in range(8):
            color = "#F7DC8B" if i % 2 else "#E76F51"
            out.append(polygon(f"{160+i*40},85 {200+i*40},85 {180+i*40},175", color, opacity=0.85))
            out.append(polygon(f"{160+i*40},275 {200+i*40},275 {180+i*40},185", color, opacity=0.85))
        out.append(dice(275, 145, 48, a, -12) + dice(340, 145, 48, a, 14))
        return "".join(out)
    if motif == "jackaroo":
        out.append(path("M 130 250 Q 320 80 510 250", "none", a, 12, 0.65))
        for i, color in enumerate(["#E76F51", "#F7C948", "#2A9D8F", "#457B9D"]):
            out.append(ball(190 + i*85, 210 - (i % 2)*70, 22, color))
        out.append(card(275, 65, 90, 125, 0, a, "club", True))
        return "".join(out)
    if motif in {"mahjong", "okey"}:
        for i in range(7):
            x = 145 + (i % 4)*90
            y = 80 + (i // 4)*105
            color = [a, "#2A9D8F", "#E76F51", "#457B9D"][i % 4]
            out.append(f'<g transform="translate({x} {y}) rotate({(i%3-1)*8} 35 45)" filter="url(#shadow)">{rect(0, 0, 70, 90, "#FFF4D6", 9, color, 3)}{rect(12, 12, 46, 66, color, 6, opacity=0.35)}{circle(35, 45, 13, color)}</g>')
        return "".join(out)
    if motif == "property":
        out.append(rect(170, 65, 300, 220, "#F7E8C8", 16, a, 3))
        for i, color in enumerate(["#E76F51", "#2A9D8F", "#457B9D"]):
            out.append(rect(195 + i*90, 95, 70, 115, color, 8, light, 2))
            out.append(polygon(f"{195+i*90},95 {230+i*90},65 {265+i*90},95", light))
            out.append(rect(218 + i*90, 145, 24, 65, dark, 4))
        out.append(token(475, 245, 28, "#F7C948") + token(510, 210, 20, "#F7C948"))
        return "".join(out)

    # Family and children's scenes: a large, recognizable illustrated object.
    if motif in {"masks", "paint", "categories", "quiz", "battleship", "connect4", "color_cards", "snakes", "letters", "dots", "mafia", "tictactoe", "picture", "who", "reaction", "proverb", "taboo", "memory", "memory_pairs", "coloring", "jigsaw", "shapes", "animals", "maze", "differences", "hidden", "connect_dots", "math", "build_words", "visual_memory", "cars", "balloons", "blocks", "fishing", "treasure", "story", "complete_drawing", "guess_animals", "flags", "multiplication", "geometry", "adventure", "cooking", "shopping", "farm", "city", "kids_trivia"}:
        # Soft stage and unique decorative accents.
        out.append(ellipse(320, 285, 190, 24, "#000000", 0.22))
        if motif in {"masks", "mafia", "who", "taboo"}:
            out.append(f'<g transform="translate(245 165) rotate(-12)" filter="url(#shadow)">{path("M -65 -55 Q 0 -85 65 -55 L 50 45 Q 0 85 -50 45 Z", a, light, 3)}{circle(-25, -10, 8, dark)}{circle(25, -10, 8, dark)}{path("M -25 25 Q 0 45 25 25", "none", dark, 4)}</g>')
            out.append(f'<g transform="translate(400 175) rotate(12)" filter="url(#shadow)">{path("M -65 -55 Q 0 -85 65 -55 L 50 45 Q 0 85 -50 45 Z", "#457B9D", light, 3)}{circle(-25, -10, 8, dark)}{circle(25, -10, 8, dark)}{path("M -25 25 Q 0 5 25 25", "none", dark, 4)}</g>')
        elif motif in {"paint", "coloring", "complete_drawing"}:
            out.append(f'<g transform="translate(320 175) rotate(-12)" filter="url(#shadow)">{rect(-105, -75, 210, 150, "#FFF4D6", 14, a, 3)}{path("M -75 35 Q -35 -45 0 20 Q 35 -65 75 25", "none", "#E76F51", 7)}{circle(-45, -25, 15, "#F7C948")}{circle(45, -25, 15, "#2A9D8F")}</g>')
            out.append(path("M 450 70 L 390 220", "none", "#8B5A2B", 12) + polygon("385,225 400,210 410,235", "#F7C948"))
        elif motif in {"battleship"}:
            out.append(board_grid(190, 65, 65, 3, 3, ["#BFE8F2", "#2A9D8F"]))
            out.append(f'<g transform="translate(320 180)" filter="url(#shadow)">{path("M -100 20 H 100 L 65 55 H -65 Z", "#8B5A2B")}{rect(-45, -25, 90, 45, light, 5)}{rect(-15, -60, 30, 35, a, 4)}{path("M 0 -60 V -105", "none", dark, 4)}{polygon("0,-105 55,-88 0,-72", "#E76F51")}</g>')
        elif motif in {"connect4"}:
            out.append(board_grid(190, 55, 65, 4, 4, ["#457B9D", "#2A9D8F"]))
            for i, color in enumerate(["#F7C948", "#E76F51", "#F7C948", "#E76F51"]):
                out.append(circle(255 + i*65, 220, 24, color, light, 2))
        elif motif in {"snakes"}:
            out.append(board_grid(180, 55, 70, 3, 3, ["#F7DC8B", "#E9D8B4"]))
            out.append(path("M 170 250 Q 250 150 330 240 T 500 120", "none", "#2A9D8F", 18) + path("M 170 250 Q 250 150 330 240 T 500 120", "none", light, 3))
            out.append(path("M 220 230 L 280 80 M 250 230 L 310 80 M 280 230 L 340 80", "none", "#8B5A2B", 7))
        elif motif == "color_cards":
            for i, color in enumerate(["#E76F51", "#F7C948", "#2A9D8F", "#457B9D"]):
                out.append(card(175 + i*72, 85 + (i % 2)*35, 68, 105, (i-1.5)*9, color, ["heart", "diamond", "club", "spade"][i], face=True))
        elif motif == "jigsaw":
            for i, color in enumerate([a, "#F7C948", "#2A9D8F", "#E76F51"]):
                out.append(puzzle_piece(190 + (i % 2)*125, 75 + (i // 2)*105, 105, color, (i-1.5)*7))
            out.append(star(320, 175, 28, light, 0.75))
        elif motif == "shapes":
            out.append(circle(235, 145, 48, a, light, 3) + rect(315, 100, 95, 95, "#F7C948", 12, light, 3))
            out.append(polygon("205,265 265,175 325,265", "#E76F51", light, 3))
            out.append(polygon("390,175 425,155 460,175 460,215 425,235 390,215", "#2A9D8F", light, 3))
        elif motif in {"letters", "build_words", "multiplication", "math"}:
            for i, color in enumerate([a, "#E76F51", "#2A9D8F", "#457B9D", "#F7C948"]):
                x = 175 + (i % 3)*105
                y = 85 + (i // 3)*105
                out.append(f'<g transform="translate({x} {y}) rotate({(i%3-1)*10} 40 40)" filter="url(#shadow)">{rect(0, 0, 80, 80, color, 14, light, 2)}{circle(40, 40, 15, light, opacity=0.65)}</g>')
        elif motif in {"dots", "tictactoe", "visual_memory", "geometry"}:
            out.append(board_grid(200, 55, 60, 4, 4, ["#F7E8C8", "#D9C7A7"]))
            for i in range(5):
                out.append(circle(230 + (i % 3)*60, 85 + (i // 3)*60, 9, a))
            out.append(path("M 230 85 L 290 145 L 350 85 M 290 145 L 350 205", "none", "#E76F51", 6))
        elif motif in {"picture", "differences", "hidden", "kids_trivia"}:
            out.append(f'<g transform="translate(320 170)" filter="url(#shadow)">{rect(-120, -85, 240, 170, "#BFE8F2", 14, light, 3)}{circle(-55, -30, 28, "#F7C948")}{path("M -120 55 L -35 -25 L 20 35 L 65 -10 L 120 55 V 85 H -120 Z", "#2A9D8F")}</g>')
            out.append(circle(440, 230, 38, "none", a, 8) + path("M 465 255 L 510 300", "none", a, 10))
        elif motif in {"cars"}:
            out.append(car(320, 180, 1.25, a) + star(175, 85, 20, "#F7C948") + star(470, 100, 16, "#F7C948"))
        elif motif in {"balloons"}:
            for i, color in enumerate(["#E76F51", "#F7C948", "#2A9D8F", "#457B9D", a]):
                out.append(balloon(190 + i*65, 125 + (i % 2)*45, 0.85, color))
        elif motif in {"blocks"}:
            for i, color in enumerate([a, "#E76F51", "#F7C948", "#2A9D8F", "#457B9D"]):
                out.append(rect(190 + (i % 3)*90, 210 - (i // 3)*75, 75, 65, color, 8, light, 2))
            out.append(polygon("190,135 265,60 340,135", a, light, 2))
        elif motif in {"fishing"}:
            out.append(fish(350, 190, 1.2, a) + fish(220, 110, 0.75, "#F7C948"))
            out.append(path("M 130 260 Q 320 210 510 260", "none", "#457B9D", 12))
        elif motif in {"treasure", "adventure"}:
            out.append(f'<g transform="translate(320 190)" filter="url(#shadow)">{rect(-90, -35, 180, 100, "#8B5A2B", 12, a, 3)}{path("M -90 -35 Q 0 -120 90 -35", "#B87333", a, 3)}{rect(-12, -5, 24, 35, "#F7C948", 5)}{star(0, 65, 20, "#F7C948")}</g>')
        elif motif in {"story"}:
            out.append(book(320, 175, 1.25, a))
        elif motif in {"flags"}:
            for i, color in enumerate(["#E76F51", "#2A9D8F", "#457B9D", "#F7C948"]):
                out.append(path(f"M {190+i*85} 250 V 75", "none", light, 5) + polygon(f"{190+i*85},75 {250+i*85},95 {190+i*85},125", color))
        elif motif in {"farm"}:
            out.append(rect(170, 220, 300, 45, "#8B5A2B", 8) + animal(250, 150, 0.8, "#F7C948") + animal(400, 150, 0.8, a))
            out.append(path("M 320 250 V 100 M 320 150 L 270 110 M 320 175 L 370 135", "none", "#2A9D8F", 8))
        elif motif in {"city"}:
            for i, (x, h, color) in enumerate([(170, 120, a), (250, 180, "#457B9D"), (340, 145, "#E76F51"), (430, 200, "#2A9D8F")]):
                out.append(rect(x, 260-h, 65, h, color, 5, light, 2))
                for yy in range(260-h+20, 245, 30):
                    out.append(rect(x+12, yy, 12, 12, "#FFF4D6", 2, opacity=0.7) + rect(x+40, yy, 12, 12, "#FFF4D6", 2, opacity=0.7))
        elif motif in {"cooking", "shopping"}:
            out.append(f'<g transform="translate(320 180)" filter="url(#shadow)">{ellipse(0, 30, 115, 45, "#F7E8C8", 1, )}{ellipse(0, 20, 100, 35, a)}{circle(-40, 10, 18, "#E76F51")}{circle(0, 5, 18, "#2A9D8F")}{circle(40, 10, 18, "#F7C948")}</g>')
            out.append(ball(180, 100, 22, "#E76F51") + ball(460, 100, 22, "#2A9D8F"))
        elif motif in {"animals", "guess_animals", "animal"}:
            out.append(animal(250, 175, 1.1, a) + animal(405, 175, 1.1, "#F7C948"))
        elif motif in {"maze", "connect_dots", "reaction"}:
            out.append(board_grid(190, 60, 65, 3, 3, ["#F7E8C8", "#D9C7A7"]))
            out.append(path("M 210 250 V 120 H 280 V 190 H 350 V 100 H 460", "none", a, 10))
            out.append(star(460, 100, 24, "#F7C948"))
        elif motif in {"memory", "memory_pairs"}:
            for i, color in enumerate([a, "#E76F51", "#2A9D8F", "#457B9D"]):
                out.append(f'<g transform="translate({190+i*85} 100) rotate({(i-1.5)*8} 35 55)" filter="url(#shadow)">{rect(0, 0, 70, 110, color, 10, light, 2)}{circle(35, 55, 18, light, opacity=0.6)}</g>')
        elif motif in {"categories", "quiz"}:
            out.append(trophy(320, 165, 1.1, a))
            for i, color in enumerate(["#E76F51", "#2A9D8F", "#457B9D"]):
                out.append(rect(170 + i*110, 245, 85, 35, color, 8, light, 2))
        elif motif in {"proverb"}:
            out.append(book(320, 180, 1.1, a) + path("M 170 90 Q 320 20 470 90", "none", "#F7C948", 5))
        else:
            out.append(star(320, 170, 85, a) + circle(320, 170, 48, light, opacity=0.35))
        return "".join(out)

    # Sports scenes.
    if motif in {"pool8", "pool9"}:
        out.append(ellipse(320, 190, 220, 115, "#0E6B4F", 1) + ellipse(320, 190, 195, 92, "#128363", 1) + ellipse(320, 190, 195, 92, "none", 1))
        out.append(f'<ellipse cx="320" cy="190" rx="195" ry="92" fill="none" stroke="{a}" stroke-width="5"/>')
        colors = ["#F7C948", "#E76F51", "#457B9D", "#2A9D8F", "#F7E8C8", "#8B5CF6"]
        for i, color in enumerate(colors):
            out.append(ball(220 + (i % 3)*95, 155 + (i // 3)*75, 22, color))
        out.append(circle(320, 190, 28, dark, light, 2) + f'<text x="320" y="200" text-anchor="middle" fill="{light}" font-size="28" font-family="Arial">8</text>' if motif == "pool8" else ball(410, 220, 25, "#F7C948"))
        out.append(path("M 110 280 L 250 210", "none", "#8B5A2B", 10))
        return "".join(out)
    if motif == "air_hockey":
        out.append(rect(150, 65, 340, 230, "#BFE8F2", 18, a, 4) + rect(170, 85, 300, 190, "#E8F8F5", 12, "#FFFFFF", 2))
        out.append(path("M 320 85 V 275", "none", "#E76F51", 4))
        out.append(circle(320, 180, 38, "none", a, 4) + ball(320, 180, 15, dark))
        out.append(circle(230, 145, 25, a, light, 3) + circle(410, 215, 25, "#E76F51", light, 3))
        return "".join(out)
    if motif == "pingpong":
        out.append(ellipse(320, 235, 180, 35, "#0B1117", 0.3) + rect(190, 105, 260, 125, "#2A9D8F", 12, light, 3) + path("M 320 105 V 230", "none", light, 3))
        out.append(ball(390, 145, 15, light) + f'<g transform="translate(220 180) rotate(-25)">{ellipse(0, 0, 42, 52, a)}{rect(-8, 40, 16, 75, "#8B5A2B", 6)}</g>')
        return "".join(out)
    if motif == "penalty":
        out.append(rect(160, 75, 320, 210, "#2A9D8F", 12, light, 3) + path("M 200 75 V 285 M 440 75 V 285 M 200 75 H 440", "none", light, 5))
        out.append(ball(320, 245, 24, light) + f'<g transform="translate(320 110)">{circle(0, 0, 30, "#F7C948")}{rect(-45, 25, 90, 18, dark, 8)}</g>')
        return "".join(out)
    if motif == "bowling":
        out.append(path("M 220 275 L 280 75 H 360 L 420 275 Z", "#D9C7A7", a, 3))
        for i, color in enumerate([light, a, "#E76F51"]):
            out.append(f'<g transform="translate({275+i*45} {125+(i%2)*20})" filter="url(#shadow)">{ellipse(0, 0, 18, 35, color)}{circle(0, -35, 15, color)}</g>')
        out.append(ball(320, 250, 28, dark))
        return "".join(out)
    if motif == "darts":
        for r, color in [(105, "#E76F51"), (75, light), (45, a), (18, "#F7C948")]:
            out.append(circle(320, 170, r, color, dark, 2))
        out.append(path("M 120 280 L 300 185", "none", "#8B5A2B", 7) + polygon("300,185 330,175 315,200", light))
        return "".join(out)
    if motif == "golf":
        out.append(path("M 130 260 Q 250 100 510 220", "none", "#2A9D8F", 35) + path("M 130 260 Q 250 100 510 220", "none", light, 3))
        out.append(ball(260, 170, 18, light) + path("M 450 90 V 220", "none", light, 5) + polygon("450,90 510,110 450,135", a))
        return "".join(out)

    # Brain and puzzle scenes.
    if motif == "sudoku":
        out.append(board_grid(190, 45, 58, 5, 5, ["#F7E8C8", "#E9D8B4"]))
        for i in range(12):
            out.append(circle(215 + (i % 5)*58, 70 + (i // 5)*58, 8, [a, "#E76F51", "#2A9D8F"][i % 3]))
        return "".join(out)
    if motif == "2048":
        for i, color in enumerate([a, "#E76F51", "#F7C948", "#2A9D8F", "#457B9D", "#8B5CF6"]):
            out.append(f'<g transform="translate({175+(i%3)*105} {70+(i//3)*105}) rotate({(i%3-1)*8} 40 40)" filter="url(#shadow)">{rect(0, 0, 80, 80, color, 12, light, 2)}{circle(40, 40, 15, light, opacity=0.55)}</g>')
        return "".join(out)
    if motif == "block_puzzle":
        out.append(board_grid(190, 55, 60, 4, 4, ["#F7E8C8", "#D9C7A7"]))
        for i, color in enumerate([a, "#E76F51", "#2A9D8F", "#457B9D"]):
            out.append(rect(215 + (i % 2)*120, 80 + (i // 2)*120, 85, 45, color, 7, light, 2))
        return "".join(out)
    if motif == "match3":
        for i, color in enumerate(["#E76F51", "#F7C948", "#2A9D8F", "#457B9D", a, "#8B5CF6"]):
            out.append(polygon(f"{190+(i%3)*115},{100+(i//3)*120} {225+(i%3)*115},{75+(i//3)*120} {260+(i%3)*115},{100+(i//3)*120} {245+(i%3)*115},{145+(i//3)*120} {205+(i%3)*115},{145+(i//3)*120}", color, light, 2))
        return "".join(out)
    if motif in {"crossword", "word_search"}:
        out.append(board_grid(175, 50, 58, 4, 4, ["#F7E8C8", "#D9C7A7"]))
        for i in range(8):
            out.append(rect(195 + (i % 4)*58, 70 + (i // 4)*116, 35, 35, [a, "#E76F51", "#2A9D8F"][i % 3], 5, opacity=0.65))
        out.append(circle(455, 225, 35, "none", a, 7) + path("M 480 250 L 520 290", "none", a, 9))
        return "".join(out)
    if motif == "minesweeper":
        out.append(board_grid(190, 55, 60, 4, 4, ["#F7E8C8", "#D9C7A7"]))
        for i in range(5):
            x, y = 220 + (i % 3)*60, 85 + (i // 3)*120
            out.append(circle(x, y, 17, dark) + path(f"M {x-12} {y-12} L {x+12} {y+12} M {x+12} {y-12} L {x-12} {y+12}", "none", a, 3))
        out.append(polygon("420,80 470,95 420,110", "#E76F51") + path("M 420 80 V 160", "none", light, 4))
        return "".join(out)
    if motif in {"solitaire", "spider"}:
        for i in range(7):
            out.append(card(145 + i*48, 75 + (i % 2)*25, 62, 92, (i-3)*4, a, ["spade", "heart", "club", "diamond"][i % 4], face=i % 2 == 0))
        if motif == "spider":
            out.append(path("M 150 250 Q 320 190 490 250", "none", a, 6, 0.6))
        return "".join(out)
    if motif == "color_sort":
        for i, color in enumerate(["#E76F51", "#F7C948", "#2A9D8F", "#457B9D"]):
            out.append(f'<g transform="translate({190+i*85} 90) rotate({(i-1.5)*8} 30 100)" filter="url(#shadow)">{rect(0, 0, 60, 180, "#FFFFFF", 25, light, 3, 0.35)}{rect(8, 65, 44, 105, color, 18)}{circle(30, 45, 18, color)}</g>')
        return "".join(out)

    # A final unique fallback for any future catalog addition.
    out.append(star(320, 170, 85, a) + circle(320, 170, 48, light, opacity=0.35))
    return "".join(out)


def motif_for(game):
    # Explicit scene assignment keeps every catalog entry visually intentional.
    mapping = {
        "tarneeb": "fan", "tarneeb-41": "fan_red", "trix": "crown_cards", "trix-complex": "tangled_cards",
        "hand": "card_sets", "saudi-hand": "joker_cards", "baloot": "luxury_cards", "arbaameya": "card_piles",
        "pinochle": "double_deck", "basra": "capture_cards", "concan": "ten_cards", "tanj": "card_race",
        "ludo": "ludo", "chess": "chess", "checkers": "checkers", "domino": "domino", "backgammon": "backgammon",
        "jackaroo": "jackaroo", "parcheesi": "parcheesi", "mahjong": "mahjong", "okey": "okey", "bank-al-hazz": "property",
        "charades": "masks", "draw-and-guess": "paint", "categories-stop": "categories", "trivia": "quiz",
        "battleship": "battleship", "connect4": "connect4", "uno-colors": "color_cards", "snakes-ladders": "snakes",
        "word-builder-family": "letters", "dots-and-boxes": "dots", "mafia": "mafia", "tic-tac-toe": "tictactoe",
        "picture-quiz": "picture", "who-am-i": "who", "reaction-reflex": "reaction", "proverbs-guess": "proverb",
        "taboo-word": "taboo", "memory-sequence": "memory", "kids-memory": "memory_pairs", "coloring-studio": "coloring",
        "kids-jigsaw": "jigsaw", "shape-color-match": "shapes", "animal-sounds": "animals", "maze-race": "maze",
        "spot-differences": "differences", "hidden-objects": "hidden", "connect-dots": "connect_dots",
        "kids-arithmetic": "math", "order-letters": "letters", "kids-build-words": "build_words",
        "visual-memory": "visual_memory", "kids-car-race": "cars", "balloon-pop": "balloons", "kids-blocks": "blocks",
        "kids-fishing": "fishing", "treasure-hunt": "treasure", "story-sequence": "story", "complete-drawings": "complete_drawing",
        "guess-animals": "guess_animals", "flags-quiz": "flags", "multiplication-quiz": "multiplication",
        "geometry-shapes": "geometry", "coop-adventure": "adventure", "cooking-challenge": "cooking",
        "shopping-math": "shopping", "coop-farm": "farm", "coop-city": "city", "kids-trivia": "kids_trivia",
        "billiards-8ball": "pool8", "billiards-9ball": "pool9", "air-hockey": "air_hockey", "ping-pong": "pingpong",
        "penalty-kicks": "penalty", "bowling": "bowling", "darts": "darts", "mini-golf": "golf",
        "sudoku": "sudoku", "game-2048": "2048", "block-puzzle": "block_puzzle", "match-3": "match3",
        "crossword": "crossword", "word-search": "word_search", "minesweeper": "minesweeper", "solitaire": "solitaire",
        "spider-solitaire": "spider", "color-sort": "color_sort", "banakil": "arabic_cards", "mor-mork": "mor_piles",
        "kout-bo-6": "gulf_bidding", "estimation": "estimate_cards", "bint-al-sbeet": "penalty_cards",
    }
    return mapping[game["id"]]


def make_svg(game):
    motif = motif_for(game)
    palettes = PALETTES[game["category"]]
    bg1, bg2 = palettes[(game["number"] - 1) % len(palettes)]
    accent = game["accent"]
    variant = game["number"] % 4
    title = esc(game["title"])
    # Decorative background is different for every game through its palette and number.
    dots = []
    for i in range(12):
        x = 35 + ((i * 83 + game["number"] * 37) % 570)
        y = 30 + ((i * 47 + game["number"] * 19) % 300)
        dots.append(circle(x, y, 2 + (i % 3), accent, opacity=0.18 + (i % 4)*0.05))
    scene = icon_for(motif, accent, variant)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-labelledby="title">
  <title id="title">{title} — لعبة ألفا</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="{accent}" stop-opacity=".42"/><stop offset="1" stop-color="{accent}" stop-opacity="0"/></radialGradient>
    <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#000000" flood-opacity=".38"/></filter>
    <pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M0 17H34M17 0V34" stroke="{accent}" stroke-opacity=".12" stroke-width="1"/></pattern>
  </defs>
  <rect width="640" height="360" fill="url(#bg)"/>
  <rect width="640" height="360" fill="url(#grid)"/>
  <circle cx="{80 + (game['number'] * 47) % 480}" cy="{70 + (game['number'] * 31) % 180}" r="190" fill="url(#glow)"/>
  <circle cx="530" cy="300" r="150" fill="{accent}" opacity=".08"/>
  {''.join(dots)}
  <path d="M0 320 Q160 280 320 320 T640 310 V360 H0Z" fill="#000000" opacity=".16"/>
  <g transform="translate(0 0)">{scene}</g>
  <rect x="1" y="1" width="638" height="358" rx="18" fill="none" stroke="{accent}" stroke-opacity=".35" stroke-width="2"/>
</svg>'''


def main():
    games = read_games()
    for game in games:
        (OUT / f"{game['id']}.svg").write_text(make_svg(game), encoding="utf-8")
    print(f"Wrote {len(games)} original SVG thumbnails to {OUT}")


if __name__ == "__main__":
    main()
