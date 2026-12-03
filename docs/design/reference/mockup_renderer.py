import json, random, math, os

ROOT = '/home/claude/musee/project'

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@500;700&amp;family=Inter:wght@400;500;600;700&amp;display=swap">'

# Palette: 2 cold (royal navy, ice) + 1 hot (vivid gold), plus quartz/marble neutrals.
TOKENS = (":root{--color-bg:#0B1433;--color-sky:#14224F;--color-quartz:#F4F2EE;--color-marble:#BEBBB5;--color-paper:#F4F2EE;"
          "--surface-glass:rgba(13,24,60,.62);--surface-glass-strong:rgba(10,18,46,.82);--border-glass:rgba(255,165,31,.38);"
          "--text:#F4F2EE;--text-muted:#B9C3DC;--ink:#0B1433;--ink-muted:#3C4770;--accent:#FFA51F;--accent-ink:#0B1433;"
          "--accent-2:#9ED8EE;--royal:#8A1538;--royal-deep:#3E0716;--light-warm:#FFC56E;--v-human:#9ED8EE;--v-machine:#FFA51F;--v-unknown:#F4F2EE;--v-none:#9A9894;"
          "--b-fiable:#9ED8EE;--b-douteux:#F4F2EE;--b-trompeur:#FFA51F;--b-incertain:#9A9894;"
          "--font-display:'Highcrest','Grenze Gotisch',serif;--font-body:Inter,system-ui,sans-serif;--font-mono:Inter,system-ui,sans-serif}")

GLASS = ("background: var(--surface-glass); backdrop-filter: blur(15px) saturate(125%); -webkit-backdrop-filter: blur(15px) saturate(125%); "
         "border: 1px solid var(--border-glass); box-shadow: inset 0 1px 0 rgba(255,255,255,.14), inset 0 0 0 4px rgba(255,165,31,.05), inset 0 0 48px rgba(158,216,238,.06), 14px 16px 0 rgba(3,6,20,.32)")


def doc(title, inner, w, h, bg='#0B1433', page=False, color='var(--text)'):
    props = {"accent": {"editor": "color", "default": "#FFA51F", "options": ["#FFA51F", "#FF7A1A", "#FFD23F", "#FF5A5F"], "section": "Marque (provisoire)"},
             "accent2": {"editor": "color", "default": "#9ED8EE", "section": "Marque (provisoire)"},
             "$preview": {"width": w, "height": h}}
    size = f"width: 100%; min-height: {h}px;" if page else f"width: {w}px; height: {h}px; overflow: hidden;"
    pj = json.dumps(props, ensure_ascii=False).replace("'", "&#39;")
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
{TOKENS}
body{{margin:0;background:{bg}}}
html,body{{{'overflow-x:hidden' if page else 'overflow:hidden'}}}
a{{color:#FFC56E}}a:hover{{color:#FFE0A8}}
</style>
</helmet>
<div style="--accent: {{{{accent}}}}; --accent-2: {{{{accent2}}}}; {size} position: relative; box-sizing: border-box; background: {bg}; color: {color}; font-family: var(--font-body)">
{inner}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{pj}'>
class Component extends DCLogic {{
renderVals() {{
return {{ accent: this.props.accent ?? '#FFA51F', accent2: this.props.accent2 ?? '#9ED8EE' }};
}}
}}
</script>
</body>
</html>
'''


def write(name, html):
    with open(os.path.join(ROOT, name), 'w') as fh:
        fh.write(html)
    print('wrote', name, len(html))


# ---------------- icons (24px stroke) ----------------
ICONS = {
    'crown': '<path d="M4 18h16M5 15 3.5 7l5 4L12 5l3.5 6 5-4L19 15z"/>',
    'diamond': '<path d="M12 3 20 12 12 21 4 12z"/>',
    'human': '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
    'machine': '<rect x="5" y="8" width="14" height="11" rx="2.5"/><path d="M12 8V4.5"/><circle cx="12" cy="4" r="1"/><path d="M9.5 13h.01M14.5 13h.01"/><path d="M9.5 16.5h5"/>',
    'unknown': '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8"/><path d="M12 17h.01"/>',
    'none': '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M8 12h8"/>',
    'check': '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16.5 9"/>',
    'alert': '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    'x': '<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/><path d="m9 9 6 6M15 9l-6 6"/>',
    'wave': '<circle cx="12" cy="12" r="9"/><path d="M7 12.5c1.2-1.6 2.4-1.6 3.6 0s2.4 1.6 3.6 0 2.4-1.6 3.6 0"/>',
    'close': '<path d="M6 6l12 12M18 6 6 18"/>',
    'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'send': '<path d="M4 12 20 4l-6 16-2.5-6.5z"/><path d="M11.5 13.5 20 4"/>',
    'map': '<path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4L15 6.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    'access': '<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5c4.5 1.2 9.5 1.2 14 0M12 10v4.5M12 14.5 9 21M12 14.5l3 6.5"/>',
    'bot': '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 7V3.5M8.5 12v1.5M15.5 12v1.5"/>',
    'lens': '<circle cx="12" cy="12" r="8.5"/><path d="M12 6.5 16.8 15H7.2z"/>',
    'shield': '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z"/><circle cx="12" cy="11.5" r="2.2"/><path d="M7.5 11.5c1.3-2 2.8-3 4.5-3s3.2 1 4.5 3c-1.3 2-2.8 3-4.5 3s-3.2-1-4.5-3"/>',
    'paste': '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9.5 4.5V3h5v1.5"/><path d="M9.5 10h5M9.5 13.5h5M9.5 17h3"/>',
    'refresh': '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.5H15"/>',
    'sparkle': '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    'pointer': '<path d="M6 3.5 18.5 12l-5.6 1.3 3.2 6.4-2.4 1.2-3.2-6.4L6 18.6z"/>',
    'book': '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>',
    'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
    'qr': '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2"/>',
}


def icon(name, size=20, sw=1.55, color='currentColor', label=None, extra=''):
    a11y = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
    return (f'<svg {a11y} width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; display: block{extra}">{ICONS[name]}</svg>')


VERDICTS = {
    'human': ('Humain certifié', 'var(--v-human)', 'human'),
    'machine': ('Machine suspectée', 'var(--v-machine)', 'machine'),
    'unknown': ('Indéterminé', 'var(--v-unknown)', 'unknown'),
    'none': ('Visiteur non contrôlé', 'var(--v-none)', 'none'),
}
BANDS = {
    'fiable': ('Fiable', 'var(--b-fiable)', 'check'),
    'douteux': ('Douteux', 'var(--b-douteux)', 'alert'),
    'trompeur': ('Trompeur', 'var(--b-trompeur)', 'x'),
    'incertain': ('Incertain', 'var(--b-incertain)', 'wave'),
}

# ---------------- museum content (placeholder) ----------------

def yearZ(y):
    return 4.6 + (y - 2006)

FINAL_Z = 48.0
FLOOR = -1.8
PATH = 2.88      # walkway half-width = the landing page lying flat
PILLAR_X = 4.6   # exhibits stand outside the walkway
FOG0, FOG1 = 15.0, 42.0

EXHIBITS = [
    dict(year=2008, side=-1, kind='painting', title='Mise en service du LHC', canvas='C', where='CERN, Genève', who='Des milliers de physiciens'),
    dict(year=2010, side=1, kind='gem', title='Premier génome synthétique'),
    dict(year=2012, side=-1, kind='sculpture', title='CRISPR-Cas9'),
    dict(year=2015, side=1, kind='painting', title='Accord de Paris', canvas='A'),
    dict(year=2017, side=-1, kind='sculpture', title='Éolien en mer flottant'),
    dict(year=2020, side=1, kind='gem', title='Le solaire, électricité la moins chère'),
    dict(year=2022, side=-1, kind='logo', title='Fusion : gain net d’énergie'),
    dict(year=2024, side=1, kind='painting', title='AlphaFold, prix Nobel', canvas='B'),
    dict(year=2029, side=-1, kind='sculpture', title='Paludisme éliminé au Sahel', future=True),
    dict(year=2033, side=1, kind='logo', title='Réseau électrique 100 % renouvelable', future=True),
    dict(year=2038, side=-1, kind='painting', title='Premier habitat lunaire permanent', canvas='C', future=True),
    dict(year=2042, side=1, kind='gem', title='Internet pour toute l’humanité', future=True),
    dict(year=2046, side=0, kind='lens', title='Détecteur de vérité', z=FINAL_Z, final=True),
]
ARCHES = []


def f1(v):
    return f'{v:.1f}'


class Cam:
    def __init__(s, W, H, f, z):
        s.W, s.H, s.f, s.z = W, H, f, z
        s.cx, s.cy = W / 2, H / 2

    def p(s, X, Y, Z):
        r = Z - s.z
        return (s.cx + s.f * X / r, s.cy - s.f * Y / r)

    def sc(s, Z):
        return s.f / (Z - s.z)

    def pts(s, lst):
        return ' '.join(f'{f1(x)},{f1(y)}' for x, y in (s.p(*q) for q in lst))


def esc(t):
    return t.replace('&', '&amp;').replace('<', '&lt;')


def fog(r):
    if r <= FOG0:
        return 1.0
    return max(0.0, 1 - (r - FOG0) / (FOG1 - FOG0))


def defs(pid):
    return f'''<defs>
<linearGradient id="{pid}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070D26"/><stop offset=".55" stop-color="#16265A"/><stop offset=".88" stop-color="#4E78A8"/><stop offset="1" style="stop-color: var(--accent-2)"/></linearGradient>
<linearGradient id="{pid}floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: var(--accent-2)"/><stop offset=".12" stop-color="#DCE9EE"/><stop offset=".5" stop-color="#EFEEEA"/><stop offset="1" stop-color="#FBFAF7"/></linearGradient>
<linearGradient id="{pid}haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: var(--accent-2)" stop-opacity="0"/><stop offset=".55" style="stop-color: var(--accent-2)" stop-opacity=".85"/><stop offset=".62" stop-color="#EAF4F8" stop-opacity=".9"/><stop offset="1" stop-color="#EAF4F8" stop-opacity="0"/></linearGradient>
<radialGradient id="{pid}glow"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"/><stop offset=".4" style="stop-color: var(--accent-2)" stop-opacity=".45"/><stop offset="1" style="stop-color: var(--accent-2)" stop-opacity="0"/></radialGradient>
<linearGradient id="{pid}marble" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#D9D7D2"/><stop offset=".28" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#E9E7E2"/><stop offset="1" stop-color="#A9A69F"/></linearGradient>
<linearGradient id="{pid}marbleV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9C6C0"/></linearGradient>
<linearGradient id="{pid}gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE3A3"/><stop offset=".45" style="stop-color: var(--accent)"/><stop offset="1" stop-color="#9A5A00"/></linearGradient>
<radialGradient id="{pid}goldglow"><stop offset="0" style="stop-color: var(--accent)" stop-opacity=".55"/><stop offset="1" style="stop-color: var(--accent)" stop-opacity="0"/></radialGradient>
<linearGradient id="{pid}road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3E0716"/><stop offset=".25" stop-color="#5E0E25"/><stop offset="1" stop-color="#A3203F"/></linearGradient>
<linearGradient id="{pid}sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".10"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
<radialGradient id="{pid}hole"><stop offset="0" stop-color="#0B1433" stop-opacity=".75"/><stop offset=".7" stop-color="#0B1433" stop-opacity=".35"/><stop offset="1" stop-color="#0B1433" stop-opacity="0"/></radialGradient>
<radialGradient id="{pid}shadow"><stop offset="0" stop-color="#0B1433" stop-opacity=".35"/><stop offset="1" stop-color="#0B1433" stop-opacity="0"/></radialGradient>
<linearGradient id="{pid}cA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B1433"/><stop offset=".6" stop-color="#2F4C8F"/><stop offset="1" style="stop-color: var(--accent)"/></linearGradient>
<linearGradient id="{pid}cB" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1D3570"/><stop offset=".6" style="stop-color: var(--accent-2)"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>
<linearGradient id="{pid}cC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070D26"/><stop offset=".65" stop-color="#3A5A96"/><stop offset="1" style="stop-color: var(--accent-2)"/></linearGradient>
<linearGradient id="{pid}gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset=".55" style="stop-color: var(--accent-2)" stop-opacity=".75"/><stop offset="1" stop-color="#2F4C8F" stop-opacity=".85"/></linearGradient>
<radialGradient id="{pid}lens" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".4" style="stop-color: var(--accent-2)"/><stop offset="1" stop-color="#0B1433"/></radialGradient>
<linearGradient id="{pid}beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".0"/><stop offset=".35" stop-color="#FFFFFF" stop-opacity=".10"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".30"/></linearGradient>
<radialGradient id="{pid}pool"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".85"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".25"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
<marker id="{pid}arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" style="fill: var(--accent)"/></marker>
<pattern id="{pid}scan" width="6" height="4" patternUnits="userSpaceOnUse"><rect width="6" height="1.2" fill="#FFFFFF" fill-opacity=".3"/></pattern>
</defs>'''


def floor_and_sky(cam, pid, rnd, mat):
    W, H, cx, cy = cam.W, cam.H, cam.cx, cam.cy
    P = cam.pts
    near = cam.z + 1.0
    far = cam.z + 900
    d = []
    d.append(f'<rect x="0" y="0" width="{W}" height="{f1(cy+2)}" fill="url(#{pid}sky)"/>')
    for _ in range(int(W * cy / 9000)):
        x, y = rnd.uniform(0, W), rnd.uniform(0, cy * .7)
        d.append(f'<circle cx="{f1(x)}" cy="{f1(y)}" r="{rnd.uniform(.5,1.4):.2f}" fill="#FFFFFF" fill-opacity="{rnd.uniform(.25,.8):.2f}"/>')
    d.append(f'<rect x="0" y="{f1(cy)}" width="{W}" height="{f1(H-cy)}" fill="url(#{pid}floor)"/>')
    # quartz tiles: bevelled squares near, seams everywhere
    T = 1.5
    zs = []
    z = math.ceil(near / T) * T
    while z - cam.z < 70:
        zs.append(z); z += T
    rmax_bevel = 22
    for z0 in zs:
        z1 = z0 + T
        r0 = z0 - cam.z
        if r0 > rmax_bevel or r0 < 0.8:
            continue
        xlim = (cx + 40) * r0 / cam.f + T
        k0, k1 = math.floor(-xlim / T), math.ceil(xlim / T)
        for k in range(k0, k1):
            x0, x1 = k * T, (k + 1) * T
            i = .07
            op = .9 * fog(r0) if r0 > 6 else .9
            d.append(f'<polygon points="{P([(x0+i,FLOOR,z0+i),(x1-i,FLOOR,z0+i),(x1-i,FLOOR,z1-i),(x0+i,FLOOR,z1-i)])}" fill="#FFFFFF" fill-opacity="{op*.75:.2f}"/>')
            if r0 < 12 and rnd.random() < .35:
                a = (x0 + rnd.uniform(.2, .6), FLOOR, z0 + rnd.uniform(.2, .5))
                b = (x0 + rnd.uniform(.7, 1.3), FLOOR, z0 + rnd.uniform(.8, 1.3))
                pa, pb = cam.p(*a), cam.p(*b)
                d.append(f'<path d="M{f1(pa[0])},{f1(pa[1])} Q{f1((pa[0]+pb[0])/2+rnd.uniform(-8,8))},{f1((pa[1]+pb[1])/2)} {f1(pb[0])},{f1(pb[1])}" stroke="#9A9894" stroke-opacity=".28" stroke-width=".8" fill="none"/>')
    for k in range(-40, 41):
        X = k * T
        a, b = cam.p(X, FLOOR, near), cam.p(X, FLOOR, far)
        d.append(f'<line x1="{f1(a[0])}" y1="{f1(a[1])}" x2="{f1(b[0])}" y2="{f1(b[1])}" stroke="#0B1433" stroke-opacity=".09"/>')
    for z0 in zs:
        r0 = z0 - cam.z
        a, b = cam.p(-80, FLOOR, z0), cam.p(80, FLOOR, z0)
        d.append(f'<line x1="{f1(a[0])}" y1="{f1(a[1])}" x2="{f1(b[0])}" y2="{f1(b[1])}" stroke="#0B1433" stroke-opacity="{.09*fog(r0):.3f}"/>')
    # entrance mat = landing page lying flat
    if mat:
        mz0, mz1 = 0.0, 3.6
        d.append(f'<polygon points="{P([(-PATH,FLOOR,max(mz0,near)),(PATH,FLOOR,max(mz0,near)),(PATH,FLOOR,mz1),(-PATH,FLOOR,mz1)])}" style="fill: var(--color-quartz)"/>')
        for txt, zc, fs, fill, fam in (("NUIT DE L'INFO 2026 / 20e ÉDITION", 3.25, .16, '#3C4770', 'var(--font-mono)'),
                                       ("Musée des Réussites", 2.72, .55, '#0B1433', 'var(--font-display)'),
                                       ("de l’Humanité", 2.2, .55, '#0B1433', 'var(--font-display)'),
                                       ("2006 → 2046", 1.5, .7, 'var(--accent)', 'var(--font-display)')):
            if zc - cam.z < 0.6:
                continue
            x, y = cam.p(0, FLOOR, zc)
            s = cam.sc(zc)
            sy = 1.8 / (zc - cam.z) * 1.15
            d.append(f'<text transform="translate({f1(x)},{f1(y)}) scale(1,{sy:.3f})" text-anchor="middle" dominant-baseline="middle" font-size="{f1(fs*s)}" style="font-family: {fam}; fill: {fill}">{esc(txt)}</text>')
    # walkway: gold double border running to the focal point, gold inlaid lozenges
    z_start = max(near, 3.6 if mat else near)
    # the royal road: crimson polished marble, distinct from the white quartz ground
    d.append(f'<polygon points="{P([(-PATH,FLOOR,z_start),(PATH,FLOOR,z_start),(PATH,FLOOR,far),(-PATH,FLOOR,far)])}" fill="url(#{pid}road)"/>')
    d.append(f'<polygon points="{P([(-1.2,FLOOR,z_start),(1.2,FLOOR,z_start),(1.2,FLOOR,far),(-1.2,FLOOR,far)])}" fill="url(#{pid}sheen)"/>')
    for X in (-1.9, 1.9):
        a2, b2 = cam.p(X, FLOOR, z_start), cam.p(X, FLOOR, far)
        d.append(f'<line x1="{f1(a2[0])}" y1="{f1(a2[1])}" x2="{f1(b2[0])}" y2="{f1(b2[1])}" style="stroke: var(--accent)" stroke-opacity=".35" stroke-dasharray="2 6"/>')
    z = math.ceil(z_start / 3.0) * 3.0
    while z - cam.z < FOG1:
        r = z - cam.z
        if r > 1.2:
            a2, b2 = cam.p(-PATH, FLOOR, z), cam.p(PATH, FLOOR, z)
            d.append(f'<line x1="{f1(a2[0])}" y1="{f1(a2[1])}" x2="{f1(b2[0])}" y2="{f1(b2[1])}" style="stroke: var(--accent)" stroke-opacity="{.28*fog(r):.2f}" stroke-width="{f1(max(.6,.02*cam.sc(z)))}"/>')
        z += 3.0
    for X in (-PATH, -PATH + .2, PATH - .2, PATH):
        w = .05 if abs(X) == PATH else .025
        d.append(f'<polygon points="{P([(X-w,FLOOR,z_start),(X+w,FLOOR,z_start),(X+w,FLOOR,far),(X-w,FLOOR,far)])}" fill="url(#{pid}gold)"/>')
    z = 6.0
    while z - cam.z < FOG1:
        r = z - cam.z
        if r > 2.0 and z > 4:
            o = fog(r)
            d.append(f'<polygon points="{P([(0,FLOOR,z-.55),(.38,FLOOR,z),(0,FLOOR,z+.55),(-.38,FLOOR,z)])}" fill="none" style="stroke: var(--accent)" stroke-width="{f1(max(.8,.03*cam.sc(z)))}" stroke-opacity="{o:.2f}"/>')
            d.append(f'<polygon points="{P([(0,FLOOR,z-.28),(.18,FLOOR,z),(0,FLOOR,z+.28),(-.18,FLOOR,z)])}" fill="url(#{pid}gold)" fill-opacity="{o:.2f}"/>')
        z += 6.0
    # horizon haze: where everything fades in from
    d.append(f'<rect x="0" y="{f1(cy-110)}" width="{W}" height="200" fill="url(#{pid}haze)"/>')
    d.append(f'<ellipse cx="{f1(cx)}" cy="{f1(cy)}" rx="{f1(W*.32)}" ry="26" fill="url(#{pid}glow)" opacity=".7"/>')
    return d


def hall_svg(cam, pid='h', hover=None, detector=True, label_max=14.0, mat=False, years=False, show_arches=False, exhibits=None, dark=False):
    """Open-air quartz esplanade in one-point perspective. Returns (svg, labels)."""
    W, H = cam.W, cam.H
    rnd = random.Random(7)
    ex = EXHIBITS if exhibits is None else exhibits
    d = [defs(pid)] + floor_and_sky(cam, pid, rnd, mat)
    things, labels = [], []
    final = None
    for e in ex:
        Z = e.get('z', yearZ(e['year']))
        r = Z - cam.z
        if r < 2.4 or fog(r) <= 0.02:
            continue
        if e.get('final') and dark:
            final = (Z, e)
            continue
        things.append((Z, e))
    things.sort(key=lambda t: -t[0])
    for Z, e in things:
        svg, lab = exhibit_svg(cam, e, Z, pid, hover == e['title'], rnd)
        o = fog(Z - cam.z)
        d.append(f'<g opacity="{o:.2f}">{svg}</g>')
        if lab and Z - cam.z <= label_max:
            labels.append(lab)
    if dark:
        d.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="#02050F" fill-opacity=".86"/>')
        if final:
            Z, e = final
            s = cam.sc(Z)
            bx, by = cam.p(0, FLOOR, Z)
            tx, ty = cam.p(0, 1.9, Z)
            d.append(f'<polygon points="{f1(bx-.25*s)},-10 {f1(bx+.25*s)},-10 {f1(bx+1.5*s)},{f1(by)} {f1(bx-1.5*s)},{f1(by)}" fill="url(#{pid}beam)"/>')
            d.append(f'<ellipse cx="{f1(bx)}" cy="{f1(by)}" rx="{f1(1.7*s)}" ry="{f1(1.7*s*1.8/(Z-cam.z))}" fill="url(#{pid}pool)"/>')
            svg, lab = exhibit_svg(cam, e, Z, pid, False, rnd)
            d.append(svg)
            labels.append(lab)
    svg = (f'<svg aria-hidden="true" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
           f'style="position: absolute; left: 0; top: 0; display: block">' + '\n'.join(d) + '</svg>')
    return svg, labels


def pillar(bx, by, s, pid, rnd):
    """Fluted Ionic column in white/grey marble, 2.2 m to the top of its abacus."""
    u = lambda m: m * s
    g = []
    g.append(f'<ellipse cx="{f1(bx)}" cy="{f1(by)}" rx="{f1(u(1.0))}" ry="{f1(u(.16))}" fill="url(#{pid}shadow)"/>')
    # plinth
    g.append(f'<rect x="{f1(bx-u(.5))}" y="{f1(by-u(.22))}" width="{f1(u(1.0))}" height="{f1(u(.22))}" fill="url(#{pid}marble)"/>')
    g.append(f'<rect x="{f1(bx-u(.5))}" y="{f1(by-u(.22))}" width="{f1(u(1.0))}" height="{f1(max(.6,u(.02)))}" fill="#FFFFFF"/>')
    # tori
    for y0, w in ((.22, .43), (.32, .38)):
        g.append(f'<rect x="{f1(bx-u(w))}" y="{f1(by-u(y0+.1))}" width="{f1(u(2*w))}" height="{f1(u(.1))}" rx="{f1(u(.05))}" fill="url(#{pid}marble)"/>')
    # shaft (slight taper)
    y0, y1 = by - u(.42), by - u(1.92)
    g.append(f'<polygon points="{f1(bx-u(.31))},{f1(y0)} {f1(bx+u(.31))},{f1(y0)} {f1(bx+u(.27))},{f1(y1)} {f1(bx-u(.27))},{f1(y1)}" fill="url(#{pid}marble)"/>')
    if s > 18:
        for i in range(1, 8):
            t = i / 8
            xa = bx - u(.31) + t * u(.62); xb = bx - u(.27) + t * u(.54)
            g.append(f'<line x1="{f1(xa)}" y1="{f1(y0)}" x2="{f1(xb)}" y2="{f1(y1)}" stroke="#7F7C76" stroke-opacity=".22" stroke-width="{f1(max(.6,u(.012)))}"/>')
        for _ in range(2):
            xa = bx + rnd.uniform(-.2, .2) * s; ya = y0 - rnd.uniform(.1, .5) * s
            g.append(f'<path d="M{f1(xa)},{f1(ya)} q{f1(u(.08))},{f1(-u(.25))} {f1(u(-.03))},{f1(-u(.55))}" stroke="#8E8B85" stroke-opacity=".3" stroke-width="{f1(max(.5,u(.008)))}" fill="none"/>')
    # gold necking ring (royal touch)
    g.append(f'<rect x="{f1(bx-u(.29))}" y="{f1(by-u(1.97))}" width="{f1(u(.58))}" height="{f1(u(.05))}" fill="url(#{pid}gold)"/>')
    # echinus + volutes + abacus
    g.append(f'<rect x="{f1(bx-u(.4))}" y="{f1(by-u(2.07))}" width="{f1(u(.8))}" height="{f1(u(.1))}" rx="{f1(u(.05))}" fill="url(#{pid}marbleV)"/>')
    for sx in (-1, 1):
        vx, vy = bx + sx * u(.42), by - u(2.06)
        g.append(f'<circle cx="{f1(vx)}" cy="{f1(vy)}" r="{f1(u(.13))}" fill="url(#{pid}marbleV)" stroke="#9A9894" stroke-opacity=".5" stroke-width="{f1(max(.5,u(.01)))}"/>')
        if s > 14:
            g.append(f'<circle cx="{f1(vx)}" cy="{f1(vy)}" r="{f1(u(.075))}" fill="none" stroke="#9A9894" stroke-opacity=".6" stroke-width="{f1(max(.5,u(.01)))}"/>')
            g.append(f'<circle cx="{f1(vx)}" cy="{f1(vy)}" r="{f1(u(.03))}" fill="url(#{pid}gold)"/>')
    g.append(f'<rect x="{f1(bx-u(.55))}" y="{f1(by-u(2.2))}" width="{f1(u(1.1))}" height="{f1(u(.08))}" fill="url(#{pid}marbleV)"/>')
    return '\n'.join(g)


def exhibit_svg(cam, e, Z, pid, hov, rnd):
    s = cam.sc(Z)
    side = e['side']
    fut = e.get('future', False)
    X = side * PILLAR_X
    bx, by0 = cam.p(X, FLOOR, Z)
    out = []
    u = lambda m: m * s
    kk = emerge(Z - cam.z)
    if kk <= 0:
        # still under the ground: only the opening in the quartz shows
        return ground_ring(bx, by0, s, Z - cam.z, pid, kk), None
    by = by0 + (1 - kk) * u(2.75)   # pillar rises out of the ground with distance
    tb = by - u(2.2) - u(.32)      # the item floats 32 cm above the abacus
    out.append(ground_ring(bx, by0, s, Z - cam.z, pid, kk))
    cid = f"{pid}k{int(Z*10)}"
    out.append(f'<clipPath id="{cid}"><rect x="-5000" y="-5000" width="12000" height="{f1(by0+5000)}"/></clipPath><g clip-path="url(#{cid})">')
    if hov:
        out.append(f'<ellipse cx="{f1(bx)}" cy="{f1(tb-u(.6))}" rx="{f1(u(1.3))}" ry="{f1(u(1.2))}" fill="url(#{pid}goldglow)"/>')
    if e.get('final'):
        out.append(f'<circle cx="{f1(bx)}" cy="{f1(tb-u(.7))}" r="{f1(u(1.4))}" fill="url(#{pid}glow)" opacity=".8"/>')
    out.append(pillar(bx, by, s, pid, rnd))
    # levitation: shadow on the abacus, a breath of light under the item
    out.append(f'<ellipse cx="{f1(bx)}" cy="{f1(by-u(2.21))}" rx="{f1(u(.36))}" ry="{f1(u(.05))}" fill="#0B1433" fill-opacity=".28"/>')
    out.append(f'<ellipse cx="{f1(bx)}" cy="{f1(tb+u(.06))}" rx="{f1(u(.42))}" ry="{f1(u(.12))}" fill="url(#{pid}glow)" opacity=".55"/>')
    if s > 25:
        for dx, dy in ((-.22, .14), (.18, .2), (.02, .26)):
            out.append(f'<circle cx="{f1(bx+u(dx))}" cy="{f1(tb+u(dy))}" r="{f1(max(1,u(.018)))}" style="fill: var(--accent-2)" fill-opacity=".8"/>')
    g = []
    k = e['kind']
    if k == 'sculpture':
        g.append(f'<rect x="{f1(bx-u(.24))}" y="{f1(tb-u(.1))}" width="{f1(u(.48))}" height="{f1(u(.1))}" fill="#9A9894"/>')
        g.append(f'<path d="M{f1(bx-u(.42))},{f1(tb-u(.1))} Q{f1(bx-u(.42))},{f1(tb-u(.48))} {f1(bx-u(.12))},{f1(tb-u(.52))} L{f1(bx+u(.12))},{f1(tb-u(.52))} Q{f1(bx+u(.42))},{f1(tb-u(.48))} {f1(bx+u(.42))},{f1(tb-u(.1))} Z" fill="url(#{pid}marble)"/>')
        g.append(f'<rect x="{f1(bx-u(.1))}" y="{f1(tb-u(.74))}" width="{f1(u(.2))}" height="{f1(u(.26))}" fill="#DAD8D3"/>')
        g.append(f'<ellipse cx="{f1(bx)}" cy="{f1(tb-u(.92))}" rx="{f1(u(.19))}" ry="{f1(u(.24))}" fill="url(#{pid}marble)"/>')
        top = 1.2
    elif k == 'gem':
        c = (bx, tb - u(.55)); R = u(.45)
        hexp = ' '.join(f'{f1(c[0]+R*math.cos(math.radians(90+60*i)))},{f1(c[1]-R*math.sin(math.radians(90+60*i)))}' for i in range(6))
        tri = ' '.join(f'{f1(c[0]+R*.62*math.cos(math.radians(90+120*i)))},{f1(c[1]-R*.62*math.sin(math.radians(90+120*i)))}' for i in range(3))
        g.append(f'<path d="M{f1(bx-u(.16))},{f1(tb)} L{f1(bx)},{f1(tb-u(.14))} L{f1(bx+u(.16))},{f1(tb)} Z" fill="url(#{pid}gold)"/>')
        g.append(f'<polygon points="{hexp}" fill="url(#{pid}gem)" stroke="#FFFFFF" stroke-opacity=".8" stroke-width="{f1(max(.8,u(.015)))}"/>')
        g.append(f'<polygon points="{tri}" fill="#FFFFFF" fill-opacity=".2" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="{f1(max(.6,u(.01)))}"/>')
        top = 1.05
    elif k == 'logo':
        c = (bx, tb - u(.55))
        g.append(f'<circle cx="{f1(c[0]+u(.05))}" cy="{f1(c[1]+u(.04))}" r="{f1(u(.38))}" fill="none" stroke="#6B3F00" stroke-width="{f1(u(.14))}"/>')
        g.append(f'<circle cx="{f1(c[0])}" cy="{f1(c[1])}" r="{f1(u(.38))}" fill="none" stroke="url(#{pid}gold)" stroke-width="{f1(u(.14))}"/>')
        g.append(f'<rect x="{f1(c[0]-u(.07))}" y="{f1(c[1]-u(.55))}" width="{f1(u(.14))}" height="{f1(u(.45))}" fill="url(#{pid}gold)"/>')
        top = 1.05
    elif k == 'painting':
        fw, fh = .7, 1.0
        g.append(f'<rect x="{f1(bx-u(.12))}" y="{f1(tb-u(.12))}" width="{f1(u(.24))}" height="{f1(u(.12))}" fill="url(#{pid}gold)"/>')
        g.append(f'<rect x="{f1(bx-u(fw))}" y="{f1(tb-u(.12+fh))}" width="{f1(u(2*fw))}" height="{f1(u(fh))}" fill="url(#{pid}gold)"/>')
        op = ' opacity=".75"' if fut else ''
        g.append(f'<rect x="{f1(bx-u(fw-.09))}" y="{f1(tb-u(.12+fh-.09))}" width="{f1(u(2*fw-.18))}" height="{f1(u(fh-.18))}" fill="url(#{pid}c{e.get("canvas","A")})"{op}/>')
        top = 1.2
    elif k == 'lens':
        c = (bx, tb - u(.7)); R = u(.55)
        g.append(f'<path d="M{f1(bx-u(.2))},{f1(tb)} L{f1(bx-u(.08))},{f1(tb-u(.18))} L{f1(bx+u(.08))},{f1(tb-u(.18))} L{f1(bx+u(.2))},{f1(tb)} Z" fill="url(#{pid}gold)"/>')
        g.append(f'<circle cx="{f1(c[0])}" cy="{f1(c[1])}" r="{f1(R*1.12)}" fill="none" stroke="url(#{pid}gold)" stroke-width="{f1(u(.07))}"/>')
        g.append(f'<circle cx="{f1(c[0])}" cy="{f1(c[1])}" r="{f1(R)}" fill="url(#{pid}lens)"/>')
        if s > 30:
            t = [(c[0], c[1] - R * .6), (c[0] + R * .52, c[1] + R * .32), (c[0] - R * .52, c[1] + R * .32)]
            g.append(f'<line x1="{f1(c[0]-R*1.6)}" y1="{f1(c[1]+R*.05)}" x2="{f1(c[0]-R*.25)}" y2="{f1(c[1]-R*.1)}" stroke="#FFFFFF" stroke-width="{f1(u(.025))}" stroke-linecap="round"/>')
            for dy, col in ((-.25, '#FFFFFF'), (0.0, 'var(--accent-2)'), (.25, 'var(--accent)')):
                g.append(f'<line x1="{f1(c[0]+R*.25)}" y1="{f1(c[1]-R*.02)}" x2="{f1(c[0]+R*1.7)}" y2="{f1(c[1]+R*(dy+.15))}" style="stroke: {col}" stroke-width="{f1(u(.025))}" stroke-linecap="round"/>')
            g.append(f'<polygon points="{" ".join(f"{f1(a)},{f1(b)}" for a,b in t)}" fill="#FFFFFF" fill-opacity=".25" stroke="#FFFFFF" stroke-width="{f1(u(.02))}" stroke-linejoin="round"/>')
            for _ in range(40):
                ang = rnd.uniform(0, 6.283); rad = rnd.uniform(1.3, 2.8) * R
                g.append(f'<circle cx="{f1(c[0]+math.cos(ang)*rad)}" cy="{f1(c[1]+math.sin(ang)*rad)}" r="{f1(rnd.uniform(.012,.03)*s)}" style="fill: var(--accent-2)" fill-opacity="{rnd.uniform(.3,.95):.2f}"/>')
        top = 1.35
    grp = '\n'.join(g)
    if fut:
        out.append(f'<g opacity=".8">{grp}</g>')
        out.append(f'<ellipse cx="{f1(bx)}" cy="{f1(tb-u(.55))}" rx="{f1(u(.55))}" ry="{f1(u(.65))}" fill="url(#{pid}scan)" opacity=".7"/>')
        out.append(dissolve(cam, rnd, [(bx + rnd.uniform(-.5, .5) * s, tb - (top + rnd.uniform(-.3, .35)) * s) for _ in range(16)], s))
    else:
        out.append(grp)
    if hov:
        # rotation cue: a gold orbit around the item, turning in place
        oy = tb - u(top * .5)
        out.append(f'<path d="M{f1(bx-u(.75))},{f1(oy)} A{f1(u(.75))},{f1(u(.2))} 0 1 0 {f1(bx+u(.55))},{f1(oy-u(.14))}" fill="none" style="stroke: var(--accent)" stroke-width="2" marker-end="url(#{pid}arr)"/>')
        out.append(f'<path d="M{f1(bx-u(.75))},{f1(oy)} A{f1(u(.75))},{f1(u(.2))} 0 0 1 {f1(bx+u(.55))},{f1(oy-u(.14))}" fill="none" style="stroke: var(--accent)" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="3 4"/>')
    if False:
        out.append(f'<rect x="{f1(bx-u(.8))}" y="{f1(tb-u(top+.15))}" width="{f1(u(1.6))}" height="{f1(by-tb+u(top+.15)+6)}" rx="12" fill="none" style="stroke: var(--accent)" stroke-width="2" stroke-dasharray="6 5"/>')
    out.append('</g>')
    if kk < .97:
        return '\n'.join(out), None
    lx, ly = bx, tb - u(top + .3)
    label = dict(x=lx, y=ly, title=e['title'], year=e['year'], future=fut, hover=hov, side=side)
    return '\n'.join(out), label


EMERGE0, EMERGE1 = 13.0, 30.0


def emerge(r):
    """1 = fully risen (close), 0 = under the ground (far). Also used in reverse once passed."""
    if r <= EMERGE0:
        return 1.0
    return max(0.0, 1 - (r - EMERGE0) / (EMERGE1 - EMERGE0))


def ground_ring(bx, by, s, r, pid, k):
    rx = .62 * s
    ry = rx * 1.8 / r
    glow = '' if k >= 1 else f'<ellipse cx="{f1(bx)}" cy="{f1(by)}" rx="{f1(rx*1.5)}" ry="{f1(ry*1.5)}" fill="url(#{pid}glow)" opacity="{.5*(1-k):.2f}"/>'
    return (f'{glow}<ellipse cx="{f1(bx)}" cy="{f1(by)}" rx="{f1(rx)}" ry="{f1(ry)}" fill="url(#{pid}hole)"/>'
            f'<ellipse cx="{f1(bx)}" cy="{f1(by)}" rx="{f1(rx)}" ry="{f1(ry)}" fill="none" style="stroke: var(--accent)" stroke-width="{f1(max(.8,.03*s))}"/>')


def dissolve(cam, rnd, pts2, s):
    out = []
    for (x, y) in pts2:
        sz = max(1.2, rnd.uniform(.03, .07) * s)
        col = 'var(--accent-2)' if rnd.random() < .5 else '#FFFFFF'
        out.append(f'<rect x="{f1(x)}" y="{f1(y)}" width="{f1(sz)}" height="{f1(sz)}" style="fill: {col}" fill-opacity="{rnd.uniform(.3,.85):.2f}"/>')
    return '\n'.join(out)


def label_html(l, scale=1.0):
    y_col = 'var(--accent-2)' if l['future'] else 'var(--accent)'
    fut = ('<span style="font-family: var(--font-mono); font-size: 10px; letter-spacing: .08em; color: var(--accent-2); border: 1px solid rgba(158,216,238,.5); border-radius: 4px; padding: 1px 4px">FUTUR</span>' if l['future'] else '')
    if l['hover']:
        return f'''<div style="position: absolute; left: {f1(l['x'])}px; top: {f1(l['y'])}px; transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center; gap: 0">
<div style="padding: 10px 14px; border-radius: 2px; {GLASS}; display: flex; flex-direction: column; gap: 4px; white-space: nowrap">
<div style="display: flex; gap: 8px; align-items: baseline"><span style="font-family: var(--font-mono); font-size: 13px; font-weight: 700; color: {y_col}">{l['year']}</span><span style="font-size: 15px; font-weight: 600">{esc(l['title'])}</span>{fut}</div>
<div style="font-size: 12px; color: var(--text-muted); display: flex; gap: 6px; align-items: center">Il tourne sur lui-même / cliquez pour l’attirer</div>
</div>
<div style="width: 1px; height: 18px; background: var(--accent)"></div>
</div>'''
    return f'''<div style="position: absolute; left: {f1(l['x'])}px; top: {f1(l['y'])}px; transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center">
<div style="padding: 5px 10px; border-radius: 2px; background: rgba(9,16,42,.66); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--border-glass); border-top: 2px solid var(--accent); display: flex; gap: 7px; align-items: center; white-space: nowrap; font-size: {12*scale:.0f}px">
<span style="font-family: var(--font-mono); font-weight: 700; color: {y_col}">{l['year']}</span><span style="font-weight: 600">{esc(l['title'])}</span>{fut}
</div>
<div style="width: 1px; height: 12px; background: rgba(158,216,238,.4)"></div>
</div>'''


def hud(year_now, progress, badge=None):
    """Museum HUD overlay for 1440x900 hall views."""
    pct = progress * 100
    b = badge_mini(badge) if badge else ''
    return f'''<div style="position: absolute; left: 32px; top: 28px; display: flex; align-items: center; gap: 12px">
<div style="width: 36px; height: 36px; border-radius: 2px; border: 1px dashed rgba(158,216,238,.5); display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 9px; color: var(--text-muted)">LOGO</div>
<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--font-display); font-size: 18px; letter-spacing: .04em">Team Name</span><span style="font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); letter-spacing: .06em">MUSÉE 2046</span></div>
</div>
<div style="position: absolute; right: 32px; top: 28px; display: flex; gap: 10px; align-items: center">
<a href="#" style="font-size: 14px; color: var(--text); text-decoration: none; padding: 10px 14px; border-radius: 3px; display: flex; gap: 8px; align-items: center; border: 1px solid var(--border-glass); background: rgba(9,16,42,.5)">{icon('access', 18)}Visite accessible</a>
<button type="button" style="font: inherit; font-size: 14px; color: var(--text); padding: 10px 16px; border-radius: 3px; display: flex; gap: 8px; align-items: center; border: 1px solid var(--border-glass); background: rgba(9,16,42,.5); cursor: pointer">{icon('map', 18)}Plan du musée</button>
</div>
<div style="position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); width: 520px; display: flex; flex-direction: column; gap: 8px; align-items: stretch">
<div style="display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 12px; color: var(--text-muted)"><span>2006</span><span style="color: var(--text); font-weight: 700">{year_now}</span><span>2046</span></div>
<div style="position: relative; height: 4px; border-radius: 2px; background: rgba(158,216,238,.18)">
<div style="position: absolute; left: 0; top: 0; bottom: 0; width: {pct:.0f}%; border-radius: 2px; background: var(--accent)"></div>
<div style="position: absolute; left: {pct:.0f}%; top: -5px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--text); box-shadow: 0 0 0 4px rgba(255,165,31,.35)"></div>
</div>
</div>
{b}'''


def badge_mini(v, extra_style='position: absolute; right: 32px; bottom: 28px;', hover=False):
    name, col, ic = VERDICTS[v]
    ring = 'box-shadow: 0 0 0 3px var(--accent), 0 18px 40px rgba(0,0,0,.45);' if hover else 'box-shadow: 0 18px 40px rgba(0,0,0,.45);'
    return f'''<button type="button" aria-label="Pass visiteur : {name}. Rejouer contre le Gardien" style="{extra_style} font: inherit; text-align: left; cursor: pointer; width: 264px; padding: 0; border: 0; border-radius: 3px; background: var(--color-paper); color: var(--ink); display: flex; overflow: hidden; {ring}">
<div style="width: 64px; display: flex; align-items: center; justify-content: center; background: {col}; color: var(--ink); border-right: 2px dashed rgba(11,20,51,.35)">{icon(ic, 30, 2)}</div>
<div style="flex: 1; padding: 10px 14px; display: flex; flex-direction: column; gap: 2px">
<span style="font-family: var(--font-mono); font-size: 10px; letter-spacing: .1em; color: var(--ink-muted)">PASS VISITEUR / 2046</span>
<span style="font-family: var(--font-display); font-size: 20px; letter-spacing: .02em; line-height: 1.15">{name}</span>
<span style="font-size: 12px; color: var(--ink-muted)">{'Rejouer contre le Gardien' if v != 'none' else 'Passer le contrôle'}</span>
</div>
</button>'''
