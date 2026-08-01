#!/usr/bin/env python3
"""Tekent assets/greencity.svg: de isometrische stad uit de GreenCity-game.

De game zelf is 3D (Three.js); dit is een platte, met de hand berekende
isometrische weergave ervan voor de projectkaart op de portfolio. Aanpassen
doe je via SPEC hieronder — elke cel van het 5x5-raster krijgt een rol.

    python3 scripts/greencity.py
"""

W, H = 27, 13.5          # halve tegelbreedte / -hoogte
OX, OY = 160, 66         # positie van cel (0,0) in het viewBox
N = 5                    # raster is N x N

# Welke cel wat wordt; de rest zijn woonblokken.
SPEC = {
    (2, 2): 'tower',     # de wolkenkrabber in het midden
    (4, 1): 'cool',      # koeltoren van de energiecentrale
    (2, 4): 'pitch',     # voetbalveld, vooraan zodat niets het afdekt
    (3, 4): 'park',
    (4, 4): 'park',
    (0, 1): 'plaza',
    (3, 3): 'heli',
    (0, 3): 'shopA',
    (4, 2): 'shopB',
    (1, 1): 'green',
    (2, 0): 'green',
}

# Woonblokken: (dak, linkervlak, rechtervlak)
RES = [('#ef6f4f', '#c04a32', '#8f3423'), ('#e05c40', '#b03e29', '#83291a'),
       ('#d2542f', '#a33c23', '#7b2b18'), ('#f0ae68', '#c58645', '#966330'),
       ('#e8e2d6', '#bab4a7', '#8e897d')]


def p(a, b):
    """Rastercoördinaat → schermcoördinaat (mag fractioneel zijn)."""
    return (OX + (a - b) * W, OY + (a + b) * H)


def f(v):
    return f'{v:.1f}'


def parcel(x, y, ins=3.5):
    """Perceel-ruit; `ins` laat de straat eromheen vrij."""
    return (f'M{f(x - W + ins)} {f(y)} L{f(x)} {f(y - H + ins / 2)} '
            f'L{f(x + W - ins)} {f(y)} L{f(x)} {f(y + H - ins / 2)} Z')


def shadow(x, y, bw, bh):
    return (f'<path d="M{f(x - bw - 2)} {f(y + 2)} L{f(x + 1)} {f(y - bh + 1)} '
            f'L{f(x + bw + 3)} {f(y + 3)} L{f(x + 1)} {f(y + bh + 4)} Z" fill="#000" opacity=".15"/>')


def box(x, y, bw, bh, ht, top, left, right):
    ty = y - ht
    return (f'<path d="M{f(x - bw)} {f(ty)} L{f(x)} {f(ty - bh)} L{f(x + bw)} {f(ty)} '
            f'L{f(x)} {f(ty + bh)} Z" fill="{top}"/>'
            f'<path d="M{f(x - bw)} {f(ty)} L{f(x)} {f(ty + bh)} L{f(x)} {f(y + bh)} '
            f'L{f(x - bw)} {f(y)} Z" fill="{left}"/>'
            f'<path d="M{f(x + bw)} {f(ty)} L{f(x)} {f(ty + bh)} L{f(x)} {f(y + bh)} '
            f'L{f(x + bw)} {f(y)} Z" fill="{right}"/>')


def wins(x, y, bw, bh, ht, rows=None):
    """Ramen als kleine parallellogrammen, evenwijdig aan het gevelvlak."""
    out, ty = [], y - ht
    rows = rows if rows else max(1, int((ht - 6) // 8))
    for r in range(rows):
        dy = 6.5 + r * 8
        if dy > ht - 5:
            break
        for u in (0.3, 0.64):
            px, py = x - bw + u * bw, ty + u * bh + dy
            out.append(f'<path d="M{f(px)} {f(py)} l5 2.5 l0 3.4 l-5 -2.5 Z" fill="#8ad8f7" opacity=".92"/>')
            qx, qy = x + bw - u * bw, ty + u * bh + dy
            out.append(f'<path d="M{f(qx)} {f(qy)} l-5 2.5 l0 3.4 l5 -2.5 Z" fill="#63c3ec" opacity=".88"/>')
    return ''.join(out)


def tree(x, y, s=1):
    return (f'<rect x="{f(x - 0.9)}" y="{f(y - 1)}" width="1.8" height="{f(3.5 * s)}" fill="#5d4023"/>'
            f'<path d="M{f(x)} {f(y - 10 * s)} l{f(4.6 * s)} {f(9 * s)} l{f(-9.2 * s)} 0 Z" fill="#1f7038"/>'
            f'<path d="M{f(x)} {f(y - 13 * s)} l{f(3.6 * s)} {f(7 * s)} l{f(-7.2 * s)} 0 Z" fill="#278342"/>')


def fountain(x, y):
    return (f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="5.5" ry="2.8" fill="#cfd8d2"/>'
            f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="3.8" ry="1.9" fill="#4fb8e8"/>'
            f'<rect x="{f(x - 0.7)}" y="{f(y - 5)}" width="1.4" height="5" fill="#cfd8d2"/>')


def build():
    S = ['<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img" '
         'aria-label="GreenCity: an isometric low-poly city with a cooling tower, '
         'a skyscraper, parks and the sea">',
         '<defs>',
         '<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#63bfe8"/><stop offset="1" stop-color="#b4e7f4"/></linearGradient>',
         '<linearGradient id="se" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#12aebd"/><stop offset="1" stop-color="#2fd4d6"/></linearGradient>',
         '<linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#66bd6f"/><stop offset="1" stop-color="#3d9550"/></linearGradient>',
         '</defs>',
         '<rect width="320" height="200" fill="url(#sk)"/>',
         '<circle cx="274" cy="24" r="12.5" fill="#ffe94f"/>',
         '<circle cx="274" cy="24" r="19" fill="#ffe94f" opacity=".22"/>']

    for cx, cy, s in ((204, 15, 1), (230, 27, .62), (108, 19, .9), (80, 31, .55), (156, 11, .5)):
        S.append(f'<g fill="#fff" opacity=".95"><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(6 * s)}"/>'
                 f'<circle cx="{f(cx + 7 * s)}" cy="{f(cy + 2 * s)}" r="{f(4.4 * s)}"/>'
                 f'<circle cx="{f(cx - 6 * s)}" cy="{f(cy + 2 * s)}" r="{f(3.9 * s)}"/></g>')

    S.append('<rect y="42" width="320" height="26" fill="url(#se)"/>')
    for bx, by, bs in ((26, 52, 1), (244, 46, .75), (298, 60, .9), (148, 48, .6)):
        S.append(f'<g fill="#22303a" opacity=".8">'
                 f'<rect x="{f(bx)}" y="{f(by)}" width="{f(14 * bs)}" height="{f(3.4 * bs)}" rx="1.4"/>'
                 f'<rect x="{f(bx + 4 * bs)}" y="{f(by - 3 * bs)}" width="{f(4 * bs)}" height="{f(3 * bs)}"/></g>')

    S.append('<rect y="68" width="320" height="132" fill="#efdfae"/>')          # strand
    S.append('<path d="M0 80 L320 74 L320 200 L0 200 Z" fill="url(#gr)"/>')     # gras

    # asfaltplaat + wegmarkering
    a, b, c, d = p(-.5, -.5), p(N - .5, -.5), p(N - .5, N - .5), p(-.5, N - .5)
    S.append(f'<path d="M{f(a[0])} {f(a[1])} L{f(b[0])} {f(b[1])} L{f(c[0])} {f(c[1])} '
             f'L{f(d[0])} {f(d[1])} Z" fill="#3a3b41"/>')
    S.append(f'<path d="M{f(d[0])} {f(d[1] + 3)} L{f(c[0])} {f(c[1] + 3)} L{f(c[0])} {f(c[1])} '
             f'L{f(d[0])} {f(d[1])} Z" fill="#2a2b30"/>')
    for k in range(N + 1):
        for u, v in ((p(k - .5, -.5), p(k - .5, N - .5)), (p(-.5, k - .5), p(N - .5, k - .5))):
            S.append(f'<line x1="{f(u[0])}" y1="{f(u[1])}" x2="{f(v[0])}" y2="{f(v[1])}" '
                     f'stroke="#fff" stroke-width="1" opacity=".45" stroke-dasharray="4 6"/>')

    # van achter naar voor tekenen, anders klopt de overlap niet
    for i, j in sorted(((i, j) for i in range(N) for j in range(N)), key=lambda t: t[0] + t[1]):
        x, y = p(i, j)
        kind = SPEC.get((i, j))

        if kind == 'pitch':
            S.append(f'<path d="{parcel(x, y)}" fill="#2f9143"/>'
                     f'<path d="{parcel(x, y, 9)}" fill="none" stroke="#f0fff5" stroke-width=".9" opacity=".9"/>'
                     f'<circle cx="{f(x)}" cy="{f(y)}" r="4" fill="none" stroke="#f0fff5" '
                     f'stroke-width=".9" opacity=".9"/>')
        elif kind == 'park':
            S.append(f'<path d="{parcel(x, y)}" fill="#35924b"/>' + fountain(x, y + 1)
                     + tree(x - 14, y + 3, .8) + tree(x + 14, y + 3, .8) + tree(x, y - 6, .65))
        elif kind == 'green':
            S.append(f'<path d="{parcel(x, y)}" fill="#4aa25b"/>'
                     + tree(x - 10, y + 2, .7) + tree(x + 9, y + 4, .85) + tree(x + 2, y - 3, .6))
        elif kind == 'plaza':
            S.append(f'<path d="{parcel(x, y)}" fill="#8d9a92"/>' + fountain(x, y)
                     + tree(x - 13, y + 2, .65) + tree(x + 13, y + 2, .65))
        elif kind == 'heli':
            S.append(f'<path d="{parcel(x, y)}" fill="#3d3e45"/>'
                     f'<path d="{parcel(x, y, 13)}" fill="none" stroke="#f2c744" stroke-width="1.4"/>'
                     f'<text x="{f(x)}" y="{f(y + 3.2)}" font-family="monospace" font-size="8.5" '
                     f'fill="#f2c744" text-anchor="middle">H</text>')
        elif kind == 'cool':
            S.append(f'<path d="{parcel(x, y)}" fill="#4aa25b"/>' + shadow(x, y, 12, 6))
            S.append(f'<path d="M{f(x - 11)} {f(y - 2)} L{f(x - 7.6)} {f(y - 38)} '
                     f'L{f(x + 7.6)} {f(y - 38)} L{f(x + 11)} {f(y - 2)} Z" fill="#dcdedc"/>'
                     f'<path d="M{f(x - 8.9)} {f(y - 20)} L{f(x - 8.3)} {f(y - 26)} '
                     f'L{f(x + 8.3)} {f(y - 26)} L{f(x + 8.9)} {f(y - 20)} Z" fill="#d2402f"/>'
                     f'<path d="M{f(x - 7.6)} {f(y - 38)} L{f(x - 11)} {f(y - 2)} L{f(x - 4)} {f(y - 1)} '
                     f'L{f(x - 3)} {f(y - 38)} Z" fill="#000" opacity=".07"/>'
                     f'<ellipse cx="{f(x)}" cy="{f(y - 38)}" rx="7.6" ry="2.9" fill="#f1f3f1"/>'
                     f'<ellipse cx="{f(x)}" cy="{f(y - 38)}" rx="5" ry="1.9" fill="#98a19e"/>'
                     f'<ellipse cx="{f(x)}" cy="{f(y - 2)}" rx="11" ry="4" fill="#c3c6c3"/>'
                     f'<g opacity=".45" fill="#fff"><circle cx="{f(x - 2)}" cy="{f(y - 45)}" r="3.6"/>'
                     f'<circle cx="{f(x + 4)}" cy="{f(y - 50)}" r="2.8"/></g>')
        elif kind == 'tower':
            S.append(f'<path d="{parcel(x, y)}" fill="#4aa25b"/>' + shadow(x, y, 10, 5))
            S.append(box(x, y, 9.5, 4.5, 58, '#d8b07a', '#96632f', '#734924'))
            S.append(wins(x, y, 9.5, 4.5, 58, rows=6))
            S.append(f'<path d="M{f(x - 3.4)} {f(y - 58)} L{f(x)} {f(y - 74)} '
                     f'L{f(x + 3.4)} {f(y - 58)} Z" fill="#a5743a"/>'
                     f'<circle cx="{f(x)}" cy="{f(y - 76)}" r="1.4" fill="#ffe94f"/>')
        elif kind in ('shopA', 'shopB'):
            col = ('#d94a3a', '#a83226', '#7d2419') if kind == 'shopA' else ('#e6a23c', '#bf7f27', '#8f5d1b')
            S.append(f'<path d="{parcel(x, y)}" fill="#4aa25b"/>' + shadow(x, y, 14, 7))
            S.append(box(x, y, 14, 7, 13, *col))
            S.append(f'<path d="M{f(x - 14)} {f(y - 13)} L{f(x)} {f(y - 6)} L{f(x)} {f(y - 2.5)} '
                     f'L{f(x - 14)} {f(y - 9.5)} Z" fill="#fdfaf4" opacity=".95"/>'
                     f'<path d="M{f(x + 14)} {f(y - 13)} L{f(x)} {f(y - 6)} L{f(x)} {f(y - 2.5)} '
                     f'L{f(x + 14)} {f(y - 9.5)} Z" fill="#e9e2d6" opacity=".9"/>')
        else:
            top, left, right = RES[(i * 3 + j * 2) % len(RES)]
            ht = 13 + ((i * 5 + j * 7) % 4) * 6
            bw, bh = 14, 7
            S.append(f'<path d="{parcel(x, y)}" fill="#4aa25b"/>' + shadow(x, y, bw, bh))
            S.append(box(x, y, bw, bh, ht, top, left, right))
            S.append(wins(x, y, bw, bh, ht))
            S.append(f'<path d="M{f(x - bw)} {f(y - ht)} L{f(x)} {f(y - ht - bh)} '
                     f'L{f(x + bw)} {f(y - ht)} L{f(x)} {f(y - ht + bh)} Z" fill="#33363c" opacity=".5"/>')

    S.append('</svg>')
    return ''.join(S)


if __name__ == '__main__':
    import os
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, 'assets', 'greencity.svg')
    with open(out, 'w') as fh:
        fh.write(build())
    print(f'{out} — {os.path.getsize(out)} bytes')
