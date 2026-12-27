"""Build the site's original angular monospace in two weights.

Only needed to edit the type. Run with Python and fonttools, brotli and shapely.
The deployed WOFF2 files have no dependencies.
"""
from math import cos, radians, sin
from pathlib import Path

from fontTools import agl
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely import LineString, Polygon, box, union_all
from shapely.geometry.polygon import orient

ADVANCE, BASELINE = 600, 720


def line(*coords, w):
    points = list(zip(coords[::2], coords[1::2]))
    return LineString(points).buffer(w / 2, cap_style="flat", join_style="mitre")


def polygon(*coords):
    return Polygon(list(zip(coords[::2], coords[1::2])))


def octagon(x, y, u, v, cut):
    return polygon(x + cut, y, u - cut, y, u, y + cut, u, v - cut,
                   u - cut, v, x + cut, v, x, v - cut, x, y + cut)


def outline(weight):
    # Design coordinates run downwards, with the cap line at 0. The slanted
    # cuts echo the 45 degree shoulders of the site's wordmark.
    bold = weight == 700
    stem = 121 if bold else 90
    half = stem / 2
    L = 49 if bold else 57
    R = ADVANCE - L
    l, r = L + half, R - half
    b, t, x = BASELINE - half, half, 200 + half
    mid = 349
    dot = 144 if bold else 112
    glyphs = {}

    def draw(character, *parts):
        glyphs[character] = union_all(parts)

    def stroke(*coords, scale=1):
        return line(*coords, w=stem * scale)

    def square(a, y, size=dot):
        return box(a-size/2, y-size/2, a+size/2, y+size/2)

    def ring(top=0, bottom=720, left=L, right=R, cut=125, w=stem):
        # An inward 45° offset leaves a smaller cut inside the counter.
        return octagon(left, top, right, bottom, cut) - octagon(
            left+w, top+w, right-w, bottom-w, max(8, cut-.586*w))

    def open_c(top, d):
        return stroke(r, top+d+56, r, top+d, r-d, top, l+d, top, l, top+d,
                      l, b-d, l+d, b, r-d, b, r, b-d, r, b-d-56)

    def vee(top):
        return polygon(18, top, 18+stem, top, 300, 720-stem*1.2,
                       582-stem, top, 582, top, 300+stem*.65, 720,
                       300-stem*.65, 720)

    def cross(top):
        return polygon(26, top, 26+stem*1.15, top, 574, 720, 574-stem*1.15, 720)

    def ex(top):
        return cross(top).union(polygon(574, top, 574-stem*1.15, top,
                                         26, 720, 26+stem*1.15, 720))

    def zee(top):
        skip = stem * (1.31 if top else 1.18)
        return polygon(L,top, R,top, R,top+stem, L+skip,720-stem,
                       R,720-stem, R,720, L,720, L,720-stem,
                       R-skip,top+stem, L,top+stem)

    def snake(top, y, k, slope):
        # Legible apertures for both S and s, even on the small controls.
        end = 28 if top == x else 52
        return stroke(r, top+k+end, r, top+k, r-k, top, l+k, top, l, top+k,
                      l, y-k-slope, l+k, y-slope, r-k, y+slope, r, y+k+slope,
                      r, b-k, r-k, b, l+k, b, l, b-k, l, b-k-end)

    # Capitals
    draw("A", polygon(12,720, 300-stem*.65,0, 300+stem*.65,0, 588,720,
                      588-stem,720, 300,stem*1.2, 12+stem,720),
         box(156,419,444,419+stem))
    draw("B", box(L,0,L+stem,720),
         stroke(l,t, r-114,t, r-22,t+92, r-22,mid-79, r-101,mid, l,mid),
         stroke(314,mid, r-91,mid, r,mid+91, r,b-96, r-96,b, l,b))
    draw("C", open_c(t,99))
    draw("D", box(L,0,L+stem,720),
         stroke(l,t, r-130,t, r,t+130, r,b-130, r-130,b, l,b))
    draw("E", box(L,0,L+stem,720), box(L,0,R,stem), box(L,720-stem,R,720),
         box(L,mid-half,466,mid+half))
    draw("F", box(L,0,L+stem,720), box(L,0,R,stem), box(L,mid-half,473,mid+half))
    draw("G", open_c(t,99), stroke(290,392, r,392, r,b-99))
    draw("H", box(L,0,L+stem,720), box(R-stem,0,R,720), box(l,mid-half,r,mid+half))
    draw("I", box(300-half,0,300+half,720), box(101,0,499,stem), box(101,720-stem,499,720))
    draw("J", box(176,0,R,stem), stroke(r,t, r,b-98, r-98,b, l+98,b, l,b-98, l,465))
    draw("K", box(L,0,L+stem,720), polygon(l,362, 570-stem*1.32,0, 575,0, l,492),
         polygon(238,346, 327,287, 587,720, 587-stem*1.15,720))
    draw("L", box(L+14,0,L+14+stem,720), box(L+14,720-stem,554,720))
    draw("M", polygon(31,720, 31,0, 31+stem,0, 300,330, 569-stem,0, 569,0,
                      569,720, 569-stem*.88,720, 569-stem*.88,stem*2.05,
                      337,479, 263,479, 31+stem*.88,stem*2.05, 31+stem*.88,720))
    draw("N", box(L-5,0,L-5+stem,720), box(R-stem+5,0,R+5,720),
         polygon(L,0, L+stem+6,0, R,720, R-stem-6,720))
    draw("O", ring(cut=140))
    bowl = stroke(l,t, r-95,t, r,t+95, r,395-95, r-95,395, l,395)
    draw("P", box(L,0,L+stem,720), bowl)
    draw("Q", glyphs["O"], stroke(293,479, 554,773, scale=.88))
    draw("R", box(L,0,L+stem,720), bowl, polygon(233,397, 233+stem*1.17,397,
                                                579,720, 579-stem*1.17,720))
    draw("S", snake(t,361,87,34))
    draw("T", box(17,0,583,stem), box(300-half,0,300+half,720))
    draw("U", stroke(l,0, l,b-102, l+102,b, r-102,b, r,b-102, r,0))
    draw("V", vee(0))
    draw("W", polygon(18,0, 18+stem*.87,0, 174,515, 259,185, 341,185,
                      426,515, 582-stem*.87,0, 582,0, 492,720, 380,720,
                      300,402, 220,720, 108,720))
    draw("X", ex(0))
    draw("Y", polygon(6,0, 6+stem*1.15,0, 300,315, 594-stem*1.15,0, 594,0,
                      300+half,436, 300+half,720, 300-half,720, 300-half,436))
    draw("Z", zee(0))

    # Lowercase. Wide letters are opened up to use the entire cell. The
    # single-storey forms and flatter joins keep tiny sizes distinguishable.
    edge = 75 if bold else 81
    a = edge+half
    descender = 925
    knee = 77
    draw("a", stroke(L+24,x, r-knee,x, r,x+knee, r,b, l+knee,b, l,b-knee,
                     l,460+knee, l+knee,460, r,460))
    draw("b", box(L,0,L+stem,720), stroke(l,357, l+110,x, r-knee,x, r,x+knee,
                                           r,b-knee, r-knee,b, l,b))
    draw("c", open_c(x,80))
    draw("d", box(R-stem,0,R,720), stroke(r,x, l+knee,x, l,x+knee,
                                           l,b-knee, l+knee,b, r,b))
    draw("e", stroke(R-24,b, l+knee,b, l,b-knee, l,x+knee, l+knee,x,
                     r-knee,x, r,x+knee, r,460, l,460))
    draw("f", stroke(229,720, 229,t+98, 327,t, 530,t), box(55,244,481,244+stem))
    draw("g", stroke(r,x, l+knee,x, l,x+knee, l,b-knee, l+knee,b, r-104,b,
                     r,558), stroke(r,200, r,descender-half-knee, r-knee,descender-half, 102,descender-half))
    hump = stroke(l,359, l+114,x, r-knee,x, r,x+knee, r,720)
    draw("h", box(L,0,L+stem,720), hump)
    draw("i", square(306,dot/2), stroke(120,x, 306,x, 306,b),
         box(89,720-stem,514,720))
    draw("j", square(382,dot/2), stroke(138,x, 382,x, 382,descender-half-99,
                                       283,descender-half, 82,descender-half))
    draw("k", box(L,0,L+stem,720), polygon(l,441, 564-stem*1.47,200, 564,200, l,568),
         polygon(237,428, 312,370, 572,720, 572-stem*1.27,720))
    draw("l", stroke(107,t, 274,t, 274,b-83, 357,b, 517,b))
    lm, rm = 30+half*.88, 570-half*.88
    draw("m", box(30,200,30+stem*.88,720),
         stroke(lm,x+122, lm+122,x, rm-66,x, rm,x+66, rm,720, scale=.88),
         box(300-half*.85,x,300+half*.85,720))
    draw("n", box(L,200,L+stem,720), hump)
    draw("o", ring(top=200,cut=108))
    draw("p", box(L,200,L+stem,descender), stroke(l,x, r-knee,x, r,x+knee, r,b-knee,
                                            r-knee,b, l+110,b, l,558))
    draw("q", box(R-stem,200,R,descender), stroke(r,x, l+knee,x, l,x+knee, l,b-knee,
                                            l+knee,b, r-110,b, r,558))
    draw("r", box(edge,200,edge+stem,720), stroke(a,x+148, a+148,x, 527,x))
    draw("s", snake(x,460,57,15))
    draw("t", box(40,200,507,200+stem), stroke(217,53, 217,b-84, 301,b, 514,b))
    draw("u", box(R-stem,200,R,720), stroke(l,200, l,b-knee, l+knee,b, r-110,b, r,557))
    draw("v", vee(200))
    draw("w", stroke(lm,200, lm,b-65, lm+65,b, rm-65,b, rm,b-65, rm,200, scale=.88),
         box(300-half*.85,200,300+half*.85,b))
    draw("x", ex(200))
    draw("y", stroke(l,200, l,b-knee, l+knee,b, r-105,b, r,560),
         stroke(r,200, r,descender-half-knee, r-knee,descender-half, 105,descender-half))
    draw("z", zee(200))

    # Tabular numbers
    draw("0", ring(cut=116), stroke(l,605, r,115, scale=.79))
    draw("1", stroke(103,188, 246,t, 327,t, 327,b), box(93,720-stem,536,720))
    draw("2", stroke(l,206, l,t+94, l+94,t, r-94,t, r,t+94, r,259,
                     l,530, l,b, R,b))
    draw("3", stroke(L+28,t, r-92,t, r,t+92, r,mid-84, r-84,mid, 205,mid),
         stroke(r-84,mid, r,mid+84, r,b-92, r-92,b, L+21,b))
    draw("4", stroke(414,720, 414,t, 344,t, 58,449, 58,493, 583,493))
    draw("5", stroke(R,t, l,t, l,320, r-94,320, r,414, r,b-94, r-94,b, L,b))
    draw("6", stroke(R-35,t, l+118,t, l,t+118, l,b-95, l+95,b, r-95,b, r,b-95, r,428,
                     r-94,334, l+94,334, l,415))
    draw("7", polygon(L-15,0, R,0, R,stem+35, 219+half,720, 219-half,720,
                      R-stem,stem, L-15,stem))
    draw("8", ring(0,mid+half,cut=108), ring(mid-half,720,cut=115))
    draw("9", stroke(l+7,b, r-112,b, r,b-112, r,t+95, r-95,t, l+95,t, l,t+95, l,292,
                     l+94,386, r-95,386, r,301))

    # Common punctuation and interface symbols
    draw(" ", Polygon())
    draw("!", box(300-half,0,300+half,482), square(300,720-dot/2))
    draw("?", stroke(l,192, l,t+90, l+90,t, r-90,t, r,t+90, r,266, 300,391, 300,476),
         square(300,720-dot/2))
    draw(".", square(300,720-dot/2))
    draw(",", polygon(240,720-dot, 383,720-dot, 383,715, 265,864, 214,864, 272,720, 240,720))
    draw(":", glyphs["."], square(300,200+dot/2))
    draw(";", glyphs[","], square(300,200+dot/2))
    draw("·", square(300,421))
    draw("…", *(square(h,720-dot/2) for h in (114,300,486)))
    draw("'", box(300-half,0,300+half,234))
    draw('"', box(197-half,0,197+half,234), box(403-half,0,403+half,234))
    for char, centers in [("’",[280]),("”",[195,405])]:
        draw(char, *(stroke(c+50,0, c+50,108, c-57,236, scale=.9) for c in centers))
    for char, centers in [("‘",[320]),("“",[195,405])]:
        draw(char, *(stroke(c-50,245, c-50,136, c+57,8, scale=.9) for c in centers))
    draw("\u0060", stroke(209,-71,370,95,scale=.8))
    draw("^", stroke(97,305,300,61,503,305,scale=.85))
    draw("~", stroke(52,453,148,339,220,339,380,426,452,426,548,312,scale=.85))
    draw("|", box(300-half*.85,-57,300+half*.85,870))
    draw("/", stroke(81,773,519,-61,scale=.88))
    draw("\\", stroke(81,-61,519,773,scale=.88))
    draw("_", box(0,773,600,773+stem*.78))
    draw("=", box(68,245,532,245+stem*.85),box(68,467,532,467+stem*.85))
    draw("-", box(99,413-half*.85,501,413+half*.85))
    draw("−", box(62,396-half*.85,538,396+half*.85))
    draw("–", box(0,413-half*.85,600,413+half*.85))
    draw("—", glyphs["–"])
    draw("+", glyphs["−"],box(300-half*.85,158,300+half*.85,634))
    draw("×", stroke(107,195,493,581,scale=.82),stroke(107,581,493,195,scale=.82))
    draw("°", ring(0,300,150,450,70,stem*.64))
    draw("*", *(stroke(300,273,300+230*cos(radians(i)),273+230*sin(radians(i)),scale=.8)
                for i in range(-90,270,72)))
    draw("%", ring(4,271,31,256,61,stem*.67),ring(449,716,344,569,61,stem*.67),
         stroke(85,712,515,8,scale=.8))
    draw("#", stroke(250,19,119,694,scale=.78),stroke(486,19,355,694,scale=.78),
         box(45,195,583,195+stem*.79),box(17,460,555,460+stem*.79))
    draw("$", glyphs["S"], box(300-half*.62,-90,300+half*.62,810))
    draw("&", stroke(550,640, 172,251, 172,125, 245,t, 386,t, 454,125,
                     454,217, l,476, l,b-87, l+87,b, 330,b, 533,378, scale=.87))
    draw("@", stroke(465,686,159,686,64,591,64,134,160,38,440,38,536,134,
                     536,488,380,488,380,195, scale=.7),
         ring(195,532,183,445,55,stem*.7))
    for side, pair in ((1,0),(-1,1)):
        def bracket(c, *xy, scale=.85):
            q = [300+side*(u-300) if i%2 == 0 else u for i,u in enumerate(xy)]
            draw(c[pair], stroke(*q,scale=scale))
        bracket("()",435,-52,223,160,223,615,435,827)
        bracket("[]",445,-30,201,-30,201,793,445,793)
        bracket("{}",472,-30,361,-30,296,35,296,276,188,382,296,488,296,728,361,793,472,793)
        bracket("<>",510,102,102,364,510,626)
        bracket("‹›",393,212,187,418,393,624)
    for angle,char in enumerate("→↘↓↙←↖↑↗"):
        a = radians(45*angle)
        def arrow(*xy):
            pts = []
            for u,v in zip(xy[::2],xy[1::2]):
                pts.extend((300+cos(a)*u-sin(a)*v,365+sin(a)*u+cos(a)*v))
            return stroke(*pts,scale=.79)
        length = 295 if angle % 2 else 225
        draw(char, arrow(-length-8,0,length,0),arrow(length-205,-205,length,0,length-205,205))
    draw("↔", stroke(76,365,524,365,scale=.72),
         stroke(222,219,76,365,222,511,scale=.72),
         stroke(378,219,524,365,378,511,scale=.72))
    draw("⇄", stroke(40,260,506,260,380,134,scale=.72),
         stroke(560,490,94,490,220,616,scale=.72))
    draw("\u00a0", glyphs[" "])
    draw("\u2007", glyphs[" "])
    return glyphs


def glyph(geometry):
    pen = TTGlyphPen(None)
    if not geometry.is_empty:
        normalized = geometry.simplify(.9)
        for shape in getattr(normalized, "geoms", [normalized]):
            shape = orient(shape, sign=1)
            for ring in [shape.exterior, *shape.interiors]:
                points = [(round(x), BASELINE-round(y)) for x,y in ring.coords[:-1]]
                pen.moveTo(points[0])
                for point in points[1:]:
                    pen.lineTo(point)
                pen.closePath()
    return pen.glyph()


def build(weight):
    face = "Bold" if weight == 700 else "Regular"
    family = "Rowhammer"
    ps = family + "-" + face
    outlines = outline(weight)
    assert not set(map(chr, range(32,127))) - set(outlines)
    cmap = {ord(c): agl.UV2AGL.get(ord(c), f"uni{ord(c):04X}") for c in sorted(outlines)}
    glyphs = {".notdef": glyph(box(60,0,540,720) - box(120,60,480,660))}
    glyphs.update({name: glyph(outlines[chr(cp)]) for cp,name in cmap.items()})
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({name: (ADVANCE, getattr(g,"xMin",0)) for name,g in glyphs.items()})
    fb.setupHorizontalHeader(ascent=900, descent=-240)
    fb.setupNameTable({"familyName": family, "styleName": face,
                       "uniqueFontIdentifier": "1.000;R0WH;" + ps, "fullName": family + " " + face,
                       "psName": ps, "version": "Version 1.000"})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-240, sTypoLineGap=0,
                usWinAscent=900, usWinDescent=240, usWeightClass=weight,
                sCapHeight=720, sxHeight=520, fsSelection=32 if weight==700 else 64,
                fsType=0, achVendID="R0WH")
    fb.setupPost(isFixedPitch=1)
    fb.font["head"].macStyle = int(weight==700)
    fb.font["head"].created = fb.font["head"].modified = 3889728000
    fb.font.recalcTimestamp = False
    fb.font.flavor = "woff2"
    fb.save(Path(__file__).resolve().parents[1] / "assets" / (ps.lower() + ".woff2"))


if __name__ == "__main__":
    for weight in (400,700):
        build(weight)
