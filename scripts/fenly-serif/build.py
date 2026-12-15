"""Fenly Serif 3: a variable serif (wght 200 to 900, roman and italic) built from Fraunces (SIL OFL 1.1).
Changes from Fraunces: optical size fixed at 14, Softness 0 and Wonky 0 with their forms set into the outlines, the s (and every
accented s) drawn at full Softness so its terminals are round, lighter weights (Regular is Fraunces at 360, Bold at 680), x-height 500,
letters 14 units tighter on each side, tabular figures added (tnum), Fraunces' ss01 and case dropped, Latin and Latin Extended-A only,
renamed. Everything else is Fraunces' drawing."""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.ttProgram import Program
from fontTools.ttLib.tables._f_v_a_r import NamedInstance
from fontTools.varLib import instancer, build as varbuild
from fontTools.designspaceLib import DesignSpaceDocument, SourceDescriptor, AxisDescriptor
from fontTools.otlLib.builder import buildStatTable
from fontTools import subset

# Fraunces' variable fonts from Google Fonts (ofl/fraunces): "Fraunces[SOFT,WONK,opsz,wght].ttf" and its italic.
SRC = sys.argv[1] if len(sys.argv) > 1 else "fraunces"
FILES = {"normal": "Fraunces[SOFT,WONK,opsz,wght].ttf", "italic": "Fraunces-Italic[SOFT,WONK,opsz,wght].ttf"}
OPSZ, TRACK, XH0, XH = 14, -14, 964, 1000   # units of Fraunces' 2000 em
S_SOFT = 100                                # the s only: round terminals, same drawing
WEIGHTS = (200, 300, 400, 700, 900)  # 300 is the reading weight; 500 and 600 interpolate within 2 units
# Fenly Serif runs lighter than Fraunces: its Regular (400) is Fraunces at 360, its Bold (700) Fraunces at 680.
WEIGHT_MAP = ((200, 200), (400, 360), (700, 680), (900, 900))
# Basic Latin, Latin-1, Latin Extended-A, punctuation, currency and a few symbols: Seed's languages in half the file.
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x131, 0x237, 0x2C6, 0x2C7, 0x2D8, 0x2D9, 0x2DA, 0x2DB, 0x2DC, 0x2DD,
            *range(0x300, 0x330), *range(0x2010, 0x2050), 0x2070, *range(0x2074, 0x208A), *range(0x20A0, 0x20C1), 0x2113, 0x2116,
            0x2122, 0x2126, 0x212E, *range(0x2190, 0x2196), 0x2202, 0x2206, 0x220F, 0x2211, 0x2212, 0x2215, 0x2219, 0x221A, 0x221E,
            0x222B, 0x2248, 0x2260, 0x2264, 0x2265, 0x25CA, 0xFB01, 0xFB02]
NAMES = {200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black"}
LICENSE = "This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org"
COPYRIGHT = "Copyright 2018 The Fraunces Project Authors (https://github.com/undercasetype/Fraunces). Fenly Serif changes copyright 2026 Felipe Linares."


def fraunces_weight(w):
    for (a, la), (b, lb) in zip(WEIGHT_MAP, WEIGHT_MAP[1:]):
        if a <= w <= b: return la + (lb - la) * (w - a) / (b - a)
    raise ValueError(w)

def normalized(f, loc):
    n = {}
    for a in f["fvar"].axes:
        v = loc[a.axisTag]
        n[a.axisTag] = 0 if v == a.defaultValue else ((v - a.defaultValue) / (a.maxValue - a.defaultValue) if v > a.defaultValue else (v - a.defaultValue) / (a.defaultValue - a.minValue))
    return n

def swaps_at(f, n):
    """The rvrn swaps that apply at a normalized location: Fraunces swaps in its small-size and sober (non-wonky) forms this way."""
    t = f["GSUB"].table; axes = [a.axisTag for a in f["fvar"].axes]; out = {}
    for r in t.FeatureVariations.FeatureVariationRecord:
        if all(c.FilterRangeMinValue <= n[axes[c.AxisIndex]] <= c.FilterRangeMaxValue for c in r.ConditionSet.ConditionTable):
            for s in r.FeatureTableSubstitution.SubstitutionRecord:
                for li in s.Feature.LookupListIndex:
                    for st in t.LookupList.Lookup[li].SubTable: out.update(st.mapping)
    return out

def flat(f, swap):
    """Every glyph as plain contours, with the swaps applied (inside composites too)."""
    glyf = f["glyf"]; memo = {}
    def fl(g):
        if g in memo: return memo[g]
        gl = glyf[swap.get(g, g)]
        if gl.isComposite():
            C, E, F = [], [], []
            for c in gl.components:
                cc, ee, ff = fl(c.glyphName); off = len(C)
                if hasattr(c, "transform"):
                    (xx, xy), (yx, yy) = c.transform; cc = [(x * xx + y * yx, x * xy + y * yy) for x, y in cc]
                C += [(x + c.x, y + c.y) for x, y in cc]; E += [e + off for e in ee]; F += list(ff)
            r = (C, E, F)
        elif gl.numberOfContours <= 0: r = ([], [], [])
        else:
            co, ep, flg = gl.getCoordinates(glyf); r = (list(co), list(ep), list(flg))
        memo[g] = r; return r
    return {g: fl(g) for g in f.getGlyphOrder()}

def uses_s(f, g):
    gl = f["glyf"][g]
    return g == "s" or (gl.isComposite() and any(uses_s(f, c.glyphName) for c in gl.components))

def lowers(f):
    cm = f.getBestCmap(); s = {g for u, g in cm.items() if chr(u).islower()}
    return s | {g for u, g in cm.items() if 0x300 <= u <= 0x36F}

def static(path, w, soft):
    src = TTFont(path)
    loc = {"opsz": OPSZ, "wght": fraunces_weight(w), "SOFT": soft, "WONK": 0}
    swap = swaps_at(src, normalized(src, loc))
    f = instancer.instantiateVariableFont(src, loc)
    return f, flat(f, swap), swap

def master(style, w, out):
    path = os.path.join(SRC, FILES[style])
    f, P, swap = static(path, w, 0)
    if style == "normal":
        _, PS, _ = static(path, w, S_SOFT)
        for g in f.getGlyphOrder():
            if uses_s(f, swap.get(g, g)): P[g] = PS[g]
    lo = lowers(f); r = XH / XH0; ov = XH0 * 1.02; shift = ov - ov * r
    fy = lambda y: y if y < 0 else (y * r if y <= ov else y - shift)
    glyf, hm = f["glyf"], f["hmtx"]; adv0 = {g: hm[swap.get(g, g)][0] for g in f.getGlyphOrder()}
    for g in f.getGlyphOrder():
        co, ep, fl = P[g]; isl = g in lo; gl = Glyph()
        if co:
            gl.numberOfContours = len(ep)
            gl.coordinates = GlyphCoordinates([(round(x + TRACK), round(fy(y) if isl else y)) for x, y in co])
            gl.endPtsOfContours = ep; gl.flags = bytearray(fl); gl.program = Program(); gl.program.fromBytecode(b""); gl.recalcBounds(glyf)
        else: gl.numberOfContours = 0
        glyf[g] = gl
        adv = adv0[g]; hm[g] = (adv + 2 * TRACK if adv else 0, gl.xMin if co else 0)
    for lk in f["GPOS"].table.LookupList.Lookup:
        for st in lk.SubTable:
            t = lk.LookupType
            if t == 9: st, t = st.ExtSubTable, st.ExtensionLookupType
            if t == 4:
                for g, br in zip(st.BaseCoverage.glyphs, st.BaseArray.BaseRecord):
                    for a in br.BaseAnchor:
                        if a: a.XCoordinate += TRACK; a.YCoordinate = round(fy(a.YCoordinate)) if g in lo else a.YCoordinate
                for g, mr in zip(st.MarkCoverage.glyphs, st.MarkArray.MarkRecord):
                    a = mr.MarkAnchor; a.XCoordinate += TRACK
                    if g in lo: a.YCoordinate = round(fy(a.YCoordinate))
    f["GSUB"].table.FeatureVariations = None
    # rvrn is set into the outlines; ss01 brings back the pointed s; Fraunces' case turns lowercase into capitals.
    tags = {r.FeatureTag for tb in ("GSUB", "GPOS") for r in f[tb].table.FeatureList.FeatureRecord} - {"rvrn", "ss01", "case"}
    o = subset.Options(); o.layout_features = sorted(tags); o.name_IDs = ["*"]; o.name_languages = ["*"]; o.notdef_outline = True
    o.glyph_names = True; o.legacy_kern = True; o.hinting = False; o.drop_tables = []
    sb = subset.Subsetter(o); sb.populate(unicodes=UNICODES); sb.subset(f)
    tabular_figures(f)
    os2 = f["OS/2"]; os2.sxHeight = XH; os2.usWeightClass = w
    for t in ("STAT", "MVAR", "HVAR", "VVAR", "avar"):
        if t in f: del f[t]
    f.save(out)

def tabular_figures(f):
    """Fraunces' figures are proportional and it has no tnum: add zero.tf to nine.tf, each as wide as the widest figure and
    centered in it, behind a tnum feature, so numbers that change (a score, a counter) don't shift."""
    from fontTools.ttLib.tables import otTables as ot
    from fontTools.otlLib.builder import buildSingleSubstSubtable
    cm = f.getBestCmap(); digits = [cm[0x30 + i] for i in range(10)]
    glyf, hm = f["glyf"], f["hmtx"]; width = max(hm[d][0] for d in digits)
    order = f.getGlyphOrder(); mapping = {}
    for d in digits:
        t = d + ".tf"; co, ep, fl = glyf[d].getCoordinates(glyf); shift = (width - hm[d][0]) // 2
        gl = Glyph()
        if len(co):
            gl.numberOfContours = len(ep); gl.coordinates = GlyphCoordinates([(x + shift, y) for x, y in co])
            gl.endPtsOfContours = list(ep); gl.flags = bytearray(fl); gl.program = Program(); gl.program.fromBytecode(b"")
        else: gl.numberOfContours = 0
        order.append(t); glyf.glyphs[t] = gl; glyf.glyphOrder = order; gl.recalcBounds(glyf)
        hm[t] = (width, gl.xMin if len(co) else 0); mapping[d] = t
    f.setGlyphOrder(order); f["maxp"].numGlyphs = len(order)
    t = f["GSUB"].table
    lk = ot.Lookup(); lk.LookupType = 1; lk.LookupFlag = 0; lk.SubTable = [buildSingleSubstSubtable(mapping)]; lk.SubTableCount = 1
    t.LookupList.Lookup.append(lk); t.LookupList.LookupCount = len(t.LookupList.Lookup)
    fr = ot.FeatureRecord(); fr.FeatureTag = "tnum"; fr.Feature = ot.Feature(); fr.Feature.FeatureParams = None
    fr.Feature.LookupListIndex = [len(t.LookupList.Lookup) - 1]; fr.Feature.LookupCount = 1
    recs = t.FeatureList.FeatureRecord; recs.append(fr)
    order_idx = sorted(range(len(recs)), key=lambda i: recs[i].FeatureTag); remap = {old: new for new, old in enumerate(order_idx)}
    t.FeatureList.FeatureRecord = [recs[i] for i in order_idx]; t.FeatureList.FeatureCount = len(recs)
    new = remap[len(recs) - 1]
    for sr in t.ScriptList.ScriptRecord:
        for ls in [sr.Script.DefaultLangSys] + [l.LangSys for l in sr.Script.LangSysRecord]:
            if ls is None: continue
            ls.FeatureIndex = sorted([remap[i] for i in ls.FeatureIndex] + [new]); ls.FeatureCount = len(ls.FeatureIndex)

def family(style):
    ital = style == "italic"
    fam = "Fenly Serif"; ds = DesignSpaceDocument()
    ax = AxisDescriptor(); ax.tag, ax.name, ax.minimum, ax.default, ax.maximum = "wght", "Weight", 200, 400, 900; ds.addAxis(ax)
    os.makedirs("masters", exist_ok=True)  # static masters: open these in a font editor to draw changes
    for w in WEIGHTS:
        p = f"masters/{style}-{w}.ttf"; master(style, w, p)
        s = SourceDescriptor(); s.path = p; s.location = {"Weight": w}; s.familyName = fam; s.styleName = NAMES[w]
        ds.addSource(s)
    vf, _, _ = varbuild(ds)
    n = vf["name"]
    for rid in (0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17, 25): n.removeNames(nameID=rid)
    sub = "Italic" if ital else "Regular"
    n.setName(COPYRIGHT, 0, 3, 1, 0x409); n.setName(fam, 1, 3, 1, 0x409); n.setName(sub, 2, 3, 1, 0x409)
    n.setName(f"3.000;Fenly;FenlySerif-{sub}", 3, 3, 1, 0x409); n.setName(f"{fam} {sub}", 4, 3, 1, 0x409)
    n.setName("Version 3.000", 5, 3, 1, 0x409)
    n.setName(f"FenlySerif-{sub}", 6, 3, 1, 0x409); n.setName(LICENSE, 13, 3, 1, 0x409); n.setName("https://openfontlicense.org", 14, 3, 1, 0x409)
    n.setName(f"FenlySerif{'Italic' if ital else ''}", 25, 3, 1, 0x409)
    vf["head"].fontRevision = 3.0
    # Named weights, so desktop apps (Font Book, Figma) list ExtraLight to Black instead of one "Regular".
    vf["fvar"].instances = []
    for w in (200, 300, 400, 500, 600, 700, 800, 900):
        inst = NamedInstance(); inst.coordinates = {"wght": w}
        name = (NAMES[w] + (" Italic" if ital else "")).replace("Regular Italic", "Italic")
        inst.subfamilyNameID = n.addMultilingualName({"en": name}, mac=False)
        inst.postscriptNameID = n.addMultilingualName({"en": f"FenlySerif-{name.replace(' ', '')}"}, mac=False)
        vf["fvar"].instances.append(inst)
    buildStatTable(vf, [{"tag": "wght", "name": "Weight", "values": [{"value": w, "name": NAMES[w], **({"flags": 2, "linkedValue": 700} if w == 400 else {})} for w in (200, 300, 400, 500, 600, 700, 800, 900)]},
                        {"tag": "ital", "name": "Italic", "values": [{"value": 1 if ital else 0, "name": "Italic" if ital else "Roman", **({} if ital else {"flags": 2, "linkedValue": 1})}]}])
    vf["OS/2"].fsSelection = (vf["OS/2"].fsSelection & ~0b1100001) | (0b1 if ital else 0b1000000)
    vf["head"].macStyle = 2 if ital else 0
    vf.save(f"FenlySerif{'-Italic' if ital else ''}[wght].ttf")  # for desktop apps (Font Book, Figma)
    vf.flavor = "woff2"; out = f"FenlySerif-{'Italic-' if ital else ''}Variable.woff2"; vf.save(out); print(out, os.path.getsize(out) // 1024, "KB")

if __name__ == "__main__":
    family("normal"); family("italic")
