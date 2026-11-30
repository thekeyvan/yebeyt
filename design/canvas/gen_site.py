"""The public website at yebeyt.com (owner, 30 Nov: we never had a real home page; it must be good for search,
and from it you install the app or play on the web). Desktop (1440) and phone (390) boards for the home,
a poet, a poem, the fal and the games, plus SiteSEO, the rules. The phones in the pictures are the app's own boards.
Run after gen_social (it only adds boards; gen_v11 places them)."""
import os, re, sys, json, random
P = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "gameicons.py"), encoding="utf-8").read())
exec(open(os.path.join(HERE, "emptyart.py"), encoding="utf-8").read())
lib = open(os.path.join(HERE, "gen_library.py"), encoding="utf-8").read()
exec(lib[lib.index("def book_svg"):lib.index("def book_tile")])
rd = lambda k: open(os.path.join(P, k), encoding="utf-8").read()
wr = lambda k, s: open(os.path.join(P, k), "w", encoding="utf-8").write(s)

jig = rd("JigsawE.dc.html")
HEAD, TAIL = jig[:jig.index('<div dir="rtl"')], jig[jig.index("</x-dc>"):]
def page(key, t, body, w, h, bg="#F1EFEA"):
    head = re.sub(r"<title>[^<]*</title>", f"<title>{t}</title>", HEAD, count=1)
    frame = (f"position: relative; width: {w}px; height: {h}px; box-sizing: border-box; background-color: {bg}; "
             "background-image: radial-gradient(#D9D5CE 1.2px, transparent 1.2px); background-size: 18px 18px; color: #14112B; "
             "font-family: 'Vazirmatn', sans-serif; display: flex; flex-direction: column; overflow: hidden;")
    wr(key, head + f'<div dir="rtl" style="{frame}">\n' + body + "</div>\n" + TAIL.replace('"width":390,"height":844', f'"width":{w},"height":{h}'))

def fa(n):
    return "".join("۰۱۲۳۴۵۶۷۸۹"[int(d)] if d.isdigit() else d for d in str(n))
POEM = "font-family: 'ParastooB', serif;"
TITLE = "font-family: 'Lalezar', sans-serif;"
CARD = "background: #FFFFFF; border-radius: 24px; box-shadow: 0 3px 12px rgba(20,17,43,0.08);"

# ---------------- data: the real ghazals, from the app's bundled Hafez ----------------
DATA = os.path.join(HERE, "..", "..", "apps", "ios", "Yebeyt", "Resources", "Data")
HAFEZ_BOOK = {q["path"]: q for q in json.load(open(os.path.join(DATA, "book-24.json"), encoding="utf-8"))["poems"]}
def clean(t):
    return re.sub(r"\s+", " ", t.replace("‌‌", "‌")).replace(" ِ", "ِ").strip()
G3 = HAFEZ_BOOK["/hafez/ghazal/sh3"]
COUPLETS = [(clean(c["m1"]), clean(c["m2"]), clean(c.get("meaning", ""))) for c in G3["couplets"]]
TOP = [(n, clean(HAFEZ_BOOK[f"/hafez/ghazal/sh{n}"]["couplets"][0]["m1"])) for n in (1, 3, 255, 184, 4, 2, 103, 130, 12, 8)]

IMG = {"حافظ": "/_blob/05993349bc76fc57449fc1f70208d3f4", "سعدی": "/_blob/edaf69952e782a1782b62dd0cfff59d8", "مولانا": "/_blob/2a4c917d315ec35f181197f163478728",
       "فردوسی": "/_blob/abb1f80c2ef9f9788c4c129e6f528eab", "خیام": "/_blob/9d8e9b659748d432ee291ddec65a3909", "فروغ": "/_blob/44edbbc3105b023278f424a6f8a15f7e",
       "سهراب": "/_blob/f75bd8401ea05cc70c966c1c693634c7", "نیما": "/_blob/d5d7bdaf204c62baaaf4cd02e8554da3"}
PCOL = {"حافظ": LAPIS, "سعدی": FIRE, "مولانا": GREEN, "فردوسی": INK, "خیام": AMBER, "فروغ": MAGENTA, "سهراب": DEEP, "نیما": FIRE}
SLUG = {"حافظ": "hafez", "سعدی": "saadi", "مولانا": "moulavi", "فردوسی": "ferdousi", "خیام": "khayyam", "فروغ": "forough", "سهراب": "sohrab", "نیما": "nima"}
def portrait(name, size, border=5):
    return (f'<span aria-hidden="true" style="width: {size}px; height: {size}px; flex-shrink: 0; box-sizing: border-box; border-radius: 50%; background: {PCOL[name]}; '
            f'border: {border}px solid #FFFFFF; overflow: hidden; {SH} display: block;"><img src="{IMG[name]}" alt="" style="width: 100%; height: 100%; object-fit: cover; display: block;"></span>')

# ---------------- the app's own screens, in a phone ----------------
def uniq(s, tag):
    for i in set(re.findall(r'id="([^"]+)"', s)):
        s = s.replace(f'id="{i}"', f'id="{i}{tag}"').replace(f"url(#{i})", f"url(#{i}{tag})").replace(f'href="#{i}"', f'href="#{i}{tag}"')
    return s
def phone(board, scale, tag, rot=0, shadow="0 24px 50px rgba(20,17,43,0.28)"):
    s = rd(board)
    body = uniq(s[s.index('<div dir="rtl"'):s.index("</x-dc>")], tag)
    body = re.sub(r"<a\b", "<span", body).replace("</a>", "</span>")  # a picture of a screen: no links inside, and no <a> in an <a>
    w, h, b = round(390 * scale), round(844 * scale), max(6, round(12 * scale))
    return (f'<div aria-hidden="true" style="direction: ltr; flex-shrink: 0; width: {w + 2 * b}px; height: {h + 2 * b}px; box-sizing: border-box; border-radius: {round(56 * scale)}px; '
            f'background: #14112B; padding: {b}px; box-shadow: {shadow}; transform: rotate({rot}deg);">'
            f'<div style="width: {w}px; height: {h}px; border-radius: {round(44 * scale)}px; overflow: hidden; position: relative;">'
            f'<div style="width: 390px; height: 844px; transform: scale({scale}); transform-origin: top left; position: absolute; top: 0; left: 0;">{body}</div></div></div>')

# ---------------- shared pieces ----------------
APPLE = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-1.9-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.8-1.7 0-3.2 1-4.1 2.5-1.8 3-.5 7.5 1.2 10 .8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.3-.8 1.5 0 1.9.8 3.3.8 1.4 0 2.2-1.2 3-2.4.9-1.4 1.3-2.8 1.3-2.8s-2.6-1-2.5-4.3zM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3z"></path></svg>'
GLOBE = sv('<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"></path>', 20, "currentColor", 2)
PLAY = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"></path></svg>'
CHEV = sv('<path d="M15 5l-7 7 7 7"></path>', 16, "currentColor", 2.6)
DOWN = sv('<path d="M6 9l6 6 6-6"></path>', 16, "currentColor", 2.6)

def logo(size=30, fg=INK):
    st = round(size * 0.62)
    return (f'<a href="SiteHome.dc.html" style="text-decoration: none; color: {fg}; display: flex; align-items: center; gap: 10px;">'
            f'<span aria-hidden="true" style="display: flex;"><span style="width: {st}px; height: {st}px; border-radius: {st // 3}px; background: {LAPIS}; border: 3px solid #FFFFFF; {SH} transform: rotate(-8deg);"></span>'
            f'<span style="width: {st}px; height: {st}px; border-radius: {st // 3}px; background: {FIRE}; border: 3px solid #FFFFFF; {SH} transform: rotate(10deg); margin-right: -{st // 3}px;"></span></span>'
            f'<span style="{TITLE} font-size: {size}px; line-height: 1; padding-top: 6px;">یه بیت</span></a>')

def store_btn(dark=True, small=False):
    pad = "9px 16px" if small else "13px 22px"
    bg, fg = ("#14112B", "#FFFFFF") if dark else ("#FFFFFF", INK)
    return (f'<a href="#" style="text-decoration: none; display: inline-flex; align-items: center; gap: 10px; background: {bg}; color: {fg}; border-radius: 16px; padding: {pad}; {SH}">{APPLE}'
            f'<span style="display: flex; flex-direction: column; line-height: 1.15;"><span style="font-size: 11px; opacity: 0.75;">دانلود از</span>'
            f'<span style="font-size: {15 if small else 18}px; font-weight: 800;">اپ‌استور</span></span></a>')
def web_btn(t="روی وب بازی کن", small=False, bg=LAPIS, fg="#FFFFFF", href="#"):
    pad = "11px 18px" if small else "16px 26px"
    return (f'<a href="{href}" style="text-decoration: none; display: inline-flex; align-items: center; gap: 10px; background: {bg}; color: {fg}; border-radius: 16px; padding: {pad}; '
            f'font-size: {15 if small else 18}px; font-weight: 800; {SH}">{GLOBE}{t}</a>')
def soon_chip(dark=False):
    c = "rgba(255,255,255,0.75)" if dark else "#4A4660"
    return f'<span style="font-size: 13px; color: {c};">رایگان · بدون ثبت‌نام شروع کن · اندروید: به‌زودی</span>'

NAV_LINKS = [("فال حافظ", "SiteFal.dc.html"), ("شاعرها", "SitePoet.dc.html"), ("بازی‌ها", "SiteGames.dc.html"), ("دانلود", "#download")]
def nav(active=""):
    links = "".join(f'<a href="{h}" style="text-decoration: none; color: {INK}; font-size: 16px; font-weight: {800 if t == active else 500}; '
                    f'{"border-bottom: 3px solid " + LAPIS + "; padding-bottom: 4px;" if t == active else ""}">{t}</a>' for t, h in NAV_LINKS)
    search = (f'<span style="display: flex; align-items: center; gap: 8px; width: 240px; background: #FFFFFF; border-radius: 999px; padding: 10px 16px; color: {GREY}; font-size: 14px; '
              f'box-shadow: 0 2px 8px rgba(20,17,43,0.06);">{sv(I["search"], 18, GREY, 2.2)}شاعر، شعر یا یه تیکه از بیت…</span>')
    return (f'<header style="flex-shrink: 0; display: flex; align-items: center; gap: 36px; padding: 22px 120px;">{logo()}'
            f'<nav style="display: flex; gap: 28px; align-items: center;">{links}</nav><span style="flex-grow: 1;"></span>{search}{web_btn("روی وب باز کن", True)}</header>')
def mnav():
    return (f'<header style="flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 16px 16px 8px;">{logo(26)}<span style="flex-grow: 1;"></span>'
            f'<span style="width: 42px; height: 42px; border-radius: 50%; background: #FFFFFF; display: flex; align-items: center; justify-content: center; {SH}">{sv(I["search"], 20, INK, 2.4)}</span>'
            f'<span style="width: 42px; height: 42px; border-radius: 50%; background: #FFFFFF; display: flex; align-items: center; justify-content: center; {SH}">{sv("<path d=\"M4 7h16M4 12h16M4 17h16\"></path>", 20, INK, 2.4)}</span></header>')

def crumbs(*parts, pad="0 120px"):
    items = []
    for i, p in enumerate(parts):
        last = i == len(parts) - 1
        items.append(f'<span style="color: {INK if last else LAPIS}; font-weight: {700 if last else 500};">{p}</span>')
    sep = f'<span style="color: {GREY};">{CHEV}</span>'
    return f'<nav aria-label="مسیر" style="flex-shrink: 0; display: flex; align-items: center; gap: 8px; font-size: 14px; padding: {pad};">{sep.join(items)}</nav>'

def h2(t, sub="", link="", size=40):
    l = f'<a href="#" style="text-decoration: none; color: {LAPIS}; font-size: 15px; font-weight: 800;">{link}</a>' if link else ""
    s = f'<span style="font-size: 16px; color: #4A4660;">{sub}</span>' if sub else ""
    return (f'<div style="display: flex; align-items: flex-end; gap: 16px;"><div style="display: flex; flex-direction: column; gap: 4px; flex-grow: 1;">'
            f'<h2 style="margin: 0; {TITLE} font-weight: 400; font-size: {size}px; line-height: 1.2;">{t}</h2>{s}</div>{l}</div>')

FOOT_COLS = [("شاعرها", ["حافظ", "سعدی", "مولانا", "فردوسی", "خیام", "نیما", "فروغ", "همه‌ی شاعرها"]),
             ("پرخواننده‌ها", ["فال حافظ", "غزلیات حافظ", "رباعیات خیام", "گلستان سعدی", "شاهنامه", "مثنوی معنوی"]),
             ("یه بیت", ["بازی‌ها", "دانلود اپ", "پشتیبانی", "حریم خصوصی", "شرایط استفاده", "English"])]
def footer(mobile=False):
    use = [FOOT_COLS[0], FOOT_COLS[2]] if mobile else FOOT_COLS
    cols = "".join(f'<div style="display: flex; flex-direction: column; gap: 10px; min-width: 0;"><span style="font-weight: 800; font-size: 15px; color: #FFFFFF;">{h}</span>'
                   + "".join(f'<a href="#" style="text-decoration: none; color: rgba(255,255,255,0.7); font-size: 14px;">{x}</a>' for x in (xs[:5] if mobile else xs)) + "</div>" for h, xs in use)
    about = (f'<div style="display: flex; flex-direction: column; gap: 14px; max-width: 340px;">{logo(30, "#FFFFFF")}'
             f'<span style="font-size: 14px; color: rgba(255,255,255,0.75); line-height: 1.9;">شعر فارسی، به زبون امروز. دیوان شاعرها با معنی و خوانش، فال حافظ و نُه تا بازی با بیت‌ها.</span>'
             f'<div style="display: flex; gap: 10px; flex-wrap: wrap;">{store_btn(False, True)}{web_btn("روی وب", True, "rgba(255,255,255,0.12)")}</div></div>')
    pad = "36px 20px 28px" if mobile else "56px 120px 40px"
    fine = (f'<div style="border-top: 1px solid rgba(255,255,255,0.14); padding-top: 18px; display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 12px; color: rgba(255,255,255,0.55);">'
            f'<span>متن شعرها و خوانش‌ها از <span style="color: #FFFFFF;">گنجور</span></span><span>© ۱۴۰۵ یه بیت</span></div>')
    return (f'<footer style="flex-shrink: 0; margin-top: auto; background: #14112B; color: #FFFFFF; padding: {pad}; display: flex; flex-direction: column; gap: 32px;">'
            + (f'<div style="display: flex; flex-direction: column; gap: 28px;">{about}<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">{cols}</div></div>{fine}</footer>' if mobile else
             f'<div style="display: flex; gap: 64px;">{about}<span style="flex-grow: 1;"></span>{cols}</div>{fine}</footer>'))

def qr(size=132):
    r = random.Random(11)
    n = 21
    c = size / n
    cells = []
    for y in range(n):
        for x in range(n):
            corner = (x < 7 and y < 7) or (x >= n - 7 and y < 7) or (x < 7 and y >= n - 7)
            if corner:
                lx, ly = x % 14 if x < 7 else x - (n - 7), y if y < 7 else y - (n - 7)
                on = lx in (0, 6) or ly in (0, 6) or (2 <= lx <= 4 and 2 <= ly <= 4)
            else:
                on = r.random() < 0.48
            if on:
                cells.append(f'<rect x="{x * c:.1f}" y="{y * c:.1f}" width="{c + 0.3:.1f}" height="{c + 0.3:.1f}"></rect>')
    return f'<svg aria-hidden="true" width="{size}" height="{size}" viewBox="0 0 {size} {size}" fill="#14112B">{"".join(cells)}</svg>'

FAQ = [("یه بیت رایگانه؟", "آره. خوندن، فال، بازی‌های تکی و مشاعره با دوستات رایگانه."),
       ("برای شروع حساب لازمه؟", "نه. بدون حساب می‌خونی، فال می‌گیری و بازی می‌کنی. فقط برای امتیاز، رده‌بندی و بازی با دوستات با اپل یا گوگل وارد می‌شی."),
       ("نسخه‌ی اندروید داره؟", "به‌زودی. تا اون موقع همه‌چیز روی وب هم هست، توی مرورگر گوشیت: app.yebeyt.com"),
       ("شعرها از کجا میاد؟", "متن شعرها، معنی‌ها و خوانش‌ها از گنجور میاد، بزرگ‌ترین مجموعه‌ی آزاد شعر فارسی."),
       ("فال حافظ چطوری گرفته می‌شه؟", "نیت می‌کنی، دیوان رو نگه می‌داری و یکی از ۴۹۵ غزل حافظ برات باز می‌شه، با معنی ساده‌ی بیت اولش.")]
def faq(items=FAQ, mobile=False):
    rows = []
    for i, (q, a) in enumerate(items):
        open_ = i == 0
        rows.append(f'<div style="{CARD} padding: {16 if mobile else 20}px {18 if mobile else 24}px; display: flex; flex-direction: column; gap: 8px;">'
                    f'<div style="display: flex; align-items: center; gap: 12px;"><h3 style="margin: 0; font-size: {16 if mobile else 18}px; font-weight: 800; flex-grow: 1; font-family: \'Vazirmatn\', sans-serif;">{q}</h3>'
                    f'<span style="color: {LAPIS}; display: flex; transform: rotate({180 if open_ else 0}deg);">{DOWN}</span></div>'
                    + (f'<p style="margin: 0; font-size: 15px; line-height: 1.9; color: #4A4660;">{a}</p>' if open_ else "") + "</div>")
    return f'<div style="display: flex; flex-direction: column; gap: 10px;">{"".join(rows)}</div>'

def box(w, h, *pieces):
    return f'<div style="position: relative; width: {w}px; height: {h}px; flex-shrink: 0;">{"".join(pieces)}</div>'

def section(inner, pad="56px 120px", bg="", extra=""):
    b = f"background: {bg};" if bg else ""
    return f'<section style="flex-shrink: 0; padding: {pad}; display: flex; flex-direction: column; gap: 28px; {b} {extra}">{inner}</section>'

def couplet_card(m1, m2, poet, date, size=32, mobile=False):
    acts = "".join(f'<a href="{h}" style="text-decoration: none; display: inline-flex; align-items: center; gap: 8px; background: {bg}; color: {fg}; border-radius: 14px; padding: 10px 16px; font-size: 14px; font-weight: 800;">{t}</a>'
                   for t, h, bg, fg in [("کل غزل", "SitePoem.dc.html", "#EEF0FF", LAPIS), ("بازی با این بیت", "#", "#FFF1EC", FIRE), ("معنی", "SitePoem.dc.html", "#F3F1F6", INK)])
    return (f'<div style="{CARD} padding: {22 if mobile else 36}px; display: flex; flex-direction: column; gap: {14 if mobile else 20}px; align-items: center; text-align: center; position: relative;">'
            f'<span style="align-self: stretch; display: flex; align-items: center; gap: 10px; font-size: 13px; color: {GREY};"><span style="background: {AMBER}; color: {INK}; border-radius: 999px; padding: 3px 12px; font-weight: 800;">بیت امروز</span>{date}</span>'
            f'<p style="margin: 0; {POEM} font-size: {size}px; line-height: 1.9;">{m1}<br>{m2}</p>'
            f'<a href="SitePoet.dc.html" style="text-decoration: none; color: {INK}; display: flex; align-items: center; gap: 10px;">{portrait(poet, 40, 3)}<span style="font-weight: 800; font-size: 15px;">{poet}</span></a>'
            f'<div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: center;">{acts}</div></div>')

# ======================================================= HOME (desktop)
hero_phones = (f'<div style="position: relative; width: 600px; height: 640px; flex-shrink: 0;">'
               f'{at(330, 70, phone("FalResult.dc.html", 0.6, "h1", 8))}{at(0, 90, phone("GamesE.dc.html", 0.6, "h2", -8))}'
               f'{at(150, 10, phone("Calm.dc.html", 0.68, "h3", 0), 0, 3)}'
               f'{at(560, 40, nabat(150), 18, 4)}{at(20, 560, game_icon("jigsaw", 84, 5), -12, 4)}{at(510, 540, game_icon("mosh", 76, 5), 10, 4)}'
               f'{sparkle(80, 40, AMBER, 26)}{sparkle(560, 300, MAGENTA, 20)}{sparkle(40, 400, LAPIS, 18)}</div>')
hero = (f'<section style="flex-shrink: 0; padding: 30px 120px 40px; display: flex; align-items: center; gap: 40px;">'
        f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 22px;">'
        f'<span style="align-self: flex-start; background: #FFFFFF; border-radius: 999px; padding: 6px 14px; font-size: 14px; font-weight: 700; {SH}">شعر فارسی، به زبون امروز</span>'
        f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 88px; line-height: 1.05;">هر بیت،<br><span style="color: {LAPIS};">یه بازی.</span></h1>'
        f'<p style="margin: 0; font-size: 20px; line-height: 1.9; color: #4A4660; max-width: 520px;">دیوان حافظ و سعدی و مولانا توی جیبت، با معنی و خوانش. هر روز یه بیت، فال حافظ، نُه تا بازی با شعر و مشاعره با دوستات.</p>'
        f'<div style="display: flex; gap: 12px; align-items: center;">{store_btn()}{web_btn()}</div>{soon_chip()}</div>{hero_phones}</section>')

poets_row = "".join(f'<a href="SitePoet.dc.html" style="text-decoration: none; color: {INK}; display: flex; flex-direction: column; align-items: center; gap: 10px;">{portrait(n, 112)}'
                    f'<span style="{TITLE} font-size: 22px;">{n}</span></a>' for n in IMG)

FEATURES = [("بخون", "۴۸ شاعر، ۱۲۰ کتاب. بیت به بیت با معنی، و خوانش گنجور.", LAPIS, "#FFFFFF", "کتابخونه رو ببین", "Library.dc.html"),
            ("بازی کن", "جورچین بیت، حدس شاعر، مصراع دوم و شش بازی دیگه.", FIRE, "#FFFFFF", "بازی‌ها", "GamesE.dc.html"),
            ("فال بگیر", "نیت کن، دیوان رو نگه دار، غزلت باز می‌شه.", AMBER, INK, "فال حافظ", "FalResult.dc.html"),
            ("با دوستات", "مشاعره، چالش و دیوان مشترک. بیت بفرست، جواب بگیر.", MAGENTA, "#FFFFFF", "مشاعره", "PlayMosh.dc.html")]
def feature(t, body, bg, fg, link, board, i):
    sub = "rgba(255,255,255,0.85)" if fg == "#FFFFFF" else "#4A4660"
    return (f'<a href="#" style="text-decoration: none; color: {fg}; position: relative; height: 540px; box-sizing: border-box; border-radius: 32px; background: {bg}; '
            f'border: 6px solid #FFFFFF; box-shadow: 0 6px 20px rgba(20,17,43,0.14); padding: 26px; display: flex; flex-direction: column; gap: 10px; overflow: hidden;">'
            f'<h3 style="margin: 0; {TITLE} font-weight: 400; font-size: 40px; line-height: 1.1;">{t}</h3><p style="margin: 0; font-size: 15px; line-height: 1.8; color: {sub};">{body}</p>'
            f'<span style="font-size: 14px; font-weight: 800; display: flex; align-items: center; gap: 6px;">{link} {CHEV}</span>'
            f'<div style="position: absolute; bottom: -190px; left: 50%; margin-left: -110px;">{phone(board, 0.52, f"f{i}", -4 if i % 2 else 4)}</div></a>')
features = "".join(feature(*f, i) for i, f in enumerate(FEATURES))

top_rows = "".join(f'<a href="SitePoem.dc.html" style="text-decoration: none; color: {INK}; display: flex; align-items: center; gap: 14px; {CARD} padding: 14px 18px;">'
                   f'<span style="{TITLE} font-size: 20px; color: {LAPIS}; min-width: 44px; padding-top: 4px;">{fa(n)}</span><span style="{POEM} font-size: 21px; flex-grow: 1;">{m}</span>'
                   f'<span style="color: {GREY}; display: flex;">{CHEV}</span></a>' for n, m in TOP[:8])

GAME_LINE = {"daily": "هر روز یه کلمه‌ی گمشده", "jigsaw": "تیکه‌ها رو بچین", "poet": "بیت مال کیه؟", "misra": "نیمه‌ی دوم رو پیدا کن", "book": "شاهنامه یا گلستان؟",
             "match": "بیت و معنیش", "listen": "گوش کن و حدس بزن", "mosh": "با یه دوست، نوبتی", "duel": "پنج دور، رودررو"}
def game_card(k, i, mobile=False):
    name = GAME[k][0]
    size = 64 if mobile else 84
    return (f'<a href="#" style="text-decoration: none; color: {INK}; {CARD} padding: {14 if mobile else 20}px; display: flex; {"flex-direction: column; align-items: center; text-align: center;" if not mobile else "align-items: center;"} gap: 12px;">'
            f'{game_icon(k, size, 5)}<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1;"><span style="{TITLE} font-size: {20 if mobile else 24}px;">{name}</span>'
            f'<span style="font-size: 13px; color: #4A4660;">{GAME_LINE[k]}</span></span>'
            + ("" if mobile else f'<span style="font-size: 13px; font-weight: 800; color: {LAPIS}; display: flex; align-items: center; gap: 6px;">{GLOBE}روی وب بازی کن</span>') + "</a>")
games_grid = "".join(game_card(k, i) for i, k in enumerate(GAME))

fal_band = (f'<section style="flex-shrink: 0; margin: 0 120px; border-radius: 40px; background-color: {DEEP}; background-image: radial-gradient(rgba(255,255,255,0.16) 1.2px, transparent 1.2px); '
            f'background-size: 18px 18px; color: #FFFFFF; padding: 56px 64px; display: flex; align-items: center; gap: 48px; border: 6px solid #FFFFFF; box-shadow: 0 10px 30px rgba(20,17,43,0.2);">'
            f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 18px;"><span style="align-self: flex-start; background: {AMBER}; color: {INK}; border-radius: 999px; padding: 4px 14px; font-weight: 800; font-size: 14px;">همین‌جا، روی همین صفحه</span>'
            f'<h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 64px; line-height: 1.1;">فال حافظ بگیر</h2>'
            f'<p style="margin: 0; font-size: 18px; line-height: 1.9; color: rgba(255,255,255,0.85); max-width: 520px;">نیت کن، دیوان رو نگه دار، غزلت باز می‌شه. با «حافظ چی می‌گه؟» به زبون ساده، کل غزل و خوانشش.</p>'
            f'<div style="display: flex; gap: 12px;">{cta_btn("نیت کن و فال بگیر", "SiteFal.dc.html", AMBER, INK)}</div></div>'
            f'<div style="flex-shrink: 0; width: 420px; display: flex; justify-content: center;">{box(420, 320, at(90, 30, ghazal_book(200, 250, LAPIS), -6, 2), at(270, 70, nabat(170), 16, 3), sparkle(40, 60, AMBER, 28), sparkle(360, 250, "#FFFFFF", 20))}</div></section>')

download = (f'<section id="download" style="flex-shrink: 0; margin: 0 120px; {CARD} border-radius: 40px; padding: 48px 56px; display: flex; align-items: center; gap: 48px; position: relative; overflow: hidden;">'
            f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 16px;"><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 52px; line-height: 1.1;">یه بیت رو نصب کن</h2>'
            f'<p style="margin: 0; font-size: 18px; line-height: 1.9; color: #4A4660; max-width: 520px;">روی آیفون از اپ‌استور. روی اندروید و کامپیوتر، همه‌چیز توی مرورگر هم هست؛ بدون نصب.</p>'
            f'<div style="display: flex; gap: 12px;">{store_btn()}{web_btn()}</div>{soon_chip()}</div>'
            f'<div style="flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 10px; background: #FBF8F1; border-radius: 24px; padding: 20px;">{qr()}'
            f'<span style="font-size: 13px; color: #4A4660;">با دوربین گوشی اسکن کن</span></div>'
            f'<div style="flex-shrink: 0; margin-bottom: -200px; align-self: flex-end;">{phone("Explore.dc.html", 0.5, "dl", -6)}</div></section>')

home = (nav() + hero
        + section(couplet_card(*COUPLETS[0][:2], "حافظ", "دوشنبه ۱۰ آذر · هر روز یه بیت تازه", 38), "20px 280px 40px")
        + section(h2("چهار کار با یه بیت") + f'<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px;">{features}</div>')
        + section(h2("شاعرها", "دیوان کامل، با معنی و خوانش", "همه‌ی ۴۸ شاعر") + f'<div style="display: flex; justify-content: space-between;">{poets_row}</div>')
        + fal_band
        + section(h2("غزل‌های پرخواننده‌ی حافظ", "", "همه‌ی ۴۹۵ غزل") + f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">{top_rows}</div>')
        + section(h2("بازی با شعر", "همه روی وب هم هست؛ برای امتیاز و رده‌بندی وارد شو", "همه‌ی بازی‌ها")
                  + f'<div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px;">{games_grid}<div style="border-radius: 24px; background: {INK}; color: #FFFFFF; padding: 20px; display: flex; flex-direction: column; gap: 10px; justify-content: center;"><span style="{TITLE} font-size: 24px; line-height: 1.2;">امتیاز، رده‌بندی و بازی با دوست</span><span style="font-size: 13px; color: rgba(255,255,255,0.7);">با اپل یا گوگل وارد شو؛ روی وب و اپ یکیه.</span>{store_btn(False, True)}</div></div>')
        + download
        + section(h2("سؤال‌های رایج") + faq(), "64px 280px 72px")
        + footer())
page("SiteHome.dc.html", "وبسایت: صفحه‌ی اصلی", home, 1440, 4560)

# ======================================================= HOME (phone)
def mbar():
    return (f'<div style="position: absolute; left: 12px; right: 12px; bottom: 14px; z-index: 5; background: #FFFFFF; border-radius: 22px; padding: 10px; display: flex; gap: 8px; '
            f'box-shadow: 0 10px 30px rgba(20,17,43,0.22);">{store_btn(True, True)}<span style="flex-grow: 1; display: flex;">{web_btn("روی وب", True)}</span></div>')
m_features = "".join(f'<a href="#" style="text-decoration: none; color: {fg}; border-radius: 26px; background: {bg}; border: 5px solid #FFFFFF; {SH} padding: 18px; display: flex; flex-direction: column; gap: 6px; min-height: 150px; box-sizing: border-box;">'
                     f'<h3 style="margin: 0; {TITLE} font-weight: 400; font-size: 28px; line-height: 1.1;">{t}</h3><p style="margin: 0; font-size: 13px; line-height: 1.7; opacity: 0.85;">{b}</p>'
                     f'<span style="margin-top: auto; font-size: 13px; font-weight: 800;">{l} ←</span></a>' for t, b, bg, fg, l, _ in FEATURES)
m_poets = "".join(f'<a href="SitePoet.dc.html" style="text-decoration: none; color: {INK}; display: flex; flex-direction: column; align-items: center; gap: 6px; flex: 0 0 78px;">{portrait(n, 74, 4)}'
                  f'<span style="{TITLE} font-size: 17px;">{n}</span></a>' for n in IMG)
m_games = "".join(game_card(k, i, True) for i, k in enumerate(["daily", "jigsaw", "poet", "misra", "mosh"]))
m_top = "".join(f'<a href="SitePoem.dc.html" style="text-decoration: none; color: {INK}; display: flex; align-items: center; gap: 10px; {CARD} border-radius: 18px; padding: 12px 14px;">'
                f'<span style="{TITLE} font-size: 17px; color: {LAPIS}; min-width: 34px; padding-top: 3px;">{fa(n)}</span><span style="{POEM} font-size: 17px; flex-grow: 1;">{m}</span></a>' for n, m in TOP[:5])
def msec(inner, pad="28px 16px"):
    return section(inner, pad)
mhome = (mnav()
         + f'<section style="flex-shrink: 0; padding: 18px 16px 6px; display: flex; flex-direction: column; gap: 14px;">'
           f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 52px; line-height: 1.05;">هر بیت،<br><span style="color: {LAPIS};">یه بازی.</span></h1>'
           f'<p style="margin: 0; font-size: 16px; line-height: 1.9; color: #4A4660;">دیوان شاعرها با معنی و خوانش، فال حافظ، نُه تا بازی با شعر و مشاعره با دوستات.</p>'
           f'<div style="display: flex; gap: 8px;">{store_btn(True, True)}{web_btn("روی وب بازی کن", True)}</div>{soon_chip()}</section>'
         + f'<div style="flex-shrink: 0; position: relative; height: 420px;">{at(118, 10, phone("Calm.dc.html", 0.44, "m1"), 0, 3)}{at(10, 60, phone("GamesE.dc.html", 0.38, "m2", -8))}'
           f'{at(236, 60, phone("FalResult.dc.html", 0.38, "m3", 8))}{at(300, 0, nabat(90), 16, 4)}{at(14, 340, game_icon("jigsaw", 58, 4), -12, 4)}</div>'
         + msec(couplet_card(*COUPLETS[0][:2], "حافظ", "دوشنبه ۱۰ آذر", 23, True), "8px 16px 20px")
         + msec(h2("چهار کار با یه بیت", size=30) + f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">{m_features}</div>')
         + msec(h2("شاعرها", "", "همه", 30) + f'<div style="display: flex; gap: 12px; margin: 0 -16px; padding: 0 16px; overflow: hidden;">{m_poets}</div>')
         + f'<section style="flex-shrink: 0; margin: 8px 16px; border-radius: 30px; background-color: {DEEP}; background-image: radial-gradient(rgba(255,255,255,0.16) 1.2px, transparent 1.2px); background-size: 18px 18px; '
           f'color: #FFFFFF; padding: 24px 20px; display: flex; flex-direction: column; gap: 12px; border: 5px solid #FFFFFF; {SH}">'
           f'<div style="display: flex; justify-content: center;">{box(300, 170, at(80, 6, ghazal_book(120, 150, LAPIS), -6, 2), at(190, 30, nabat(110), 16, 3), sparkle(40, 30, AMBER, 20))}</div>'
           f'<h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 40px;">فال حافظ بگیر</h2><p style="margin: 0; font-size: 15px; line-height: 1.8; color: rgba(255,255,255,0.85);">نیت کن، نگه دار، غزلت باز می‌شه.</p>'
           f'{cta_btn("نیت کن و فال بگیر", "SiteFalM.dc.html", AMBER, INK)}</section>'
         + msec(h2("غزل‌های پرخواننده", "", "همه", 30) + f'<div style="display: flex; flex-direction: column; gap: 8px;">{m_top}</div>')
         + msec(h2("بازی با شعر", "", "همه", 30) + f'<div style="display: flex; flex-direction: column; gap: 8px;">{m_games}</div>')
         + msec(h2("سؤال‌های رایج", size=30) + faq(FAQ[:4], True))
         + footer(True) + '<div style="flex-shrink: 0; height: 84px; background: #14112B;"></div>' + mbar())
page("SiteHomeM.dc.html", "وبسایت: صفحه‌ی اصلی، گوشی", mhome, 390, 4060)

# ======================================================= POET (desktop): /hafez
book_card = (f'<div style="{CARD} padding: 24px; display: flex; gap: 26px; align-items: center;">'
             f'<span style="width: 150px; flex-shrink: 0; display: flex;">{book_svg(LAPIS, MAGENTA, "spb")}</span>'
             f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 10px;"><span style="font-size: 13px; font-weight: 700; color: {GREY};">کتابِ حافظ</span>'
             f'<h3 style="margin: 0; {TITLE} font-weight: 400; font-size: 40px;">دیوان حافظ</h3><span style="font-size: 15px; color: #4A4660;">۴۹۵ غزل، ۴۲ رباعی، ۴۲ قطعه، مثنوی‌ها و قصیده‌ها</span>'
             f'<div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 6px;">'
             + "".join(f'<a href="#" style="text-decoration: none; color: {INK}; background: #FBF8F1; border-radius: 12px; padding: 10px 12px; box-shadow: inset -6px 0 0 {c}; display: flex; flex-direction: column;">'
                       f'<span style="font-weight: 800; font-size: 15px;">{n}</span><span style="font-size: 12px; color: {GREY};">{k}</span></a>'
                       for n, k, c in [("غزلیات", "۴۹۵ غزل", LAPIS), ("رباعیات", "۴۲ رباعی", MAGENTA), ("قطعات", "۴۲ قطعه", AMBER), ("مثنویات", "۲ مثنوی", GREEN), ("قصاید", "۵ قصیده", FIRE)])
             + "</div></div></div>")
poet_hero = (f'<section style="flex-shrink: 0; margin: 18px 120px 0; border-radius: 36px; background: {LAPIS}; color: #FFFFFF; border: 6px solid #FFFFFF; box-shadow: 0 8px 26px rgba(20,17,43,0.18); '
             f'padding: 40px 48px; display: flex; align-items: center; gap: 40px; position: relative;">'
             f'{portrait("حافظ", 220, 8)}<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 12px;">'
             f'<span style="align-self: flex-start; background: {AMBER}; color: {INK}; border-radius: 999px; padding: 3px 14px; font-weight: 800; font-size: 14px; transform: rotate(-3deg);">شاعرِ غزل</span>'
             f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 84px; line-height: 1;">حافظ</h1><span style="font-size: 16px; color: #D6D8FF;">حافظ شیرازی · شیراز · ۷۲۶ تا ۷۹۲ قمری</span>'
             f'<p style="margin: 0; font-size: 17px; line-height: 1.95; max-width: 720px;">شمس‌الدین محمد حافظ شیرازی، غزل‌سرای بزرگ زبان فارسی. غزل‌هاش پر از عشق، رندی و امیده و هنوز هم خونه به خونه ازش فال می‌گیرن.</p>'
             f'<div style="display: flex; gap: 10px; margin-top: 6px;">{web_btn("فال حافظ بگیر", True, AMBER, INK, "SiteFal.dc.html")}{web_btn("بازی با بیت‌های حافظ", True, "#FFFFFF", LAPIS)}</div></div></section>')
poet_rows = "".join(f'<a href="SitePoem.dc.html" style="text-decoration: none; color: {INK}; display: grid; grid-template-columns: 70px 1fr 140px 110px; align-items: center; gap: 16px; '
                    f'padding: 14px 20px; border-bottom: 1px solid #EEEBF2;"><span style="{TITLE} font-size: 20px; color: {LAPIS}; padding-top: 4px;">غزل {fa(n)}</span>'
                    f'<span style="{POEM} font-size: 21px;">{m}</span><span style="font-size: 13px; color: {GREY};">معنی بیت به بیت</span>'
                    f'<span style="font-size: 13px; color: {GREY}; display: flex; align-items: center; gap: 6px;">{sv(I["mic"], 16, GREY, 2)} خوانش</span></a>' for n, m in TOP)
others = "".join(f'<a href="#" style="text-decoration: none; color: {INK}; display: flex; flex-direction: column; align-items: center; gap: 8px;">{portrait(n, 96)}<span style="{TITLE} font-size: 20px;">{n}</span></a>'
                 for n in list(IMG)[1:7])
about_poet = (f'<article style="{CARD} padding: 32px 40px; display: flex; flex-direction: column; gap: 14px; font-size: 17px; line-height: 2; color: #2A2640;">'
              f'<h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 34px; color: {INK};">درباره‌ی حافظ</h2>'
              f'<p style="margin: 0;">از زندگی حافظ چیز زیادی نمی‌دونیم: توی شیراز به دنیا اومد، قرآن رو از بر بود و برای همین «حافظ» صداش کردن، و بیشتر عمرش رو همون‌جا گذروند. دیوانش رو بعد از مرگش جمع کردن.</p>'
              f'<h3 style="margin: 0; font-size: 20px; color: {INK};">چرا هنوز حافظ می‌خونیم؟</h3>'
              f'<p style="margin: 0;">غزل حافظ چندلایه‌ست؛ هر کس از ظن خودش توش چیزی پیدا می‌کنه. برای همینه که فال حافظ رسم شب یلدا و نوروز شده.</p>'
              f'<span style="font-size: 13px; color: {GREY};">زندگی‌نامه‌ی کامل از گنجور ←</span></article>')
poet = (nav("شاعرها") + crumbs("یه بیت", "شاعرها", "حافظ") + poet_hero
        + section(h2("کتاب‌های حافظ") + book_card)
        + section(h2("غزل‌های پرخواننده‌ی حافظ", "به ترتیب خوانده‌شدن توی یه بیت", "همه‌ی ۴۹۵ غزل") + f'<div style="{CARD} padding: 6px 8px; display: flex; flex-direction: column;">{poet_rows}</div>', "16px 120px 40px")
        + section(f'<div style="display: grid; grid-template-columns: 1.4fr 1fr; gap: 24px;">{about_poet}'
                  f'<div style="border-radius: 30px; background: {AMBER}; border: 6px solid #FFFFFF; {SH} padding: 28px; display: flex; flex-direction: column; gap: 12px; position: relative; overflow: hidden;">'
                  f'<span style="display: flex; gap: 10px;">{game_icon("misra", 64, 4)}{game_icon("poet", 64, 4)}</span><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 36px;">بازی با بیت‌های حافظ</h2>'
                  f'<p style="margin: 0; font-size: 16px; line-height: 1.9; color: #4A4660;">۱۰ بیت از حافظ: مصراع دوم رو پیدا کن. یه دقیقه طول می‌کشه.</p>'
                  f'<div style="margin-top: auto; display: flex; gap: 10px;">{web_btn("روی وب بازی کن", True)}{store_btn(True, True)}</div></div></div>', "16px 120px 40px")
        + section(h2("شاعرهای دیگه", "", "همه‌ی ۴۸ شاعر") + f'<div style="display: flex; justify-content: space-between;">{others}</div>', "16px 120px 64px")
        + footer())
page("SitePoet.dc.html", "وبسایت: صفحه‌ی شاعر", poet, 1440, 3030)

# ======================================================= POEM (desktop): /hafez/ghazal/sh3
def couplet_row(i, m1, m2, mean, open_, mobile=False):
    num = f'<span style="{TITLE} font-size: 15px; color: {GREY}; min-width: 26px; padding-top: 3px;">{fa(i)}</span>'
    if mobile:
        text = f'<p style="margin: 0; {POEM} font-size: 18px; line-height: 1.9; text-align: center;">{m1}<br>{m2}</p>'
        btn = (f'<span style="align-self: center; font-size: 12px; font-weight: 800; color: {LAPIS if not open_ else "#FFFFFF"}; background: {"#EEF0FF" if not open_ else LAPIS}; '
               f'border-radius: 999px; padding: 3px 12px;">{fa(i)} · معنی</span>')
        mean_html = (f'<p style="margin: 0; background: #FFF6DC; border-radius: 14px; padding: 10px 12px; font-size: 14px; line-height: 1.9; color: #3A3550;">{mean}</p>' if open_ else "")
        return f'<div style="display: flex; flex-direction: column; gap: 8px; padding: 14px 0; border-bottom: 1px solid #EEEBF2;">{text}{btn}{mean_html}</div>'
    else:
        text = (f'<p style="margin: 0; {POEM} font-size: 21px; line-height: 1.8; display: grid; grid-template-columns: 1fr 1fr; gap: 28px; flex-grow: 1; white-space: nowrap;">'
                f'<span>{m1}</span><span style="text-align: left;">{m2}</span></p>')
    btn = (f'<span style="flex-shrink: 0; font-size: 12px; font-weight: 800; color: {LAPIS if not open_ else "#FFFFFF"}; background: {"#EEF0FF" if not open_ else LAPIS}; '
           f'border-radius: 999px; padding: 4px 12px;">معنی</span>')
    mean_html = (f'<p style="margin: 0 {0 if mobile else 40}px 0 0; background: #FFF6DC; border-radius: 16px; padding: 12px 16px; font-size: {14 if mobile else 16}px; line-height: 1.9; color: #3A3550;">{mean}</p>'
                 if open_ else "")
    return (f'<div style="display: flex; flex-direction: column; gap: 10px; padding: {14 if mobile else 18}px 0; border-bottom: 1px solid #EEEBF2;">'
            f'<div style="display: flex; align-items: {"flex-start" if mobile else "center"}; gap: 14px;">{num}{text}{btn}</div>{mean_html}</div>')
player = (f'<div style="display: flex; align-items: center; gap: 14px; background: #14112B; color: #FFFFFF; border-radius: 20px; padding: 12px 16px;">'
          f'<span style="width: 44px; height: 44px; border-radius: 50%; background: {AMBER}; color: {INK}; display: flex; align-items: center; justify-content: center;">{PLAY}</span>'
          f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 6px;"><span style="font-size: 14px; font-weight: 700;">خوانش این غزل</span>'
          f'<span style="height: 4px; border-radius: 2px; background: rgba(255,255,255,0.2);"><span style="display: block; width: 18%; height: 4px; border-radius: 2px; background: {AMBER};"></span></span></div>'
          f'<span style="font-size: 12px; color: rgba(255,255,255,0.6);">۰:۴۲ / ۳:۵۰ · از گنجور</span></div>')
chips = "".join(f'<span style="background: #FFFFFF; border-radius: 999px; padding: 5px 14px; font-size: 13px; color: #4A4660; box-shadow: 0 1px 4px rgba(20,17,43,0.06);">{c}</span>'
                for c in [f"{fa(len(COUPLETS))} بیت", "وزن: مفاعیلن مفاعیلن مفاعیلن مفاعیلن", "خوانش دارد", "معنی بیت به بیت"])
side = (f'<aside style="width: 360px; flex-shrink: 0; display: flex; flex-direction: column; gap: 18px;">'
        f'<div style="{CARD} padding: 22px; display: flex; flex-direction: column; gap: 14px; align-items: center; text-align: center; position: relative; overflow: hidden;">'
        f'<span style="{TITLE} font-size: 26px;">این غزل، توی یه بیت</span><span style="font-size: 14px; color: #4A4660; line-height: 1.8;">بیتش رو نگه دار، با دوستت بفرست، یا باهاش بازی کن.</span>'
        f'{phone("PoemText.dc.html", 0.42, "ps")}'
        f'<div style="display: flex; flex-direction: column; gap: 8px; align-self: stretch;">{store_btn()}{web_btn("روی وب بخون", True)}</div></div>'
        f'<a href="#" style="text-decoration: none; color: #FFFFFF; border-radius: 26px; background: {FIRE}; border: 5px solid #FFFFFF; {SH} padding: 20px; display: flex; align-items: center; gap: 14px;">'
        f'{game_icon("jigsaw", 60, 4)}<span style="display: flex; flex-direction: column;"><span style="{TITLE} font-size: 24px;">بازی با این غزل</span><span style="font-size: 13px; opacity: 0.85;">جورچین بیت، روی وب</span></span></a>'
        f'<a href="SiteFal.dc.html" style="text-decoration: none; color: {INK}; border-radius: 26px; background: {AMBER}; border: 5px solid #FFFFFF; {SH} padding: 20px; display: flex; align-items: center; gap: 14px;">'
        f'<span style="display: flex; width: 60px; justify-content: center;">{nabat(64)}</span><span style="display: flex; flex-direction: column;"><span style="{TITLE} font-size: 24px;">فال حافظ بگیر</span><span style="font-size: 13px; color: #4A4660;">نیت کن، نگه دار</span></span></a></aside>')
rows = "".join(couplet_row(i + 1, m1, m2, mean, i < 2) for i, (m1, m2, mean) in enumerate(COUPLETS))
summary = clean(G3.get("summary", ""))
pager = (f'<div style="display: flex; gap: 12px;">'
         + "".join(f'<a href="SitePoem.dc.html" style="text-decoration: none; color: {INK}; flex: 1; {CARD} padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; text-align: {al};">'
                   f'<span style="font-size: 13px; color: {GREY};">{lab}</span><span style="{POEM} font-size: 20px;">{m}</span></a>'
                   for lab, m, al in [("→ غزل ۲", TOP[5][1], "right"), ("غزل ۴ ←", TOP[4][1], "left")]) + "</div>")
main = (f'<article style="flex-grow: 1; display: flex; flex-direction: column; gap: 18px; min-width: 0;">'
        f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 54px; line-height: 1.15;">غزل ۳ حافظ<span style="display: block; {POEM} font-size: 30px; color: {LAPIS}; margin-top: 6px;">{COUPLETS[0][0]}</span></h1>'
        f'<div style="display: flex; gap: 8px; flex-wrap: wrap;">{chips}</div>{player}'
        f'<div style="{CARD} padding: 8px 30px;">{rows}</div>'
        f'<section style="{CARD} padding: 26px 30px; display: flex; flex-direction: column; gap: 10px;"><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 30px;">درباره‌ی این غزل</h2>'
        f'<p style="margin: 0; font-size: 16px; line-height: 2; color: #2A2640;">{summary}</p><span style="font-size: 12px; color: {GREY};">خلاصه از گنجور · نوشته‌شده با کمک هوش مصنوعی</span></section>'
        f'{pager}</article>')
poem = (nav("شاعرها") + crumbs("یه بیت", "حافظ", "غزلیات", "غزل ۳")
        + f'<div style="flex-shrink: 0; padding: 22px 120px 56px; display: flex; gap: 32px; align-items: flex-start;">{main}{side}</div>'
        + section(h2("غزل‌های دیگه‌ی حافظ", "", "همه‌ی ۴۹۵ غزل") + f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">{top_rows}</div>', "0 120px 64px")
        + footer())
page("SitePoem.dc.html", "وبسایت: صفحه‌ی یه شعر", poem, 1440, 3000)

# ======================================================= POEM (phone)
mrows = "".join(couplet_row(i + 1, m1, m2, mean, i == 0, True) for i, (m1, m2, mean) in enumerate(COUPLETS[:6]))
mpoem = (mnav() + crumbs("حافظ", "غزلیات", "غزل ۳", pad="4px 16px")
         + f'<section style="flex-shrink: 0; padding: 14px 16px; display: flex; flex-direction: column; gap: 14px;">'
           f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 36px; line-height: 1.15;">غزل ۳ حافظ<span style="display: block; {POEM} font-size: 21px; color: {LAPIS}; margin-top: 4px;">{COUPLETS[0][0]}</span></h1>'
           f'<div style="display: flex; gap: 6px; flex-wrap: wrap;">{chips}</div>{player}'
           f'<div style="{CARD} padding: 4px 16px;">{mrows}<div style="padding: 14px 0; text-align: center; color: {LAPIS}; font-weight: 800; font-size: 14px;">۳ بیت دیگه ↓</div></div>'
           f'<a href="#" style="text-decoration: none; color: #FFFFFF; border-radius: 24px; background: {FIRE}; border: 5px solid #FFFFFF; {SH} padding: 16px; display: flex; align-items: center; gap: 12px;">'
           f'{game_icon("jigsaw", 52, 4)}<span style="display: flex; flex-direction: column;"><span style="{TITLE} font-size: 22px;">بازی با این غزل</span><span style="font-size: 13px; opacity: 0.85;">جورچین بیت، همین‌جا روی وب</span></span></a>'
           f'<section style="{CARD} padding: 18px; display: flex; flex-direction: column; gap: 8px;"><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 24px;">درباره‌ی این غزل</h2>'
           f'<p style="margin: 0; font-size: 14px; line-height: 1.9; color: #2A2640;">{summary}</p></section></section>'
         + footer(True) + '<div style="flex-shrink: 0; height: 84px; background: #14112B;"></div>'
         + f'<div style="position: absolute; left: 12px; right: 12px; bottom: 14px; z-index: 5; background: #FFFFFF; border-radius: 22px; padding: 10px 12px; display: flex; align-items: center; gap: 10px; box-shadow: 0 10px 30px rgba(20,17,43,0.22);">'
           f'<span style="display: flex; flex-direction: column; flex-grow: 1;"><span style="font-weight: 800; font-size: 14px;">توی اپ نگهش دار</span><span style="font-size: 12px; color: {GREY};">بیت‌هات توی دیوانت می‌مونه</span></span>{store_btn(True, True)}</div>')
page("SitePoemM.dc.html", "وبسایت: صفحه‌ی یه شعر، گوشی", mpoem, 390, 2600)

# ======================================================= FAL (desktop): /fal
def ring_big(pct=0.0, label="نگه دار"):
    r, c = 74, 2 * 3.14159 * 74
    arc = f'<circle cx="84" cy="84" r="{r}" fill="none" stroke="{AMBER}" stroke-width="10" stroke-linecap="round" stroke-dasharray="{c * pct:.1f} {c:.1f}" transform="rotate(-90 84 84)"></circle>' if pct else ""
    return (f'<a href="SiteFalM.dc.html" style="text-decoration: none; position: relative; width: 168px; height: 168px; display: flex; align-items: center; justify-content: center;">'
            f'<svg aria-hidden="true" width="168" height="168" viewBox="0 0 168 168" style="position: absolute; inset: 0;"><circle cx="84" cy="84" r="{r}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="10"></circle>{arc}</svg>'
            f'<span style="width: 124px; height: 124px; box-sizing: border-box; border-radius: 50%; background: #FFFFFF; color: {DEEP}; border: 6px solid #FFFFFF; box-shadow: 0 10px 26px rgba(0,0,0,0.3); '
            f'display: flex; flex-direction: column; align-items: center; justify-content: center;"><span style="{TITLE} font-size: 28px; padding-top: 6px; line-height: 1;">{label}</span>'
            f'<span style="font-size: 12px; color: #4A4660;">۲ ثانیه</span></span></a>')
NIGHT_BG = (f"background-color: {DEEP}; background-image: radial-gradient(rgba(255,255,255,0.16) 1.2px, transparent 1.2px); background-size: 18px 18px; color: #FFFFFF;")
fal_hero = (f'<section style="flex-shrink: 0; margin: 10px 120px 0; border-radius: 44px; {NIGHT_BG} border: 6px solid #FFFFFF; box-shadow: 0 10px 30px rgba(20,17,43,0.22); '
            f'padding: 52px 64px 56px; display: flex; flex-direction: column; align-items: center; gap: 18px; text-align: center;">'
            f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 80px; line-height: 1;">فال حافظ</h1>'
            f'<p style="margin: 0; font-size: 19px; line-height: 1.9; color: rgba(255,255,255,0.85);">چشم‌هات رو ببند، نیت کن و دیوان رو نگه دار تا غزلت باز شه.</p>'
            f'{box(600, 330, at(170, 20, ghazal_book(220, 270, LAPIS), -6, 2), at(370, 70, nabat(190), 16, 3), sparkle(110, 60, AMBER, 30), sparkle(490, 250, "#FFFFFF", 22), sparkle(130, 270, MAGENTA, 18))}'
            f'<p style="margin: 0; {POEM} font-size: 24px; line-height: 1.9; color: rgba(255,255,255,0.92);">ای حافظ شیرازی، تو محرم هر رازی.<br>به شاخ نباتت قسم، هر چی صلاحه برام آشکار کن.</p>'
            f'{ring_big()}<span style="font-size: 13px; color: rgba(255,255,255,0.65);">نیتت جایی نوشته نمی‌شه.</span></section>')
STEPS = [("۱", "نیت کن", "یه آرزو یا یه سؤال، توی دلت. لازم نیست جایی بنویسیش.", LAPIS),
         ("۲", "نگه دار", "دیوان رو دو ثانیه نگه دار تا باز شه؛ مثل ورق زدن دیوان، دستی.", FIRE),
         ("۳", "بخون", "غزلت میاد با «حافظ چی می‌گه؟»: معنی ساده‌ی بیت اول، و کل غزل با خوانشش.", GREEN)]
def num_disc(n, c):
    return disc(64, c, f'<span style="{TITLE} font-size: 34px; color: #FFFFFF; padding-top: 6px;">{n}</span>', 5)
steps = "".join(f'<div style="{CARD} padding: 26px; display: flex; flex-direction: column; gap: 10px;">{num_disc(n, c)}'
                f'<h3 style="margin: 0; {TITLE} font-weight: 400; font-size: 30px;">{t}</h3><p style="margin: 0; font-size: 16px; line-height: 1.9; color: #4A4660;">{b}</p></div>' for n, t, b, c in STEPS)
FAL_FAQ = [("فال حافظ چیه؟", "یه رسم قدیمی ایرانی: دیوان حافظ رو با نیت باز می‌کنن و غزلی که میاد رو جواب حافظ می‌دونن. بیشتر برای همراهی با شعره تا پیشگویی."),
           ("هر بار یه غزل دیگه میاد؟", "آره. هر بار نگه داری، یکی از ۴۹۵ غزل حافظ باز می‌شه."),
           ("فال‌هام کجا می‌مونه؟", "توی اپ، فال‌هات روی گوشیت می‌مونه؛ فقط غزل و روزش، هیچ‌وقت نیتت."),
           ("می‌شه با یه دوست فال گرفت؟", "توی اپ آره: دوتایی با هم نگه می‌دارید و یه غزل برای هر دوتون باز می‌شه.")]
pair = (f'<div style="border-radius: 32px; background: {MAGENTA}; color: #FFFFFF; border: 6px solid #FFFFFF; {SH} padding: 32px 40px; display: flex; align-items: center; gap: 36px;">'
        f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 10px;"><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 44px;">فال دونفره، توی اپ</h2>'
        f'<p style="margin: 0; font-size: 17px; line-height: 1.9; opacity: 0.9;">با یه دوست با هم نگه دارید؛ یه غزل برای هر دوتون. فال‌هات هم روی گوشیت می‌مونه.</p>'
        f'<div style="display: flex; gap: 10px;">{store_btn()}</div></div>{phone("FalPair.dc.html", 0.42, "fp", 6)}</div>')
fal = (nav("فال حافظ") + crumbs("یه بیت", "فال حافظ") + fal_hero
       + section(h2("فال حافظ چطوری گرفته می‌شه؟") + f'<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px;">{steps}</div>')
       + section(pair, "0 120px 40px")
       + section(h2("غزل‌های معروف حافظ", "", "همه‌ی ۴۹۵ غزل") + f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">{top_rows}</div>', "16px 120px 40px")
       + section(h2("درباره‌ی فال حافظ") + faq(FAL_FAQ), "16px 280px 72px")
       + footer())
page("SiteFal.dc.html", "وبسایت: فال حافظ", fal, 1440, 3180)

# ======================================================= FAL (phone): the result, on the same page
g255 = HAFEZ_BOOK["/hafez/ghazal/sh255"]["couplets"][0]
TABIR = "هر چی از دستت رفته، برمی‌گرده. این روزای سخت موندگار نیست؛ صبر کن و امیدت رو نگه دار. کاری که دیر یا زود درست می‌شه، با غصه زودتر درست نمی‌شه."
mfal = (mnav() + crumbs("یه بیت", "فال حافظ", pad="4px 16px")
        + f'<section style="flex-shrink: 0; margin: 10px 12px 0; border-radius: 30px; {NIGHT_BG} border: 5px solid #FFFFFF; {SH} padding: 20px 16px 22px; display: flex; flex-direction: column; gap: 14px; align-items: stretch;">'
          f'<div style="display: flex; align-items: center; justify-content: space-between;"><span style="{TITLE} font-size: 28px;">فال تو</span><span style="font-size: 13px; color: rgba(255,255,255,0.7);">امروز · غزل ۲۵۵</span></div>'
          f'<div style="background: #FFFFFF; color: {INK}; border-radius: 22px; padding: 22px 16px 18px; text-align: center; position: relative;">'
          f'<span style="position: absolute; top: -22px; left: 18px;">{nabat(56)}</span>'
          f'<p style="margin: 0; {POEM} font-size: 18px; line-height: 1.9; white-space: nowrap;">{clean(g255["m1"])}<br>{clean(g255["m2"])}</p></div>'
          f'<div style="background: #FFF6DC; color: {INK}; border-radius: 22px; padding: 16px; display: flex; flex-direction: column; gap: 6px;">'
          f'<h2 style="margin: 0; font-size: 15px; font-weight: 800; font-family: \'Vazirmatn\', sans-serif; color: {FIRE};">حافظ چی می‌گه؟</h2><p style="margin: 0; font-size: 15px; line-height: 1.9;">{TABIR}</p></div>'
          f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">'
          f'<a href="SitePoem.dc.html" style="text-decoration: none; background: #FFFFFF; color: {LAPIS}; border-radius: 16px; padding: 12px; text-align: center; font-weight: 800; font-size: 14px;">کل غزل و خوانش</a>'
          f'<a href="#" style="text-decoration: none; background: rgba(255,255,255,0.14); color: #FFFFFF; border-radius: 16px; padding: 12px; text-align: center; font-weight: 800; font-size: 14px;">کارتش رو بفرست</a></div>'
          f'<a href="SiteFal.dc.html" style="text-decoration: none; color: {AMBER}; text-align: center; font-weight: 800; font-size: 14px;">یه نیت دیگه</a></section>'
        + section(f'<div style="{CARD} padding: 18px; display: flex; gap: 14px; align-items: center;">{phone("FalHistory.dc.html", 0.26, "mh", -4)}'
                  f'<div style="display: flex; flex-direction: column; gap: 8px;"><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 24px; line-height: 1.2;">فال‌هات رو نگه دار</h2>'
                  f'<p style="margin: 0; font-size: 13px; line-height: 1.8; color: #4A4660;">توی اپ فال‌هات می‌مونه و با یه دوست هم فال می‌گیری.</p>{store_btn(True, True)}</div></div>', "18px 12px 8px")
        + section(h2("درباره‌ی فال حافظ", size=28) + faq(FAL_FAQ[:3], True), "20px 16px 28px")
        + footer(True))
page("SiteFalM.dc.html", "وبسایت: فال حافظ، جواب روی گوشی", mfal, 390, 2120)

# ======================================================= GAMES (desktop): /games
slots = "".join(f'<span style="width: 58px; height: 58px; border-radius: 14px; background: #FFFFFF; {SH}"></span>' for _ in range(3))
daily = (f'<div style="border-radius: 36px; background: {LAPIS}; color: #FFFFFF; border: 6px solid #FFFFFF; box-shadow: 0 8px 26px rgba(20,17,43,0.18); padding: 36px 44px; display: flex; align-items: center; gap: 40px; position: relative;">'
         f'{at(-20, -26, game_icon("daily", 92, 6), -10, 3)}'
         f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 14px;"><span style="align-self: flex-start; background: rgba(255,255,255,0.16); border-radius: 999px; padding: 4px 14px; font-size: 14px; font-weight: 700;">معمای امروز · ۱۰ آذر · ۶ فرصت</span>'
         f'<h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 58px; line-height: 1.05;">کلمه‌ی گمشده</h2>'
         f'<p style="margin: 0; {POEM} font-size: 28px; line-height: 1.9; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">عشق پیدا شد و {slots} به همه عالم زد</p>'
         f'<div style="display: flex; gap: 12px;">{web_btn("همین‌جا حلش کن", False, "#FFFFFF", LAPIS)}</div></div>'
         f'<div style="flex-shrink: 0;">{phone("PlayDaily.dc.html", 0.46, "gd", 6)}</div></div>')
games = (nav("بازی‌ها") + crumbs("یه بیت", "بازی‌ها")
         + section(f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 72px; line-height: 1.05;">بازی با شعر</h1>'
                   f'<p style="margin: -12px 0 0; font-size: 19px; color: #4A4660; line-height: 1.9; max-width: 700px;">نُه تا بازی با بیت‌های حافظ، سعدی، مولانا و بقیه. همه روی وب هم هست؛ برای امتیاز و رده‌بندی با اپل یا گوگل وارد شو.</p>' + daily, "24px 120px 40px")
         + section(h2("همه‌ی بازی‌ها") + f'<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;">'
                   + "".join(f'<a href="#" style="text-decoration: none; color: {INK}; {CARD} padding: 22px; display: flex; align-items: center; gap: 18px;">{game_icon(k, 88, 5)}'
                             f'<span style="display: flex; flex-direction: column; gap: 4px; flex-grow: 1;"><h3 style="margin: 0; {TITLE} font-weight: 400; font-size: 28px;">{GAME[k][0]}</h3>'
                             f'<span style="font-size: 14px; color: #4A4660;">{GAME_LINE[k]}</span>'
                             f'<span style="margin-top: 6px; font-size: 13px; font-weight: 800; color: {LAPIS}; display: flex; align-items: center; gap: 6px;">{GLOBE}'
                             f'{"روی وب، با حساب" if GAME[k][4] == "با دوست" else "روی وب بازی کن"}</span></span></a>' for k in GAME) + "</div>", "16px 120px 40px")
         + section(f'<div style="{CARD} border-radius: 36px; padding: 36px 44px; display: flex; align-items: center; gap: 40px;">'
                   f'<div style="flex-grow: 1; display: flex; flex-direction: column; gap: 12px;"><h2 style="margin: 0; {TITLE} font-weight: 400; font-size: 46px;">مشاعره با دوستات</h2>'
                   f'<p style="margin: 0; font-size: 17px; line-height: 1.9; color: #4A4660;">نوبتی بیت بگو، با حرف آخر بیت دوستت. توی پیام‌ها چالش بفرست و ببین کی بیشتر بلده.</p>'
                   f'<div style="display: flex; gap: 10px;">{store_btn()}{web_btn("روی وب", True)}</div></div>{phone("PlayMosh.dc.html", 0.44, "gm", -5)}</div>', "16px 120px 40px")
         + section(h2("سؤال‌های رایج") + faq([FAQ[0], ("امتیازها کجا ثبت می‌شه؟", "وقتی با اپل یا گوگل وارد شی، امتیازت هم روی وب هم توی اپ یکیه و توی رده‌بندی هفتگی می‌ری."), FAQ[2]]), "16px 280px 72px")
         + footer())
page("SiteGames.dc.html", "وبسایت: بازی‌ها", games, 1440, 2780)

# ======================================================= SEO rules
def rule_card(title, color, lines, span=1):
    li = "".join(f'<li style="margin: 0 0 6px;">{l}</li>' for l in lines)
    return (f'<div style="grid-column: span {span}; {CARD} padding: 20px 22px; display: flex; flex-direction: column; gap: 10px; border-top: 8px solid {color};">'
            f'<span style="{TITLE} font-size: 24px;">{title}</span><ul style="margin: 0; padding: 0 18px 0 0; font-size: 13.5px; line-height: 1.8; color: #2A2640;">{li}</ul></div>')
CODE = "font-family: ui-monospace, Menlo, monospace; font-size: 12px; direction: ltr; unicode-bidi: embed; background: #F3F1F6; border-radius: 6px; padding: 1px 6px;"
def c(t):
    return f'<span style="{CODE}">{t}</span>'
URLS = [("/", "صفحه‌ی اصلی", "یه بیت · فال حافظ، شعر فارسی و بازی با شعر"),
        ("/fal", "فال حافظ", "فال حافظ آنلاین با معنی و خوانش · یه بیت"),
        ("/games", "بازی‌ها", "بازی با شعر: جورچین بیت، مشاعره و … · یه بیت"),
        ("/poets", "همه‌ی شاعرها", "شاعرهای فارسی: دیوان کامل با معنی · یه بیت"),
        ("/hafez", "یه شاعر", "دیوان حافظ: غزلیات با معنی و خوانش · یه بیت"),
        ("/hafez/ghazal", "یه بخش", "غزلیات حافظ: همه‌ی ۴۹۵ غزل · یه بیت"),
        ("/hafez/ghazal/sh3", "یه شعر", "غزل ۳ حافظ: اگر آن ترک شیرازی… با معنی"),
        ("/c/ · /i/ · /g/", "لینک‌های دعوت", "noindex؛ فقط برای کسی که لینک رو گرفته")]
url_rows = "".join(f'<div style="display: grid; grid-template-columns: 190px 110px 1fr; gap: 10px; padding: 7px 0; border-bottom: 1px solid #EEEBF2; font-size: 13px; align-items: center;">'
                   f'<span>{c(u)}</span><span style="font-weight: 700;">{n}</span><span style="color: #4A4660;">{t}</span></div>' for u, n, t in URLS)
seo = (f'<section style="flex-shrink: 0; padding: 48px 56px 0; display: flex; flex-direction: column; gap: 6px;">'
       f'<h1 style="margin: 0; {TITLE} font-weight: 400; font-size: 52px;">وبسایت: قاعده‌های سئو</h1>'
       f'<p style="margin: 0; font-size: 16px; color: #4A4660;">yebeyt.com صفحه‌ی عمومی و قابل جست‌وجوئه؛ app.yebeyt.com خود اپه روی وب. هر صفحه‌ی عمومی یه راه به نصب اپ و یه راه به بازی روی وب داره.</p></section>'
       f'<div style="flex-shrink: 0; padding: 24px 56px 48px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;">'
       + f'<div style="grid-column: span 2; {CARD} padding: 20px 22px; display: flex; flex-direction: column; gap: 8px; border-top: 8px solid {LAPIS};"><span style="{TITLE} font-size: 24px;">نشونی‌ها و عنوان‌ها</span>{url_rows}'
         f'<span style="font-size: 12px; color: {GREY};">مسیر شعرها همون مسیر گنجوره (لاتین، کوتاه، ثابت). عنوان زیر ۶۰ نویسه، توضیح ۱۲۰ تا ۱۵۵ نویسه، هر کدوم یکتا.</span></div>'
       + rule_card("کجا چی هست", FIRE, [f"{c('yebeyt.com')}: {c('apps/web')}، رندر روی سرور (RSC)، کل متن توی HTML", f"{c('app.yebeyt.com')}: خواننده و کتابخونه‌اش {c('canonical')} به همتای yebeyt.com", "صفحه‌های شخصی اپ (من، پیام‌ها، بازی با دوست): noindex", "یه H1 در هر صفحه؛ بخش‌ها H2"])
       + rule_card("داده‌ی ساخت‌یافته (JSON-LD)", GREEN, [f"همه‌جا: {c('WebSite')} با {c('SearchAction')}، {c('Organization')}", f"اصلی و دانلود: {c('MobileApplication')}", f"شاعر: {c('Person')} + {c('BreadcrumbList')}", f"شعر: {c('CreativeWork')} (genre: غزل، author، isPartOf) + {c('AudioObject')} برای خوانش", f"فال و سؤال‌ها: {c('FAQPage')}"])
       + rule_card("فنی", MAGENTA, [f"{c('lang=fa dir=rtl')}، {c('canonical')} روی همه، {c('hreflang')} فقط جایی که انگلیسی هست", f"{c('sitemap.xml')} شکسته به شاعرها و شعرها (هر فایل حداکثر ۵۰ هزار نشونی)", "۴۰۴ واقعی برای شعر نبود؛ ریدایرکت ۳۰۱ برای نشونی‌های قدیمی", "صفحه‌ی اصلی هر روز تازه (بیت امروز) با ISR"])
       + rule_card("سرعت", AMBER, ["LCP زیر ۲٫۵ ثانیه روی گوشی، CLS زیر ۰٫۱", "فونت‌ها woff2 با زیرمجموعه‌ی فارسی، preload فقط Lalezar و Vazirmatn، font-display: swap", "عکس شاعرها AVIF/WebP با اندازه‌ی ثابت", "گوشی‌های توی تصویرها عکس‌ان، نه HTML"])
       + rule_card("اشتراک‌گذاری", DEEP, ["تصویر OG برای هر شعر و هر فال: کارت ۱۲۰۰×۶۳۰ با بیت، به سبک کارت فال", f"{c('apple-itunes-app')} با app-argument به همون شعر (بنر اپ‌استور توی سافاری)", "لینک یونیورسال: همون نشونی توی اپ باز می‌شه"])
       + rule_card("محتوا", INK, ["چیزی که گنجور نداره: معرفی خودمون از شاعر، «حافظ چی می‌گه؟»، بازی با همون شعر، شعرهای مرتبط", "منبع رو بنویس: «متن و خوانش از گنجور» با لینک", "معنی و خلاصه‌ای که گنجور «هوش مصنوعی» نوشته، همین برچسب رو اینجا هم داره", "فارسی روزمره، بدون کلیدواژه‌چینی؛ اعداد متن فارسی، نشونی‌ها لاتین"], 2)
       + rule_card("دکمه‌های نصب", FIRE, ["اپ‌استور فقط وقتی نسخه‌ی ۲ توی استور هست (APP_STORE_ID)", "اندروید: «به‌زودی» و به جاش «روی وب بازی کن»", "روی کامپیوتر: QR برای نصب روی گوشی"])
       + "</div>")
page("SiteSEO.dc.html", "وبسایت: قاعده‌های سئو", seo, 1280, 1460)
print("site boards written")
