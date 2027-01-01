#!/usr/bin/env python3
"""Mushaf de Madina Tajwid : polices QPC V4, lignes 1405H, signes d'arret 1405H.

    pip install fonttools brotli pillow numpy
    python3 build.py            # necessite npm, git et un acces internet
Resultat dans ./out : index.html, data.json, waqf.ttf
"""
import numpy as np
from PIL import Image, ImageDraw, ImageChops
import json, glob, re, os, subprocess, tarfile, collections, statistics, unicodedata
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.cu2quPen import Cu2QuPen

SURAHS = [["الفاتحة","Al-Fatihah",7],["البقرة","Al-Baqarah",286],["آل عمران","Ali 'Imran",200],["النساء","An-Nisa",176],["المائدة","Al-Ma'idah",120],["الأنعام","Al-An'am",165],["الأعراف","Al-A'raf",206],["الأنفال","Al-Anfal",75],["التوبة","At-Tawbah",129],["يونس","Yunus",109],["هود","Hud",123],["يوسف","Yusuf",111],["الرعد","Ar-Ra'd",43],["ابراهيم","Ibrahim",52],["الحجر","Al-Hijr",99],["النحل","An-Nahl",128],["الإسراء","Al-Isra",111],["الكهف","Al-Kahf",110],["مريم","Maryam",98],["طه","Taha",135],["الأنبياء","Al-Anbya",112],["الحج","Al-Hajj",78],["المؤمنون","Al-Mu'minun",118],["النور","An-Nur",64],["الفرقان","Al-Furqan",77],["الشعراء","Ash-Shu'ara",227],["النمل","An-Naml",93],["القصص","Al-Qasas",88],["العنكبوت","Al-'Ankabut",69],["الروم","Ar-Rum",60],["لقمان","Luqman",34],["السجدة","As-Sajdah",30],["الأحزاب","Al-Ahzab",73],["سبإ","Saba",54],["فاطر","Fatir",45],["يس","Ya-Sin",83],["الصافات","As-Saffat",182],["ص","Sad",88],["الزمر","Az-Zumar",75],["غافر","Ghafir",85],["فصلت","Fussilat",54],["الشورى","Ash-Shuraa",53],["الزخرف","Az-Zukhruf",89],["الدخان","Ad-Dukhan",59],["الجاثية","Al-Jathiyah",37],["الأحقاف","Al-Ahqaf",35],["محمد","Muhammad",38],["الفتح","Al-Fath",29],["الحجرات","Al-Hujurat",18],["ق","Qaf",45],["الذاريات","Adh-Dhariyat",60],["الطور","At-Tur",49],["النجم","An-Najm",62],["القمر","Al-Qamar",55],["الرحمن","Ar-Rahman",78],["الواقعة","Al-Waqi'ah",96],["الحديد","Al-Hadid",29],["المجادلة","Al-Mujadila",22],["الحشر","Al-Hashr",24],["الممتحنة","Al-Mumtahanah",13],["الصف","As-Saf",14],["الجمعة","Al-Jumu'ah",11],["المنافقون","Al-Munafiqun",11],["التغابن","At-Taghabun",18],["الطلاق","At-Talaq",12],["التحريم","At-Tahrim",12],["الملك","Al-Mulk",30],["القلم","Al-Qalam",52],["الحاقة","Al-Haqqah",52],["المعارج","Al-Ma'arij",44],["نوح","Nuh",28],["الجن","Al-Jinn",28],["المزمل","Al-Muzzammil",20],["المدثر","Al-Muddaththir",56],["القيامة","Al-Qiyamah",40],["الانسان","Al-Insan",31],["المرسلات","Al-Mursalat",50],["النبإ","An-Naba",40],["النازعات","An-Nazi'at",46],["عبس","'Abasa",42],["التكوير","At-Takwir",29],["الإنفطار","Al-Infitar",19],["المطففين","Al-Mutaffifin",36],["الإنشقاق","Al-Inshiqaq",25],["البروج","Al-Buruj",22],["الطارق","At-Tariq",17],["الأعلى","Al-A'la",19],["الغاشية","Al-Ghashiyah",26],["الفجر","Al-Fajr",30],["البلد","Al-Balad",20],["الشمس","Ash-Shams",15],["الليل","Al-Layl",21],["الضحى","Ad-Duhaa",11],["الشرح","Ash-Sharh",8],["التين","At-Tin",8],["العلق","Al-'Alaq",19],["القدر","Al-Qadr",5],["البينة","Al-Bayyinah",8],["الزلزلة","Az-Zalzalah",8],["العاديات","Al-'Adiyat",11],["القارعة","Al-Qari'ah",11],["التكاثر","At-Takathur",8],["العصر","Al-'Asr",3],["الهمزة","Al-Humazah",9],["الفيل","Al-Fil",5],["قريش","Quraysh",4],["الماعون","Al-Ma'un",7],["الكوثر","Al-Kawthar",3],["الكافرون","Al-Kafirun",6],["النصر","An-Nasr",3],["المسد","Al-Masad",5],["الإخلاص","Al-Ikhlas",4],["الفلق","Al-Falaq",5],["الناس","An-Nas",6]]   # [nom arabe, nom latin, nombre de versets]

LIMIT = .22                          # seuil de ressemblance

# ---------------------------------------------------------------- 1. sources
def run(*a, cwd=None): subprocess.run(a, cwd=cwd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def npm(spec, dest):
    if os.path.isdir(dest): return
    os.makedirs(dest)
    run('npm', 'pack', spec, cwd=dest)
    with tarfile.open(glob.glob(dest + '/*.tgz')[0]) as t: t.extractall(dest, filter='data')
def git(url, commit, dest):
    if os.path.isdir(dest): return
    run('git', 'clone', '-q', url, dest); run('git', 'checkout', '-q', commit, cwd=dest)

npm('@tlawat/mushaf-fonts-qpc-v4-tajweed@1.20260912.0', 'src/fonts')
npm('quran-qcf4@1.1.0', 'src/qcf4')
git('https://github.com/zonetecde/mushaf-layout.git', 'd826d1b6640483ae02707a050774e6b0665ffce2', 'src/layout')
# polices QPC V1 (mushaf 1405H) du Complexe du Roi Fahd : seulement pour le signe lam-alif
if not os.path.isdir('src/qpc'):
    run('git', 'clone', '-q', '--filter=blob:none', '--no-checkout', 'https://github.com/nuqayah/qpc-fonts', 'src/qpc')

_fonts = {}
def font(p):
    if p not in _fonts:
        ext = 'woff' if p == 328 else 'woff2'
        _fonts[p] = TTFont(f'src/fonts/package/fonts/p{p}.{ext}')
    return _fonts[p]

# ---------------------------------------------------------------- 2. glyphes V4 -> mots
B = [json.load(open(f'src/qcf4/package/pages/{p:03d}.json')) for p in range(1, 605)]
def layout(kind, p): return json.load(open(f'src/layout/mushaf/{kind}/page-{p:03d}.json'))['lines']

bv = {}
for d in B:
    for l in d['lines']:
        for w in l['words']:
            if w['type'] in ('word', 'end'): bv.setdefault(w['verse_key'], []).append(w)
av = {}
for p in range(1, 605):
    for l in layout('QPC2', p):
        for w in l.get('words', []):
            s, a, n = w['location'].split(':')
            av.setdefault(s + ':' + a, []).append((int(n), w['word'], w['qpcV2'].split()))

def letters(s): return len([c for c in s if unicodedata.category(c) == 'Lo' and c not in 'ـٱا'])
count = {}                                  # nombre de glyphes de chaque mot
for v, bw in bv.items():
    words = [x for x in bw if x['type'] == 'word']
    toks = [[t, g] for _, t, g in sorted(av[v])]
    last = toks[-1][1]; endlen = len(last[-1])
    if len(last) > 1: toks[-1][1] = last[:-1]
    else: toks.pop()
    extra = len(words) - len(toks); i = 0
    for txt, g in toks:
        w = words[i]; count[id(w)] = len(''.join(g)); i += 1
        need = letters(re.sub('[۞۩]', '', txt)); got = letters(w['text'])
        while extra > 0 and i < len(words) and got < need and abs(need - got - letters(words[i]['text'])) < abs(need - got):
            got += letters(words[i]['text']); count[id(words[i])] = 0; i += 1; extra -= 1
    for w in words[i:]: count[id(w)] = 0
    for e in bw:
        if e['type'] == 'end': count[id(e)] = endlen

G = {}                                      # mot -> (page de police, glyphes)
for p, d in enumerate(B, 1):
    codes = [chr(c) for c in sorted(font(p).getBestCmap()) if c >= 0xFC41]; k = 0
    for l in d['lines']:
        for w in l['words']:
            if w['type'] in ('word', 'end'):
                G[id(w)] = (p, ''.join(codes[k:k + count[id(w)]])); k += count[id(w)]
    assert k == len(codes), ('glyphes non repartis page', p)

# ---------------------------------------------------------------- 3. lignes 1405H
WAQF = '\u06d6\u06d7\u06d8\u06d9\u06da\u06db'
word_at, end_of, last_n, end_n = {}, {}, {}, {}
for v, bw in bv.items():
    words = [x for x in bw if x['type'] == 'word' and count[id(x)] > 0]
    toks = sorted(av[v]); nums = [t[0] for t in toks]
    if len(toks[-1][2]) == 1: end_n[v] = nums.pop()
    else: end_n[v] = nums[-1] + 1
    last_n[v] = nums[-1]; end_of[v] = G[id([x for x in bw if x['type'] == 'end'][0])]
    for n, w in zip(nums, words): word_at[f'{v}:{n}'] = G[id(w)]

pages, verse_words, start = [], collections.defaultdict(list), {}
for p in range(1, 605):
    lines = []
    for l in layout('QPC1', p):
        if l['type'] == 'text':
            segs = []
            for w in l['words']:
                s, a, n = w['location'].split(':'); v = s + ':' + a; n = int(n)
                start.setdefault(int(s), p)
                if n == end_n[v]: segs.append(list(end_of[v])); continue
                seg = list(word_at[w['location']]); segs.append(seg)
                verse_words[v].append((''.join(c for c in w['word'] if c in WAQF), seg))
                if n == last_n[v] and len(w['qpcV1'].split()) > 1: segs.append(list(end_of[v]))
            lines.append(segs)
        elif l['type'] == 'basmala': lines.append(0)
        else: lines.append(int(l['surah']))
    pages.append(lines)

# ---------------------------------------------------------------- 4. signes d'arret
def glyph_name(p, ch): return font(p).getBestCmap()[ord(ch)]
def record(p, name):
    r = RecordingPen(); font(p).getGlyphSet()[name].draw(r); return r
def contours(rec):
    out, cur = [], []
    for op, args in rec.value:
        cur.append((op, args))
        if op in ('closePath', 'endPath'): out.append(cur); cur = []
    return out
def box(ops):
    pts = [q for _, args in ops for q in args if q]
    xs, ys = [q[0] for q in pts], [q[1] for q in pts]
    return min(xs), min(ys), max(xs), max(ys)
def ink(p, chars):
    boxes = []
    for ch in chars:
        for layer in font(p)['COLR'].ColorLayers[glyph_name(p, ch)]:
            if layer.colorID != 14:                       # 14 = cadres/ovales de repere
                boxes += [box(c) for c in contours(record(p, layer.name))]
    return boxes

# Dans V4 un signe d'arret est un glyphe separe, sans chasse, apres le mot.
# Les signes voulus sont ceux du texte 1405H (champ "word" de la mise en page).
# Le signe que V4 (1441H) affiche deja est reconnu par sa forme.
def mark_rec(p, ch):
    name = glyph_name(p, ch); out = RecordingPen()
    layers = font(p)['COLR'].ColorLayers.get(name)
    for n in [l.name for l in layers if l.colorID != 14] if layers else [name]:
        out.value += record(p, n).value
    return out

def image(p, ch):
    """Silhouette normalisee du signe (48x48) et ses proportions."""
    cs = contours(mark_rec(p, ch))
    if not cs: return None
    x0, y0, x1, y1 = box([o for c in cs for o in c]); w, h = x1 - x0 or 1, y1 - y0 or 1
    img = Image.new('1', (48, 48), 0)
    for c in cs:
        pts, last = [], None
        for op, args in c:
            if not args: continue
            if op == 'qCurveTo' and last and args[-1]:
                ctrl, end = list(args[:-1]), args[-1]
                for i, q in enumerate(ctrl):          # courbes quadratiques
                    nxt = end if i == len(ctrl) - 1 else ((q[0] + ctrl[i + 1][0]) / 2, (q[1] + ctrl[i + 1][1]) / 2)
                    for t in (.25, .5, .75, 1):
                        pts.append(tuple((1 - t) ** 2 * last[k] + 2 * t * (1 - t) * q[k] + t * t * nxt[k] for k in (0, 1)))
                    last = nxt
            else:
                pts += [q for q in args if q]; last = args[-1] or last
        if len(pts) > 2:
            m = Image.new('1', (48, 48), 0)
            ImageDraw.Draw(m).polygon([((x - x0) / w * 47, (y1 - y) / h * 47) for x, y in pts], fill=1)
            img = ImageChops.logical_xor(img, m)
    return np.array(img, dtype=np.float32), w / h

def small(seg):                      # glyphes sans chasse (signes) d'un mot
    hm = font(seg[0])['hmtx']
    return [i for i, c in enumerate(seg[1]) if i and hm[glyph_name(seg[0], c)][0] < 100]

words = [(t, seg) for v in verse_words for t, seg in verse_words[v]]
cands = []                           # (mot, position, image, proportions, signe 1405H)
for n, (target, seg) in enumerate(words):
    for i in small(seg):
        im = image(seg[0], seg[1][i])
        if im: cands.append((n, i, im[0], im[1], target[:1]))

# reconnaissance par ressemblance : modele moyen de chaque signe, puis reclassement
labels = [c[4] for c in cands]
for _ in range(3):
    models = {}
    for m in '\u06d6\u06d7\u06d8\u06da\u06db':
        sel = [c for c, l in zip(cands, labels) if l == m]
        models[m] = (np.mean([c[2] for c in sel], axis=0), float(np.median([c[3] for c in sel])))
    score = []
    for c in cands:
        d = {m: float(np.abs(c[2] - t).mean()) + .25 * abs(np.log(c[3] / r)) for m, (t, r) in models.items()}
        m = min(d, key=d.get); score.append((m, d[m]))
    labels = [m if d < LIMIT else '' for m, d in score]
found = collections.defaultdict(list)
for c, l in zip(cands, labels):
    if l: found[c[0]].append((c[1], l))
# trois signes de V4 dessines differemment des autres, deja corrects : on les garde
KEEP = {('7:179', '\u06da'), ('19:6', '\u06d6'), ('21:47', '\u06d7')}
where = {id(seg): v for v in verse_words for _, seg in verse_words[v]}
for c, (_, d) in zip(cands, score):
    target, seg = words[c[0]]
    if d >= LIMIT and (where[id(seg)], target[:1]) in KEEP: found[c[0]].append((c[1], target[:1]))

shape_src, changes = {}, []
best = {}
for c, (m, d) in zip(cands, score):
    if c[4] == m and d < best.get(m, (9,))[0]: best[m] = (d, c)
for m, (_, c) in best.items():
    seg = words[c[0]][1]; shape_src[m] = (seg[0], seg[1][c[1]])
for n, (target, seg) in enumerate(words):
    cur = found.get(n, [])
    if ''.join(m for _, m in cur) != target[:1]:
        changes.append((seg, [seg[1][i] for i, _ in cur], [i for i, _ in cur], target[:1]))

# formes des signes : reprises de V4 ; le signe "lam-alif" n'existe pas en V4 (1441H)
shapes = {}
for m, (p, ch) in shape_src.items():
    rec = mark_rec(p, ch)
    shapes[m] = (rec, box([o for c in contours(rec) for o in c]), 1.0, False)
# lam-alif : dans QPC V1 c'est un glyphe separe, le dernier du mot dans la mise en page 1405H
def lam_alif():
    for p in range(1, 605):
        for l in layout('QPC1', p):
            for w in l.get('words', []):
                codes = w['qpcV1'].replace(' ', '')
                if '\u06d9' in w['word'] and len(codes) == 2: return p, codes[-1], codes
p1, sign, _ = lam_alif()
name = f'QCF_P{p1:03d}.TTF'
run('git', 'checkout', '-q', '8a4f39d563ea69c994416a1692827e38156c548d', '--', 'mushaf/' + name, cwd='src/qpc')
v1 = TTFont('src/qpc/mushaf/' + name)
rec = RecordingPen(); v1.getGlyphSet()[v1.getBestCmap()[ord(sign)]].draw(rec)
ref = shapes['\u06d7'][1]
sb = box([o for c in contours(rec) for o in c])
shapes['\u06d9'] = (rec, sb, (ref[3] - ref[1]) / (sb[3] - sb[1]), False)

# position habituelle d'un signe par rapport au bord gauche du mot
def mark_box(p, ch): return box([o for c in contours(mark_rec(p, ch)) for o in c])
gaps = []
for seg, old, idx, b in changes:
    if old:
        rest = ''.join(c for i, c in enumerate(seg[1]) if i not in idx)
        ob = mark_box(seg[0], old[0])
        gaps.append(((ob[0] + ob[2]) / 2 - min(q[0] for q in ink(seg[0], rest)), ob[1]))
dx, dy = statistics.median(g[0] for g in gaps), statistics.median(g[1] for g in gaps)

new_glyphs = []
for seg, old, idx, b in changes:
    p = seg[0]
    seg[1] = ''.join(c for i, c in enumerate(seg[1]) if i not in idx)
    if not b: continue
    rec, sb, k, cubic = shapes[b]
    w, h = (sb[2] - sb[0]) * k, (sb[3] - sb[1]) * k
    word = ink(p, seg[1])
    if old:
        ob = mark_box(p, old[0]); cx, y = (ob[0] + ob[2]) / 2, ob[1]
    else:
        cx, y = min(q[0] for q in word) + dx, dy
    x = cx - w / 2
    tops = [q[3] for q in word if q[2] > x and q[0] < x + w and q[1] < y + h and q[3] > y - 40]
    if tops: y = max(y, max(tops) + 60)                   # ne pas toucher les lettres
    code = 0xFC41 + len(new_glyphs)
    new_glyphs.append((code, rec, (k, 0, 0, k, x - sb[0] * k, y - sb[1] * k), cubic))
    seg.append(chr(code))

order = ['.notdef'] + [f'w{c:04X}' for c, *_ in new_glyphs]
glyf, metrics = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (0, 0)}
for code, rec, mat, cubic in new_glyphs:
    pen = TTGlyphPen(None); target = Cu2QuPen(pen, 1.0, reverse_direction=False) if cubic else pen
    rec.replay(TransformPen(target, mat)); g = pen.glyph(); name = f'w{code:04X}'
    glyf[name] = g; metrics[name] = (0, 0)
fb = FontBuilder(2500, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap({c: f'w{c:04X}' for c, *_ in new_glyphs}); fb.setupGlyf(glyf)
for n in order:
    g = fb.font['glyf'][n]; g.recalcBounds(fb.font['glyf']); metrics[n] = (0, getattr(g, 'xMin', 0))
fb.setupHorizontalMetrics(metrics)
a_, d_ = font(1)['hhea'].ascent, font(1)['hhea'].descent
fb.setupHorizontalHeader(ascent=a_, descent=d_); fb.setupNameTable({'familyName': 'waqf', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=a_, sTypoDescender=d_, usWinAscent=a_, usWinDescent=-d_); fb.setupPost()
os.makedirs('out', exist_ok=True); fb.save('out/waqf.ttf')

# ---------------------------------------------------------------- 5. sortie
def advance(seg): return sum(font(seg[0])['hmtx'][glyph_name(seg[0], c)][0] for c in seg[1])
widths = [sum(map(advance, l)) / 2500 for pg in pages[2:581] for l in pg if isinstance(l, list)]
data = {'em': round(statistics.median(widths), 3), 'pages': pages,
        'surahs': [[s[0], s[1], start[i + 1], s[2]] for i, s in enumerate(SURAHS)]}
json.dump(data, open('out/data.json', 'w'), ensure_ascii=False, separators=(',', ':'))

HTML = r'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mushaf de Madina Tajwid</title>
<meta name="claude:search" content="Un mushaf de Madina en couleurs de tajwid, 604 pages de 15 lignes. On navigue par sourate ou par page et on note sa révision Facile, OK ou Difficile. Interface en français.">
<style>
:root{--bg:#f3efe4;--paper:#fffdf6;--ink:#1d2b24;--accent:#1f6b4f;--line:#d9d0b8}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;padding:10px;gap:10px}
header,nav,.rate,main{width:100%;max-width:520px}
header,nav,.rate{display:flex;gap:8px;align-items:center}
select,input,button{font:inherit;min-height:42px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink);padding:0 10px}
select{flex:1;min-width:0}input{width:76px}
button{cursor:pointer}nav button,.rate button{flex:1}
button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
main{background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 10px;color-scheme:light}
#page{direction:rtl;text-align:center;min-height:calc(15*var(--row,30px));display:flex;flex-direction:column;justify-content:center}.r{height:var(--row);flex:none;display:flex;align-items:center;justify-content:center}.t>div{display:flex;justify-content:space-between;flex:none}.t.wide{justify-content:flex-start}.wide>div{transform-origin:right center}
.w{font-family:p0;color:#111}.l{white-space:nowrap;line-height:1.6;font-palette:--tj}
.h{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0;padding:0 6px;border:2px solid #1d2b24;background:#3f8f4a;box-shadow:inset 0 0 0 2px #b89a45;color:#111}.h b{flex:1;background:#fff;border:1px solid #1d2b24;border-radius:20px;font:normal 24px/1.35 titres;white-space:nowrap;overflow:hidden;height:32px}.h i{width:30px;height:30px;flex:none;border-radius:50%;background:#3f8f4a;border:2px solid #fff;color:#fff;font:normal 8px/1.2 serif;display:flex;flex-direction:column;justify-content:center}
.b{line-height:1.8}
#leg{list-style:none;margin:8px 0 0;padding:8px 0 0;border-top:1px solid #4a9f5a;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:13px;color:#111}#leg s{display:inline-block;width:10px;height:10px;border-radius:50%;margin-left:6px;text-decoration:none}
#msg{font-size:13px;text-align:center}
</style></head><body>
<header><select id="surah" aria-label="Sourate"></select><input id="num" type="number" min="1" max="604" aria-label="Page"></header>
<main><div id="page"></div><div id="msg">Chargement…</div><ul id="leg" dir="rtl"><li data-i="3"><s></s>مدّ ٦ حركات لزومًا</li><li data-i="4"><s></s>مدّ ٢ أو ٤ أو ٦ جوازًا</li><li data-i="9"><s></s>مدّ واجب ٤ أو ٥ حركات</li><li data-i="5"><s></s>مدّ حركتان</li><li data-i="6"><s></s>إخفاء ومواقع الغُنّة</li><li data-i="1"><s></s>إدغام وما لا يلفظ</li><li data-i="7"><s></s>تفخيم</li><li data-i="8"><s></s>قلقلة</li></ul></main>
<nav><button id="next">‹ Suivante</button><button id="prev">Précédente ›</button></nav>
<div class="rate"><button data-r="Facile">Facile</button><button data-r="OK">OK</button><button data-r="Difficile">Difficile</button></div>
<script>
const CDN='https://cdn.jsdelivr.net/npm/@tlawat/mushaf-fonts-qpc-v4-tajweed@1.20260912.0/fonts/';
const $=i=>document.getElementById(i), fonts={};
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
let D, p=+location.hash.replace(/\D/g,'')||store('page')||1, ratings=store('ratings')||{};
const ar=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
// couleurs de la legende du mushaf ; 14 = cadres et ovales de repere de la police, masques
const MES={1:'#a9a9a9',2:'#a9a9a9',3:'#a02165',4:'#dc8035',5:'#b39436',6:'#40934a',7:'#356689',8:'#4d98d0',9:'#bc3774',10:'#111111',11:'#111111',12:'#ffffff',14:'transparent',15:'#a9a9a9'};
const OV=Object.entries(MES).map(([i,c])=>i+' '+c).join(',');
const seen=new Set(); const css=document.createElement('style'); document.head.append(css);
function rules(){document.querySelectorAll('#leg li').forEach(l=>l.firstChild.style.background=MES[l.dataset.i]);css.textContent=[...seen].map(n=>`@font-palette-values --tj{font-family:p${n};base-palette:0;override-colors:${OV}}`).join('')}
function palette(n){seen.add(n);rules()}
let tt; function titles(){return tt||(tt=new FontFace('titres','url(https://cdn.jsdelivr.net/npm/quran-qcf4@1.1.0/fonts-woff2/QCF4_QBSML.woff2)').load().then(f=>(document.fonts.add(f),f)).catch(e=>{tt=null;throw e}))}
function font(n){return fonts[n]||(fonts[n]=new FontFace('p'+n,n?`url(${CDN}p${n}.${n==328?'woff':'woff2'})`:'url(waqf.ttf)').load().then(f=>(document.fonts.add(f),palette(n),f)).catch(e=>{delete fonts[n];throw e}))}
function fit(){
  const W=$('page').clientWidth; if(!W)return;
  const size=W/(D.em*.97); $('page').style.setProperty('--row',(W*.114)+'px');
  document.querySelectorAll('#page .t').forEach(e=>{
    const row=e.firstChild; row.style.cssText='font-size:'+size+'px';
    e.classList.remove('wide');
    const w=row.getBoundingClientRect().width;
    if(w>W){row.style.transform=`scaleX(${W/w})`;e.classList.add('wide')}
    else if(w>W*.82)row.style.width=W+'px';
  });
  document.querySelectorAll('#page .b span').forEach(x=>x.style.fontSize=size*1.16+'px');
  document.querySelectorAll('#page .h b').forEach(x=>x.style.fontSize=W*.064+'px');
}
async function show(n){
  p=Math.min(604,Math.max(1,n|0||1)); store('page',p);
  $('num').value=p;
  let cur=0; D.surahs.forEach((s,i)=>{if(s[2]<=p)cur=i}); $('surah').value=cur;
  document.querySelectorAll('.rate button').forEach(b=>b.setAttribute('aria-pressed',ratings[p]===b.dataset.r));
  const at=p; $('msg').textContent='Chargement…'; $('page').innerHTML='';
  const lines=D.pages[p-1];
  const need=new Set([0,1]); lines.forEach(l=>Array.isArray(l)&&l.forEach(w=>need.add(w[0])));
  try{await Promise.all([...need].map(font).concat(titles()))}catch(e){if(at===p)$('msg').textContent='Police non chargée. Vérifiez la connexion puis réessayez.';return}
  if(at!==p)return;
  $('page').innerHTML=lines.map(l=>{
    if(l===0)return `<div class="r l b" style="font-family:p1"><span>\uFC41\uFC42\uFC43\uFC44</span></div>`;
    if(typeof l==='number'){const s=D.surahs[l-1];return `<div class="r"><div class="h"><i>ترتيبها<span>${ar(l)}</span></i><b aria-label="سورة ${s[0]}">${String.fromCharCode(61695+l)}</b><i>آياتها<span>${ar(s[3])}</span></i></div></div>`}
    return `<div class="r l t"><div>${l.map(w=>`<span style="font-family:p${w[0]}">${w[1]}${w[2]?`<span class="w">${w[2]}</span>`:''}</span>`).join('')}</div></div>`}).join('');
  fit(); $('msg').textContent='Page '+p+' sur 604';
  if(p<604)D.pages[p].forEach(l=>Array.isArray(l)&&l.forEach(w=>font(w[0]).catch(()=>{})));
}
fetch('data.json').then(r=>r.json()).then(d=>{
  D=d; $('surah').innerHTML=d.surahs.map((s,i)=>`<option value="${i}">${i+1}. ${s[1]} · ${s[0]}</option>`).join('');
  $('surah').onchange=e=>show(d.surahs[e.target.value][2]);
  rules();
  $('num').onchange=e=>show(+e.target.value);
  $('next').onclick=()=>show(p+1); $('prev').onclick=()=>show(p-1);
  addEventListener('keydown',e=>{if(e.key==='ArrowLeft')show(p+1);if(e.key==='ArrowRight')show(p-1)});
  let x=null; $('page').ontouchstart=e=>x=e.touches[0].clientX;
  $('page').ontouchend=e=>{const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>60)show(p+(dx>0?1:-1))};
  document.querySelectorAll('.rate button').forEach(b=>b.onclick=()=>{ratings[p]=ratings[p]===b.dataset.r?undefined:b.dataset.r;store('ratings',ratings);document.querySelectorAll('.rate button').forEach(c=>c.setAttribute('aria-pressed',ratings[p]===c.dataset.r))});
  addEventListener('resize',fit); show(p);
}).catch(()=>$('msg').textContent='Données non chargées.');
</script></body></html>
'''
open('out/index.html', 'w').write(HTML)
stats = collections.Counter('ajout' if not old else 'retrait' if not b else 'remplacement' for _, old, _, b in changes)
print('pages', len(pages), '| signes modifies', len(changes), dict(stats), '| formes', sorted(map(ascii, shapes)))
