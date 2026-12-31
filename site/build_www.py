#!/usr/bin/env python3
"""Builds the public Citea Motors site (site/www) from one shared header, footer and head.
Run: python3 site/build_www.py   (edit page bodies here, not in the .html files)."""
import os, re, json, hashlib

W = os.path.join(os.path.dirname(os.path.abspath(__file__)), "www")
PHONE = '<a href="tel:+17029072107">(702) 907-2107</a>'

ICON = {
 "pickup": '<path d="M3 14h18v4H3z"/><path d="M5 14l2-6h10l2 6"/><path d="M6.5 18v2M17.5 18v2"/>',
 "ride": '<path d="M7.5 9a4.5 4.5 0 1 1 0 6"/><path d="M8 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/><path d="M11 12h10M18 12v3M21 12v2"/>',
 "photo": '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><path d="M12 9.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z"/>',
 "tow": '<path d="M1.5 15.5h14"/><path d="M1.5 15.5v2.5h21v-4.5l-2.5-3.5h-4.5v8"/><path d="M3 15.5v-2l1.5-3h6l1.5 3v2"/><path d="M5.5 20.5a1.5 1.5 0 1 0 0-.01M18.5 20.5a1.5 1.5 0 1 0 0-.01"/>',
 "master": '<path d="M12 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"/><path d="M9.6 9.2l1.7 1.7 3.2-3.2"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/>',
 "wash": '<path d="M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z"/>',
 "service": '<path d="M14.5 4a4.5 4.5 0 0 0-4.2 6.1L4 16.4 7.6 20l6.3-6.3A4.5 4.5 0 0 0 20 9.5l-2.8 2.8-3.5-3.5L16.5 6A4.5 4.5 0 0 0 14.5 4z"/>',
 "ev": '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
 "diag": '<path d="M3 4h18v12H3z"/><path d="M8 20h8M12 16v4"/><path d="M6 11h3l1.5-3 3 5 1.5-2H18"/>',
 "fab": '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
 "t12v": '<path d="M3 8h18v11H3z"/><path d="M6.5 8V5.5h3V8M14.5 8V5.5h3V8"/><path d="M12.5 10.5l-2 3.5h3l-2 3.5"/>',
 "talign": '<path d="M8 4h8v16H8z"/><path d="M8 8h8M8 12h8M8 16h8"/><path d="M3 4v16M21 4v16"/>',
 "trot": '<path d="M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z"/><path d="M12 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/><path d="M4.5 9A8 8 0 0 1 18 5.5M19.5 15A8 8 0 0 1 6 18.5"/><path d="M18 2.5v3h-3M6 21.5v-3h3"/>',
 "tbrake": '<path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z"/><path d="M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/><path d="M15 3.6a9 9 0 0 1 5.4 5.4l-3.4 1.4a5.5 5.5 0 0 0-3.3-3.3z"/>',
 "tpsi": '<path d="M12 4a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8z"/><path d="M12 12l3.5-4.5"/><path d="M4 16h16M7 20h10"/>',
 "tcool": '<path d="M12 3c3 4 5 7 5 9.5a5 5 0 0 1-10 0C7 10 9 7 12 3z"/><path d="M3 21h18"/>',
 "tarm": '<path d="M4 6l9 6-9 6"/><path d="M13 12h5"/><path d="M19.5 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/><path d="M4 4.5v3M4 16.5v3"/>',
 "ttire": '<path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z"/><path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/><path d="M12 7v10M7 12h10M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
 "ttpms": '<path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z"/><path d="M12 7v6"/><path d="M12 16.5v.5"/><path d="M5.5 5.5L3.5 3.5M18.5 5.5l2-2"/>',
 "tac": '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
 "collision": '<path d="M3 3h18v18H3z"/><path d="M7.5 12.5l3 3 6-7"/>',
}
from svc_data import SVC_ICON, SERVICES, APPROVE
ICON.update(SVC_ICON)
def ico(k, size=30): return f'<svg class="ico" width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg>'

NAV = [("auto-repair.html", "Service"), ("tesla-repair.html", "Tesla Service"), ("rivian-repair.html", "EV"), ("about.html", "About"), ("careers.html", "Careers"), ("contact.html", "Contact")]

# Tesla services: each gets its own page and a link under Tesla repair in the menu.
# (slug, menu name, icon, page title, lead, signs, what we do, good to know)
TESLA_SVC = [
 ("tesla-12v-battery-replacement", "12V battery replacement", "t12v", "Tesla 12V battery replacement",
  "Your Tesla's high-voltage pack drives the car, but a small 12V battery powers the computers, screen, door handles and locks. When it weakens, the car can refuse to wake up.",
  ["A message that the 12V battery needs service", "The screen stays black or the car is slow to wake", "Door handles or the key card stop responding", "Random electrical warnings that come and go"],
  ["Test the 12V battery and the charging system", "Replace it with the correct type for your car, lead-acid or lithium-ion", "Clear and recheck warnings after the swap", "Confirm the car wakes, locks and drives normally"],
  "Newer Teslas use a lithium-ion 12V battery and older ones use lead-acid. They are not interchangeable, so we fit the one your car was built with."),
 ("tesla-wheel-alignment", "Wheel alignment", "talign", "Tesla wheel alignment",
  "Teslas are heavy and quick, and an alignment that is slightly off wears tires fast, especially on the inside edge. We set it back to spec and show you the numbers.",
  ["The car pulls to one side", "The steering wheel is off-center driving straight", "Tires wearing on the inside edge", "After new tires, a pothole or suspension work"],
  ["Check suspension parts for wear first, since worn parts won't hold an alignment", "Set camber, caster and toe to Tesla's specs", "Road test", "Give you printed before and after readings"],
  "Inner-edge tire wear is common on Model 3 and Model Y. Catching it early can save a set of tires."),
 ("tesla-tire-rotation-repair", "Tire rotation and repair", "trot", "Tesla tire rotation and repair",
  "Instant torque and extra weight wear Tesla tires faster than most. Regular rotations even out that wear, and a proper repair can save a tire after a nail.",
  ["It has been about 6,250 miles since the last rotation", "Tread is wearing faster on one axle", "A nail, screw or slow leak", "A tire pressure warning that keeps coming back"],
  ["Rotate the tires in the right pattern for your setup", "Check tread depth and pressure on every tire", "Repair punctures in the tread area with a plug-patch from the inside", "Balance if needed and torque the wheels to spec"],
  "Punctures in the sidewall or shoulder can't be repaired safely. If that's the case, we'll show you and quote a replacement."),
 ("tesla-brake-repair", "Brake repair", "tbrake", "Tesla brake repair",
  "Regenerative braking does most of the stopping, so Tesla pads last a long time. The catch is that brakes that rarely work hard can stick, rust or grind.",
  ["Grinding, squealing or scraping noises", "A pulsing pedal or vibration when stopping", "The car pulls when you brake", "A brake warning on the screen"],
  ["Inspect pads, rotors, calipers and brake fluid", "Clean and lubricate the calipers and slide pins", "Replace pads and rotors when they're worn", "Test brake fluid and flush it when needed"],
  "Because regen does so much of the work, brakes can look fine but still need cleaning and lubricating to work freely."),
 ("tesla-tire-inflation", "Tire inflation service", "tpsi", "Tesla tire inflation service",
  "The right tire pressure helps range, handling and tire life. Las Vegas heat makes pressures swing from morning to afternoon, so they're worth checking.",
  ["A tire pressure warning", "A tire that looks low", "Range that is lower than usual", "Before a road trip"],
  ["Set all four tires to the pressure on your door jamb", "Look for nails, slow leaks and damage", "Check that the tire pressure sensors are reading", "Let you know if anything needs more attention"],
  "Check pressure when the tires are cold, before driving. Hot tires read higher."),
 ("tesla-coolant-service", "Coolant service", "tcool", "Tesla coolant service",
  "Coolant keeps the battery, drive unit and electronics at the right temperature. Leaks or low coolant can cut power, slow charging or affect heating and cooling.",
  ["A low coolant warning", "Coolant on the ground or a sweet smell", "Slower charging or reduced power warnings", "Heating or A/C that isn't working well"],
  ["Check the coolant level and condition", "Find and fix leaks in hoses, fittings and the pump", "Top off or replace it with the coolant your Tesla calls for", "Bleed air from the system and check for warnings"],
  "Most Teslas don't need coolant changed on a set schedule, but leaks and low levels should be looked at right away."),
 ("tesla-control-arm-repair", "Control arm repair", "tarm", "Tesla control arm repair",
  "Front control arms and their bushings wear over time on Model 3, Y, S and X. Worn arms cause clunks, creaks and uneven tire wear.",
  ["A clunk or knock over bumps", "Creaking when turning or going over dips", "Loose or wandering steering", "Uneven wear on the front tires"],
  ["Pinpoint the worn part with an inspection and road test", "Replace the worn control arms or bushings", "Torque everything to spec with the car at ride height", "Align the car so your tires wear evenly"],
  "Front upper control arms are a common wear item on Teslas. We'll show you photos of what we find before we replace anything."),
 ("tesla-tire-replacement", "Tire replacement", "ttire", "Tesla tire replacement",
  "We install tires that fit how your Tesla was designed, with the right size, load rating and noise reduction.",
  ["Tread is near 2/32 of an inch", "Cracks, bulges or sidewall damage", "Tires that are noisy or uneven", "A damaged tire that can't be repaired"],
  ["Help you choose tires that fit your Tesla", "Mount and balance them", "Check that the tire pressure sensors work", "Check the alignment so the new tires wear evenly"],
  "Many Tesla tires have foam inside to cut road noise and a higher load rating for the car's weight. We match those when you replace them."),
 ("tesla-tpms-service", "TPMS service", "ttpms", "Tesla TPMS service",
  "Each wheel has a tire pressure sensor that reports to the car. When one fails or isn't paired, you get warnings or missing readings even when the tires are fine.",
  ["A tire pressure warning that stays on after the tires are filled", "A message that the tire pressure system needs service", "Pressure missing for one or more tires on the screen", "After new wheels, tires or a seasonal wheel swap"],
  ["Check every sensor's reading and signal", "Replace sensors that have failed or have dead batteries", "Pair new sensors to the car so readings show up", "Set pressures and confirm the warning clears"],
  "Newer Teslas use Bluetooth sensors that must be paired to the car after they're installed. We handle the pairing so every wheel reads correctly."),
 ("tesla-ac-service", "A/C service", "tac", "Tesla A/C service",
  "In Las Vegas heat, A/C isn't optional. Your Tesla's climate system also helps cool the battery, so problems here matter.",
  ["Warm air or weak cooling", "Weak airflow from the vents", "A musty smell", "Odd noises when the A/C runs"],
  ["Diagnose the system, including the compressor and heat pump", "Test for leaks", "Recover, vacuum and recharge to the exact spec", "Replace the cabin air filter if it's due"],
  "Newer Teslas use a heat pump and R-1234yf refrigerant. We use equipment made for it."),
]
TESLA_SVC_LINKS = [(f"{slug}.html", name) for slug, name, *_ in TESLA_SVC]

# Photos for the rotating menu tiles (site.js steps to the next one each hour).
def rot(make):
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "www/assets/menu", make)
    return [f"assets/menu/{make}/{f}" for f in sorted(os.listdir(d)) if f.endswith(".webp")]
TESLA_ROT, RIVIAN_ROT, LUCID_ROT, HYBRID_ROT = rot("tesla"), rot("rivian"), rot("lucid"), rot("hybrid")
# Service menu cards rotate through the same cars. Every card holds all of them, and a shared
# schedule (data-seq) picks one per card each hour so only one Corvette ever shows at once.
SERVICE_ROT = rot("service")
_vette = [i for i, x in enumerate(SERVICE_ROT) if "corvette-" in x]
_other = [i for i, x in enumerate(SERVICE_ROT) if "corvette-" not in x]
def _svc_seq(k, ncards=4):
    out = []
    for h in range(60):  # 60 = lcm(3, 4, 5): every pairing comes around evenly
        vcard = h % ncards
        if k == vcard: out.append(_vette[h % len(_vette)])
        else:
            slot = (k - vcard - 1) % ncards
            out.append(_other[(slot + h) % len(_other)])
    return out
def svc_rot(k): return ("seq", SERVICE_ROT, _svc_seq(k))
# Tesla menu subsections: services picked by their icon key, in this order.
def TESLA_GROUP(*keys): return [(f"{x[0]}.html", x[1]) for k in keys for x in TESLA_SVC if x[2] == k]
TESLA_GROUPS = [  # (anchor id, title, photo filter, service icon keys)
    ("tesla-tires", "Tires and wheels", lambda i: "model-y" in i, ("talign", "trot", "tpsi", "ttire", "ttpms")),
    ("tesla-brakes", "Brakes and suspension", lambda i: "model-3" in i, ("tbrake", "tarm")),
    ("tesla-battery", "Battery, A/C and cooling", lambda i: "model-y" not in i and "model-3" not in i, ("t12v", "tcool", "tac")),
]
VCHK = '<span class="vchk" aria-hidden="true"></span>'

# Header menu: each item opens a panel of cards (photo, title, links) and a list of links on the right.
# Photos marked None show a placeholder tile until we have the right picture.
MEGA = [
    ("service", "Service", [
        (svc_rot(k), cat, f"auto-repair.html#{cat.lower().replace(' ', '-')}", [(f"{x[0]}.html", x[1]) for x in items]) for k, (cat, img, items) in enumerate(SERVICES)
    ], [("All services", "auto-repair.html"), ("Vehicles we've serviced", "shop.html"), ("White glove offering", "schedule.html#white-glove"), ("Service terms", "service-terms.html"), ("Contact", "contact.html")]),
    ("tesla", "Tesla Service", [
        ([i for i in TESLA_ROT if f(i)], title, f"tesla-repair.html#{gid}", TESLA_GROUP(*keys)) for gid, title, f, keys in TESLA_GROUPS
    ], [("Tesla service and repair", "tesla-repair.html"), ("Schedule Tesla service", "schedule.html"), ("White glove offering", "schedule.html#white-glove"), ("Vehicles we've serviced", "shop.html")]),
    ("ev", "EV", [
        (RIVIAN_ROT, "Rivian repair", "rivian-repair.html", True),
        (LUCID_ROT, "Lucid repair", "lucid-repair.html", True),
        (HYBRID_ROT, "Hybrid service", "hybrid-maintenance.html", True),
    ], [("Rivian repair", "rivian-repair.html"), ("Lucid repair", "lucid-repair.html"), ("Hybrid service", "hybrid-maintenance.html"), ("White glove offering", "schedule.html#white-glove")]),
    ("more", "More", [
        ("assets/menu/more/serviced.webp", "Vehicles we've serviced", "shop.html", False),
        ("assets/menu/more/about-shop.webp", "About Citea Motors", "about.html", False),
        ("assets/menu/more/careers.webp", "Careers", "careers.html", False),
    ], [("Inventory", "inventory.html"), ("Contact", "contact.html"), ("Service terms", "service-terms.html")]),
]

LANDING = {"service": "auto-repair.html", "tesla": "tesla-repair.html"}

def mega_html():
    btns, panels, sheet = [], [], []
    for key, label, cards, links in MEGA:
        land = LANDING.get(key)
        dh = f' data-href="{land}"' if land else ""
        btns.append(f'<button class="nv" type="button" aria-expanded="false" aria-controls="mg-{key}"{dh}>{label}{VCHK if key == "tesla" else ""}</button>')
        cs = []
        for img, title, href, book in cards:
            if isinstance(img, tuple) and img[0] == "seq":
                _, imgs, seq = img
                first = seq[0]
                pic = "".join(f'<img src="{i}" alt="" loading="lazy" width="1000" height="563"{" class=on" if k == first else ""}>' for k, i in enumerate(imgs))
                pic = f'<a class="mg-pic mg-rot" href="{href}" aria-label="{title}" data-seq="{",".join(map(str, seq))}">{pic}</a>'
            elif isinstance(img, list):
                pic = "".join(f'<img src="{i}" alt="" loading="lazy" width="1000" height="563"{" class=on" if not k else ""}>' for k, i in enumerate(img))
                pic = f'<a class="mg-pic mg-rot" href="{href}" aria-label="{title}">{pic}</a>'
            elif img and img.startswith("ico:"):
                pic = f'<a class="mg-pic mg-icon" href="{href}" tabindex="-1" aria-hidden="true">{ico(img[4:], 64)}</a>'
            elif img:
                pic = f'<a class="mg-pic" href="{href}" tabindex="-1" aria-hidden="true"><img src="{img}" alt="" loading="lazy" width="1000" height="563"></a>'
            else:
                pic = f'<a class="mg-pic" href="{href}" tabindex="-1" aria-hidden="true"><span class="mg-ph">Photo</span></a>'
            if isinstance(book, list):
                bk = '<ul class="mg-svc">' + "".join(f'<li><a href="{h}">{t}</a></li>' for h, t in book) + '</ul>'
            else:
                bk = '<p><a href="schedule.html">Book</a></p>' if book else ''
            badge = '<p class="auth sm">Authenticated independent Tesla repair shop</p>' if href == "tesla-repair.html" else ''
            cs.append(f'<div class="mg-card">{pic}<h3><a href="{href}">{title}</a></h3>{badge}{bk}</div>')
        side = ('<p class="auth sm">Authenticated independent Tesla repair shop</p>' if key == "tesla" else "") + "".join(f'<a href="{h}">{t}</a>' for t, h in links)
        panels.append(f'<div class="mega" id="mg-{key}" hidden><div class="mg-cards{" four" if len(cards) > 3 else ""}">{"".join(cs)}</div><div class="mg-list">{side}</div></div>')
        seen, rows = set(), []
        for _, title, href, _b in cards:
            if href not in seen: seen.add(href); rows.append(f'<a href="{href}">{title}</a>')
        for t, h in links:
            if h not in seen: seen.add(h); rows.append(f'<a href="{h}">{t}</a>')
        head = f'<a class="ms-h" href="{land}">{label}{VCHK if key == "tesla" else ""}</a>' if land else f'<p class="ms-h">{label}</p>'
        sheet.append(f'<div class="ms-group">{head}{"".join(rows)}</div>')
    btns.insert(len(btns) - 1, '<a class="nv nv-link" href="inventory.html" data-noedit>Inventory</a>')   # before More
    sheet.insert(len(sheet) - 1, '<div class="ms-group"><p class="ms-h">Inventory</p><a href="inventory.html">Vehicles for sale</a></div>')
    return "".join(btns), "".join(panels), "".join(sheet)


HOURS_ROWS = '<tr><td>Monday – Saturday</td><td>7:00 AM – 4:30 PM</td></tr><tr><td>Sunday</td><td>By appointment</td></tr>'

LD = {"@context": "https://schema.org", "@type": "AutoRepair", "name": "Citea Motors", "url": "https://citeamotors.com/", "telephone": "+1-702-907-2107", "email": "service@citeamotors.com",
      "image": "https://teams.citeamotors.com/og.png", "slogan": "Your car, taken care of.",
      "address": {"@type": "PostalAddress", "streetAddress": "3274 Palm Parkway", "addressLocality": "Las Vegas", "addressRegion": "NV", "postalCode": "89104", "addressCountry": "US"},
      "openingHoursSpecification": [{"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], "opens": "07:00", "closes": "16:30"}]}

_HERE = os.path.dirname(os.path.abspath(__file__))
def _ver(rel):
    return hashlib.md5(open(os.path.join(_HERE, "www", rel), "rb").read()).hexdigest()[:8]

# ---------------------------------------------------------------- owner edits
# Owners change website text from the team portal (Edit website). Every plain text
# element in the page body and footer gets data-e, a key made from its original text.
# The portal saves changes to Supabase (site_content); site.js shows them right away,
# and the deploy writes them into the pages (www_src/edits.json) so search engines see them.
import html as _html
_EDITS = {}
try:
    for _r in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "www_src/edits.json"))):
        _EDITS[(_r["page"], _r["k"], _r.get("kind") or "text")] = _r["html"]
except (OSError, ValueError, KeyError, TypeError, AttributeError):
    pass

def _clean(h):
    out = []
    for part in re.split(r"(<[^>]*>)", str(h)):
        if part.startswith("<"):
            t = re.fullmatch(r"<\s*(/?)\s*(br|b|strong|em)\b[^>]*>", part, re.I)
            if t: out.append("<br>" if t.group(2).lower() == "br" else f"<{t.group(1)}{t.group(2).lower()}>")
        else:
            out.append(_html.escape(_html.unescape(part), quote=False))
    return "".join(out)

_SB_MEDIA = "https://asobgojrhatjpazgwnjp.supabase.co/storage/v1/object/public/site-media/"
def _ok_href(v): return bool(re.match(r"^(https?://|tel:|sms:|mailto:|#|[a-z0-9-]+\.html)", v, re.I)) and '"' not in v and "<" not in v
def _ok_src(v): return (v.startswith(_SB_MEDIA) or v.startswith("assets/")) and '"' not in v and "<" not in v

def _get(fname, k, kind):
    v = _EDITS.get((fname, k, kind))
    return v if v is not None else _EDITS.get(("*", k, kind))

def _set_attr(attrs, name, val):
    val = _html.escape(val)
    if re.search(rf'\s{name}="[^"]*"', attrs): return re.sub(rf'(\s{name}=")[^"]*(")', lambda m: m.group(1) + val + m.group(2), attrs, count=1)
    return attrs + f' {name}="{val}"'

_INNER = r"((?:[^<]|<br>|</?(?:b|strong|em)>)*?)"
_EL = re.compile(r"<(h1|h2|h3|h4|p|li|td|th|dt|dd|figcaption)((?:\s[^>]*)?)>" + _INNER + r"</\1>")
_A = re.compile(r"<a((?:\s[^>]*)?)>([^<]+)</a>")
_IMG = re.compile(r"<img((?:\s[^>]*)?)>")
_SEC = re.compile(r"<section((?:\s[^>]*)?)>")

# ---------------------------------------------------------------- editor layout
# Sections added in the portal's website editor, photo sets added to a section, the order of
# sections and the main-page car. site.js builds the same thing in the browser (keep the two
# alike); here it is written into the page so it is there before any script runs.
_ORDER_K, _HERO_K = "0000000000", "0000000001"
def _j(v):
    try: return json.loads(v)
    except (ValueError, TypeError): return None
def _str(v, n): return v[:n] if isinstance(v, str) else ""
def _esc(v): return _html.escape(v, quote=True)
def _paras(t): return "".join(f"<p>{_esc(x.strip())}</p>" for x in re.split(r"\n+", _str(t, 3000)) if x.strip())
def _pic(src, alt, cls=""):
    if not isinstance(src, str) or not _ok_src(src): return ""
    c = f' class="{cls}"' if cls else ""
    return f'<img{c} src="{_esc(src)}" alt="{_esc(_str(alt, 300))}" loading="lazy" decoding="async" data-noedit>'
def _btns(label, href, cls="btn"):
    label, href = _str(label, 80).strip(), _str(href, 500).strip()
    if not label or not _ok_href(href): return ""
    return f'<div class="btns"><a class="{cls}" href="{_esc(href)}" data-noedit>{_esc(label)}</a></div>'
def _grid(lst):
    figs = [f"<figure>{i}</figure>" for i in (_pic(ph.get("s"), ph.get("a")) for ph in (lst if isinstance(lst, list) else [])[:24] if isinstance(ph, dict)) if i]
    if not figs: return ""
    return f'<div class="eg eg-{3 if len(figs) > 4 else len(figs)}">{"".join(figs)}</div>'
def _head(h, p):
    h, p = _str(h, 200).strip(), _str(p, 3000).strip()
    if not h and not p: return ""
    return '<div class="head">' + ("<h2 data-noedit>" + _esc(h) + "</h2>" if h else "") + _paras(p) + "</div>"
def _block(k, d):
    if not isinstance(d, dict): return ""
    bg = {"paper": " paper", "ink": " ink"}.get(d.get("bg"), ""); t = d.get("t")
    h = _str(d.get("h"), 200).strip()
    if t == "textphoto":
        img = _pic(d.get("img"), d.get("alt"))
        cls = "section blk blk-split" + bg + (" flip" if d.get("flip") else "") + ("" if img else " nopic")
        h2 = "<h2 data-noedit>" + _esc(h) + "</h2>" if h else ""
        inner = (f'<div class="blk-txt"><div class="bar"></div>{h2}{_paras(d.get("p"))}'
                 f'{_btns(d.get("btn"), d.get("href"), "btn light" if bg == " ink" else "btn")}</div>' + (f'<figure class="blk-pic">{img}</figure>' if img else ""))
    elif t == "gallery":
        cls = "section blk blk-gal" + bg; inner = _head(d.get("h"), d.get("p")) + _grid(d.get("ph"))
    elif t == "banner":
        lead = _str(d.get("p"), 600).strip()
        h2 = '<h2 class="display" data-noedit>' + _esc(h) + "</h2>" if h else ""
        lp = '<p class="lead">' + _esc(lead) + "</p>" if lead else ""
        return (f'<section class="blk blk-banner" data-eb="{k}">{_pic(d.get("img"), d.get("alt"), "blk-bg")}<div class="wrap"><div class="blk-txt">'
                f'{h2}{lp}{_btns(d.get("btn"), d.get("href"), "btn light")}</div></div></section>')
    elif t == "steps":
        items = "".join(f'<li><span class="blk-n">{i + 1:02d}</span><h3 data-noedit>{_esc(_str(it.get("h"), 120).strip())}</h3>{_paras(it.get("p"))}</li>'
                        for i, it in enumerate([x for x in (d.get("it") if isinstance(d.get("it"), list) else [])[:8] if isinstance(x, dict)]))
        cls = "section blk blk-steps" + bg; inner = _head(d.get("h"), d.get("p")) + f'<ol class="blk-st">{items}</ol>'
    elif t == "cta":
        lead = _str(d.get("p"), 600).strip()
        cls = "section ink blk blk-cta"
        lp = '<p class="lead">' + _esc(lead) + "</p>" if lead else ""
        inner = (f'<div class="blk-txt"><div class="bar"></div><h2 class="display" data-noedit>{_esc(h)}</h2>{lp}</div>'
                 f'<div>{_btns(d.get("btn"), d.get("href"), "btn light")}</div>')
    elif t == "text":
        cls = "section blk blk-text" + bg; inner = _head(d.get("h"), "") + f'<div class="blk-body">{_paras(d.get("p"))}</div>'
    else: return ""
    return f'<section class="{cls}" data-eb="{k}"><div class="wrap">{inner}</div></section>'

def _layout(fname, body):
    """Writes added sections, photo sets, the saved section order and the main-page car into a page."""
    mine = {(k, kind): v for (pg, k, kind), v in _EDITS.items() if pg == fname and kind in ("block", "order", "gallery", "hero")}
    gal = {k: v for (pg, k, kind), v in _EDITS.items() if pg == "*" and kind == "gallery"}
    gal.update({k: v for (k, kind), v in mine.items() if kind == "gallery"})
    if not mine and not gal: return body
    hero = _j(mine.get((_HERO_K, "hero"))) if fname == "index.html" else None
    if isinstance(hero, dict) and hero.get("m") in ("x", "sti", "rotate"):
        cfg = json.dumps({"m": hero["m"], "h": max(1, min(24, int(hero.get("h") or 1) if str(hero.get("h") or 1).isdigit() else 1))}, separators=(",", ":"))
        body = body.replace('<section class="hero-scroll"', f'<section class="hero-scroll" data-hero="{_esc(cfg)}"', 1)
    a = body.find("<main"); b = body.find("</main>")
    if a < 0 or b < 0: return body
    a = body.find(">", a) + 1
    parts = re.split(r"(<section\b.*?</section>)", body[a:b], flags=re.S)
    secs = [x for x in parts if x.startswith("<section")]
    rest = "".join(x for x in parts[1:] if not x.startswith("<section")).strip()
    if not secs: return body
    secs = [x.replace("<section", f'<section data-pos="{i}"', 1) for i, x in enumerate(secs)]
    def key(x):
        m = re.match(r'<section[^>]*\sdata-e[sb]="([0-9a-f]{10})"', x); return m.group(1) if m else ""
    for k, v in gal.items():
        g = _grid(_j(v))
        if not g or not re.fullmatch(r"[0-9a-f]{10}", k): continue
        for i, x in enumerate(secs):
            if key(x) == k and 'data-es="' in x.split(">", 1)[0]:
                secs[i] = x[:x.rfind("</section>")] + f'<div class="wrap eg-wrap" data-eg="{k}">{g}</div></section>'
    for k in sorted(k for (k, kind) in mine if kind == "block"):
        if re.fullmatch(r"[0-9a-f]{10}", k):
            sec = _block(k, _j(mine[(k, "block")]))
            if sec: secs.append(sec)
    order = _j(mine.get((_ORDER_K, "order")))
    if isinstance(order, list):
        rank = lambda x: order.index(key(x)) if key(x) in order else -1
        secs = sorted([x for x in secs if rank(x) >= 0], key=rank) + [x for x in secs if rank(x) < 0]
    secs = [x for x in secs if 'class="hero-scroll"' in x.split(">", 1)[0]] + [x for x in secs if 'class="hero-scroll"' not in x.split(">", 1)[0]]
    return body[:a] + parts[0] + "\n".join(secs) + ("\n" + rest if rest else "") + "\n" + body[b:]

def editable(fname, html):
    """Marks what owners can change from the portal: text (data-e), links, photos (data-ei)
    and whole sections (data-es), and writes in any saved changes."""
    a = html.find("<body"); b = html.find('<script src="assets/site.js')
    if a < 0 or b < 0: return html
    def key(inner, attrs, rebuild, link=False):
        if " id=" in attrs or "data-e" in attrs or "data-noedit" in attrs or not re.search(r"[A-Za-z]", inner): return None
        k = hashlib.md5(inner.encode()).hexdigest()[:10]
        attrs += f' data-e="{k}"'
        new = _get(fname, k, "text")
        if new is not None and _clean(new) != inner:
            attrs += f' data-orig="{_html.escape(inner)}"'; inner = _clean(new)
        if link:
            h = _get(fname, k, "href")
            if h is not None and _ok_href(h):
                m = re.search(r'\shref="([^"]*)"', attrs)
                if m: attrs += f' data-orighref="{m.group(1)}"'
                attrs = _set_attr(attrs, "href", h)
        return rebuild(attrs, inner)
    def el(m):
        tag, attrs, inner = m.group(1), m.group(2) or "", m.group(3)
        return key(inner, attrs, lambda at, inn: f"<{tag}{at}>{inn}</{tag}>") or m.group(0)
    def link(m):
        attrs, inner = m.group(1) or "", m.group(2)
        return key(inner, attrs, lambda at, inn: f"<a{at}>{inn}</a>", True) or m.group(0)
    def img(m):
        attrs = m.group(1) or ""
        src = re.search(r'\ssrc="([^"]+)"', attrs)
        if not src or "data-noedit" in attrs or "hero-x/d/" in src.group(1): return m.group(0)  # the scrolling hero is an animation
        k = hashlib.md5(src.group(1).encode()).hexdigest()[:10]
        attrs += f' data-ei="{k}"'
        v = _get(fname, k, "src")
        if v is not None and _ok_src(v):
            attrs += f' data-origsrc="{src.group(1)}"'
            attrs = re.sub(r'\ssrcset="[^"]*"', "", _set_attr(attrs, "src", v))
        alt = _get(fname, k, "alt")
        if alt is not None: attrs = _set_attr(attrs, "alt", _html.unescape(re.sub(r"<[^>]*>", "", alt)))
        return f"<img{attrs}>"
    body = html[a:b]
    # sections: key from the first part of their original content, so the same block on many pages shares one key
    out, last = [], 0
    for m in _SEC.finditer(body):
        k = hashlib.md5(body[m.start():m.start() + 600].encode()).hexdigest()[:10]
        attrs = (m.group(1) or "") + f' data-es="{k}"'
        if _get(fname, k, "hide") == "1": attrs += " hidden"
        out.append(body[last:m.start()] + f"<section{attrs}>"); last = m.end()
    out.append(body[last:]); body = "".join(out)
    body = _layout(fname, _IMG.sub(img, _A.sub(link, _EL.sub(el, body))))
    return html[:a] + body + html[b:]

def page(fname, title, desc, body, ld=False):
    nav, panels, sheet = mega_html()
    ldtag = f'<script type="application/ld+json">{json.dumps(LD, separators=(",", ":"))}</script>\n' if ld else ""
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:image" content="https://teams.citeamotors.com/og.png">
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/site.css?v={_ver("assets/site.css")}">
<script>document.documentElement.classList.add("js")</script>
{ldtag}</head>
<body{' class="home"' if fname == 'index.html' else ''}>
<header class="top"><div class="t-in">
<div class="hbar">
<a class="logo" href="index.html" aria-label="Citea Motors home"><img src="assets/logo-compact.svg" alt="Citea Motors" width="163" height="36"></a>
<nav id="nav" aria-label="Main">{nav}</nav>
<div class="hdr-act">
<a class="btn act" href="tel:+17029072107" aria-label="Call Citea Motors at (702) 907-2107"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg></a>
<a class="btn act" href="sms:+17029072107" aria-label="Text Citea Motors at (702) 907-2107"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H9l-5 4v-4H3z"/><path d="M7 9h10M7 12.5h6"/></svg></a>
<a class="btn cta" href="schedule.html">Schedule a service</a>
</div>
<button class="menu" aria-label="Menu" aria-controls="msheet" aria-expanded="false"><i></i><i></i><i></i></button>
</div>
{panels}
<div class="msheet" id="msheet" hidden>{sheet}<a class="btn" href="schedule.html">Schedule a service</a></div>
</div></header>
<main>
{body.strip()}
</main>
<footer><div class="wrap">
<div class="cols">
<div><img src="assets/logo-white.svg" alt="Citea Motors: Service, Sales, Collision" width="200" height="64"><p class="tagline">Your car, taken care of.</p></div>
<div><h4>Visit</h4><p>3274 Palm Parkway<br>Las Vegas, NV 89104</p><p>Mon – Sat <span class="mono">7:00 AM – 4:30 PM</span><br>Sun by appointment</p></div>
<div><h4>Contact</h4><ul><li><a href="tel:+17029072107">(702) 907-2107</a></li><li><a href="sms:+17029072107">Text us</a></li><li><a href="mailto:service@citeamotors.com">service@citeamotors.com</a></li></ul></div>
<div><h4>Company</h4><ul><li><a href="auto-repair.html">Service and repair</a></li><li><a href="tesla-repair.html">Tesla Service</a></li><li><a href="rivian-repair.html">EV</a></li><li><a href="inventory.html">Inventory</a></li><li><a href="about.html">About</a></li><li><a href="careers.html">Careers</a></li><li><a href="https://teams.citeamotors.com/">Team portal</a></li></ul></div>
</div>
<div class="legal"><span>© <span data-year>2026</span> Citea Motors LLC. Independent repair shop, not affiliated with Tesla, Inc. or any vehicle manufacturer.</span><span><a href="service-terms.html">Service terms</a></span></div>
</div></footer>
<nav class="mbar" aria-label="Quick actions"><a class="btn" href="schedule.html">Schedule a service</a><a class="mb-ic" href="tel:+17029072107" aria-label="Call Citea Motors at (702) 907-2107"><svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg></a><a class="mb-ic" href="sms:+17029072107" aria-label="Text Citea Motors at (702) 907-2107"><svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H9l-5 4v-4H3z"/><path d="M7 9h10M7 12.5h6"/></svg></a></nav>
<script src="assets/site.js?v={_ver("assets/site.js")}" defer fetchpriority="high"></script>
</body>
</html>
'''
    open(os.path.join(W, fname), "w").write(editable(fname, html))

VISIT = f'''<section class="section" id="visit"><div class="wrap split">
<div><h2>3274 Palm Parkway</h2><p class="lead" style="margin-top:12px">Las Vegas, NV 89104. Or skip the trip and we'll come to you.</p>
<table class="hours">{HOURS_ROWS}</table>
<div class="btns"><a class="btn" href="tel:+17029072107">Call (702) 907-2107</a><a class="btn line" href="https://maps.google.com/?q=Citea+Motors,+3274+Palm+Parkway,+Las+Vegas,+NV+89104" target="_blank" rel="noopener">Directions</a></div></div>
<iframe class="map" loading="lazy" title="Map to Citea Motors" src="https://www.google.com/maps?q=3274+Palm+Parkway,+Las+Vegas,+NV+89104&amp;output=embed"></iframe>
</div></section>'''

CLOSE = '''<section class="section ink close"><div class="wrap">
<div><div class="bar"></div><h2 class="display">Hand us the keys.<br>We'll handle the rest.</h2></div>
<div><p class="lead">Tell us about your vehicle and what it needs. We'll text you to confirm the details.</p><div class="btns" style="margin-top:24px"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div></div>
</div></section>'''

# ---------------------------------------------------------------- home
BRAKE = '<svg viewBox="0 0 200 120" aria-hidden="true" fill="none" stroke="#111111" stroke-width="2"><circle cx="100" cy="60" r="46"/><circle cx="100" cy="60" r="16"/><circle cx="100" cy="60" r="30" stroke="#B9BBBF" stroke-dasharray="3 6"/><path d="M136 26 h34 v68 h-34" stroke-width="3"/><path d="M146 34 v52" stroke="#B9BBBF"/><path d="M60 104 h80" stroke="#B9BBBF"/><text x="60" y="117" font-family="JetBrains Mono, monospace" font-size="9" fill="#63666B" stroke="none">2 MM</text></svg>'



# Asks for the hero's tiny all-frames sheet as soon as the page arrives, before site.js is downloaded (same car choice as site.js).
HERO_EARLY = '''<script>(function(){try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var s=document.currentScript.parentNode,c=null,r=null;try{c=JSON.parse(s.getAttribute("data-hero")||"null")}catch(e){}try{r=JSON.parse(localStorage.getItem("citea-edits")||"null")}catch(e){}if(r&&r.length!==undefined){c=null;r.forEach(function(x){if(x&&x.kind==="hero"&&x.page==="index.html"){try{c=JSON.parse(x.html)}catch(e){}}})}var m=c&&c.m,h=Math.max(1,Math.min(24,parseInt(c&&c.h,10)||1)),d=new Date(),n=Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/36e5),dir=m==="x"?"hero-x":m==="sti"?"hero-sti":["hero-x","hero-sti"][Math.floor(n/h)%2],i=new Image();i.fetchPriority="high";i.src="assets/"+dir+"/sheet-s.webp";window.__heroSheet={dir:dir,im:i}}catch(e){}})();</script>'''

home = f'''
<section class="hero-scroll" aria-label="Citea Motors">
{HERO_EARLY}
<div class="hs-stage">
<div class="hs-media">
<img class="hs-still" src="assets/hero-x/d/01.webp" srcset="assets/hero-x/m/01.webp 1000w, assets/hero-x/t/01.webp 1440w, assets/hero-x/d/01.webp 1920w" sizes="100vw" alt="A white Tesla Model X in a white studio" width="1920" height="1080" fetchpriority="high">
<canvas class="hs-canvas" aria-hidden="true"></canvas>
</div>
<div class="hs-intro">
<p class="hp-kick">Las Vegas, Nevada</p>
<h1 class="hp-h">Your car, taken care of.</h1>
<div class="hp-btns"><a class="btn dark" href="schedule.html">Schedule a service</a><a class="btn line" href="shop.html">Vehicles we've serviced</a></div>
</div>
<div class="hs-end">
<i class="hs-bar" aria-hidden="true"></i>
<p class="hs-kicker">Tesla Model X · Under the hood</p>
<h2>You see what we see.</h2>
<p>Every vehicle gets a full inspection with honest recommendations, no upsells.</p>
<div class="btns"><a class="btn light" href="schedule.html">Schedule a service</a><a class="btn line" href="shop.html">Vehicles we've serviced</a></div>
</div>
<div class="hs-prog" aria-hidden="true"><i></i></div>
</div>
</section>

<section class="section approve-demo"><div class="wrap">
<div>
<div class="bar"></div>
<h2 class="display">We repair only what you approve.</h2>
<p class="lead">We go over your vehicle thoroughly, you get the findings, approve right from your phone, and watch the progress of your repair in real time.</p>
</div>
<figure class="update portal" aria-label="Example customer portal: an inspection report for John Doe" style="margin:0">
<div class="u-top"><b>Inspection report</b><span>Example · try it</span></div>
<div class="pt-cust"><div><b>John Doe</b><span>2006 Subaru WRX STI · 84,210 mi</span></div><span class="pt-ro">RO 10482</span></div>
<div class="pt-sum"><span><i class="sv r"></i>2 urgent</span><span><i class="sv y"></i>1 soon</span><span><i class="sv g"></i>5 good</span></div>
<ul class="pt-items">
<li class="pt-item" data-price="289"><div class="pt-ph"><button type="button" class="pt-zoom" data-full="assets/inspect/brakes-full.webp" aria-label="Expand photo: Technician measuring front brake pad thickness with a gauge"><img src="assets/inspect/brakes.webp" width="320" height="320" alt="Technician measuring front brake pad thickness with a gauge" loading="lazy" decoding="async"><span class="pt-zi" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span></button></div><div class="pt-bd"><div class="pt-row"><p class="pt-name"><i class="sv r" title="Urgent"></i>Front brake pads</p><b class="pt-price">$289</b></div><div class="pt-meas">MEASURED 2 MM · REPLACE AT 3 MM</div><p class="pt-note">Almost worn through, which is the grinding you hear.</p><div class="pt-act"><button type="button" data-act="yes">Approve</button><button type="button" data-act="no">Decline</button></div></div></li>
<li class="pt-item" data-price="45"><div class="pt-ph"><button type="button" class="pt-zoom" data-full="assets/inspect/air-filter-full.webp" aria-label="Expand photo: Dirty engine air filter held up in the engine bay"><img src="assets/inspect/air-filter.webp" width="320" height="320" alt="Dirty engine air filter held up in the engine bay" loading="lazy" decoding="async"><span class="pt-zi" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span></button></div><div class="pt-bd"><div class="pt-row"><p class="pt-name"><i class="sv y" title="Soon"></i>Engine air filter</p><b class="pt-price">$45</b></div><div class="pt-meas">DIRTY · 30,000 MI SINCE LAST</div><p class="pt-note">Partly blocked, which cuts airflow to the turbo.</p><div class="pt-act"><button type="button" data-act="yes">Approve</button><button type="button" data-act="no">Decline</button></div></div></li>
<li class="pt-item" data-price="210"><div class="pt-ph"><button type="button" class="pt-zoom" data-full="assets/inspect/sway-bar-link-full.webp" aria-label="Expand photo: Worn sway bar end link with a torn bushing"><img src="assets/inspect/sway-bar-link.webp" width="320" height="320" alt="Worn sway bar end link with a torn bushing" loading="lazy" decoding="async"><span class="pt-zi" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span></button></div><div class="pt-bd"><div class="pt-row"><p class="pt-name"><i class="sv r" title="Urgent"></i>Rear sway bar end links</p><b class="pt-price">$210</b></div><div class="pt-meas">BUSHING TORN · PLAY FELT</div><p class="pt-note">The clunk you hear over bumps. Replace before it fails.</p><div class="pt-act"><button type="button" data-act="yes">Approve</button><button type="button" data-act="no">Decline</button></div></div></li>
</ul>
<details class="pt-good"><summary><i class="sv g"></i>5 items checked and good</summary><p>Tires · 12V battery · Coolant · Lights · Wipers</p></details>
<div class="pt-total"><span>Approved total <small>example prices</small></span><b data-total>$0</b></div>
<button type="button" class="pt-submit" disabled>Sign and approve</button>
<p class="pt-hint" aria-live="polite">Approve at least one item to continue.</p>
<div class="pt-track" hidden>
<div class="pt-live"><i></i>Repair progress · live</div>
<ol>
<li>Approved and signed by John Doe</li>
<li>Parts ordered</li>
<li>In repair</li>
<li>Quality check and road test</li>
<li>Ready for pickup</li>
</ol>
<button type="button" class="pt-reset">Start over</button>
</div>
<dialog class="pt-lb" aria-label="Inspection photo"><button type="button" class="pt-lbx" aria-label="Close">&times;</button><img alt=""><p class="pt-lbc"></p></dialog>
<p class="pt-demo">Demo only. Nothing you enter is sent or saved.</p>
</figure>
</div></section>

<section class="section paper wg" id="how"><div class="wrap">
<div class="head">
<div class="bar wg-bar"></div><h2 class="display">The <em>white glove</em> offering.</h2>
<p class="lead">Five steps, from and to your driveway.</p>
</div>
<ol class="wg-steps">
<li><svg class="wg-ani a-pick" viewBox="0 0 160 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g class="sc"><path class="gr" d="M0 56h160"/><path d="M6 56V34l17-14 17 14v22"/><path d="M19 56v-10h8v10"/><g class="car"><path d="M46 51v-5l8-2 6-6h14l6 6 4 1v6z"/><circle class="wh" cx="55" cy="52" r="3.5"/><circle class="wh" cx="77" cy="52" r="3.5"/></g><g class="trk"><path d="M88 48h68"/><path d="M90 44h46v4H90z"/><path class="ac" d="M136 44V32h12l8 8v8"/><path class="ac" d="M140 35.5h7l3.5 4h-10.5z"/><circle class="wh" cx="100" cy="52" r="3.5"/><circle class="wh" cx="126" cy="52" r="3.5"/><circle class="wh" cx="148" cy="52" r="3.5"/></g></g></svg><span class="wg-sn">1</span><h3>We pick up</h3><p>Choose a day and time. We arrive at your door, note your vehicle's condition and take it into our care.</p></li>
<li><svg class="wg-ani a-insp" viewBox="0 0 160 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="gr" d="M0 56h160"/><path d="M40 50v-8l14-4 10-10h30l12 10 14 3v9z"/><circle class="wh" cx="56" cy="51" r="5"/><circle class="wh" cx="108" cy="51" r="5"/><path d="M68 38v-8M86 38V28"/><g class="mag"><circle cx="58" cy="34" r="9"/><path class="ac" d="M64.5 40.5l8 8" stroke-width="2.6"/><path class="glint" d="M53 30a6 6 0 0 1 5-3"/></g></svg><span class="wg-sn">2</span><h3>We inspect</h3><p>A meticulous inspection and road test, documented with photos.</p></li>
<li class="you"><span class="wg-you">Your one step</span><svg class="wg-ani a-appr" viewBox="0 0 160 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="64" y="6" width="32" height="54" rx="5"/><path d="M76 11h8"/><path class="ln" d="M70 22h20M70 28h14"/><rect class="ok" x="70" y="36" width="20" height="12" rx="2"/><path class="tick" d="M75 42l3.5 3 6.5-6.5"/><circle class="tap" cx="80" cy="42" r="10"/></svg><span class="wg-sn">3</span><h3>You approve</h3><p>Our findings arrive on your phone, each with its price. Approving takes a single tap.</p></li>
<li><svg class="wg-ani a-fix" viewBox="0 0 160 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="gr" d="M0 56h160"/><path d="M80 25l7.8 4.5v9L80 43l-7.8-4.5v-9z"/><circle cx="80" cy="34" r="3"/><g class="wr"><path d="M78.3 43.8A10 10 0 1 0 70.2 35.7" stroke-width="3"/><path class="ac" d="M87.4 26.6l15-15" stroke-width="5"/></g><path class="arc" d="M108 12A35 35 0 0 1 108 56"/></svg><span class="wg-sn">4</span><h3>We repair</h3><p>We complete only the work you approved. Nothing more, nothing added.</p></li>
<li><svg class="wg-ani a-del" viewBox="0 0 160 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g class="sc"><path class="gr" d="M0 56h160"/><g transform="translate(160 0) scale(-1 1)"><g class="car"><path d="M46 51v-5l8-2 6-6h14l6 6 4 1v6z"/><circle class="wh" cx="55" cy="52" r="3.5"/><circle class="wh" cx="77" cy="52" r="3.5"/></g><g class="trk"><g transform="translate(-60 0)"><path d="M88 48h68"/><path d="M90 44h46v4H90z"/><path class="ac" d="M136 44V32h12l8 8v8"/><path class="ac" d="M140 35.5h7l3.5 4h-10.5z"/><circle class="wh" cx="100" cy="52" r="3.5"/><circle class="wh" cx="126" cy="52" r="3.5"/><circle class="wh" cx="148" cy="52" r="3.5"/></g></g></g><g><path d="M6 56V34l17-14 17 14v22"/><path d="M19 56v-10h8v10"/></g><path class="ac heart" d="M23 14c-2-3-7-2-7 2 0 3 7 7 7 7s7-4 7-7c0-4-5-5-7-2z"/></g></svg><span class="wg-sn">5</span><h3>We deliver</h3><p>Quality checked, washed and delivered back to you.</p></li>
</ol>
<p class="wg-div"><span>Your experience matters</span></p>
<div class="wg-grid">
<div>{ico("tow")}<h3>Collected and returned</h3><p>From your home or office and back again. A visit to the shop is never required.</p></div>
<div>{ico("pickup")}<h3>Uninterrupted mobility</h3><p>A loaner vehicle, or a ride arranged on your behalf, for as long as yours is in our care.</p></div>
<div>{ico("master")}<h3>A master technician</h3><p>A master technician cares for your vehicle from inspection to delivery.</p></div>
<div>{ico("photo")}<h3>Documented in detail</h3><p>Photographs and video of every finding, each with its price, delivered to your phone.</p></div>
<div>{ico("wash")}<h3>Returned spotless</h3><p>Every vehicle is washed before it is returned to you.</p></div>
</div>
<div class="wg-cta"><p>Questions about the white glove offering? A service advisor is happy to walk you through it.</p><div class="btns"><a class="btn" href="tel:+17029072107">Call a service advisor</a><a class="btn line" href="sms:+17029072107">Text a service advisor</a></div></div>
</div></section>

<section class="section paper"><div class="wrap split">
<div><div class="bar"></div><h2>See what we see.</h2>
<p class="lead" style="margin-top:20px">Every finding comes with a photo, a measurement, a price and a plain explanation. We never start work you haven't approved, and an approved price never goes up without asking you first.</p>
<p style="margin-top:28px"><a class="link" href="schedule.html">Request an inspection</a></p></div>
<div class="report" aria-label="Example inspection report">
<div class="r-head"><b>Inspection report</b><span class="muted">Example · 2021 Model Y</span></div>
<div class="r-sum"><div><b>1</b><span>Needs attention</span></div><div><b>2</b><span>Plan for soon</span></div><div><b>38</b><span>Checked, good</span></div></div>
<ul>
<li><b>Front brake pads and rotors</b><span class="m">2 MM · REPLACE AT 3 MM</span><span class="tag now">NEEDS ATTENTION</span></li>
<li><b>Rear tires</b><span class="m">TREAD 4/32 IN</span><span class="tag soon">PLAN FOR SOON</span></li>
<li><b>Cabin air filter</b><span class="m">DIRTY</span><span class="tag soon">PLAN FOR SOON</span></li>
<li><b>Steering, suspension, lights and 35 more</b><span class="tag good">CHECKED, GOOD</span></li>
</ul>
</div>
</div></section>

<section class="section"><div class="wrap">
<div class="head"><h2>Built for the hard jobs.</h2><p class="lead">So the everyday ones are done right.</p></div>
<div class="caps">
<div>{ico("service")}<h3>Service and repair</h3><p>Maintenance, brakes, suspension, alignment, A/C, engine and drivetrain work on most makes.</p><a class="link more" href="auto-repair.html">Service and repair</a></div>
<div>{ico("ev")}<h3>Tesla and EV</h3><p><span class="auth sm">Authenticated independent Tesla repair shop</span>Independent service for Model 3, Y, S and X: diagnostics, A/C, suspension, brakes and electrical.</p><a class="link more" href="tesla-repair.html">Tesla and EV</a></div>
<div>{ico("diag")}<h3>Diagnostics and electrical</h3><p>Warning lights, noises and electrical faults. We find the cause before we replace a part.</p></div>
<div>{ico("fab")}<h3>Fabrication</h3><p>CAD modeling and 3D printing in our shop. When a part is discontinued or doesn't exist, we design and make it.</p></div>
</div>
</div></section>

{CLOSE}
{VISIT}
'''
page("index.html", "Citea Motors | Auto Repair, Tesla Service and Pickup in Las Vegas",
     "Service and repair for owners who expect more. Pickup and delivery, photo updates, and nothing done without your approval. 3274 Palm Parkway, Las Vegas. (702) 907-2107.", home, ld=True)

# ---------------------------------------------------------------- service
svc_rows = [
 ("Diagnostics", "Check engine lights, warning messages, noises and drivability problems. We scan every module and test before we replace parts."),
 ("Brakes", "Pads, rotors, calipers, fluid and ABS problems."),
 ("Suspension and steering", "Clunks, pulling, wandering and worn parts: control arms, struts, bushings, tie rods."),
 ("Alignment and tires", "Four-wheel alignment with before-and-after readings, plus tire installs, rotation and repair."),
 ("A/C and heating", "Warm air, weak airflow and leaks. We find the cause before we recharge."),
 ("Maintenance", "Oil service, fluids, filters, belts, batteries and inspections."),
 ("European and performance", "Subaru, Mitsubishi, BMW, Porsche, Audi and modified cars are our favorite work."),
 ("Fabrication", "CAD modeling and 3D printing in our shop for parts that are discontinued or don't exist."),
]
rows = "".join(f"<div><h3>{a}</h3><p>{b}</p></div>" for a, b in svc_rows)
all_svc = "".join(f'<div class="svc-cat" id="{cat.lower().replace(' ', '-')}"><h3>{cat}</h3><ul class="tsvc">' + "".join(f'<li><a href="{x[0]}.html">{ico(x[2], 26)}<span>{x[1]}</span></a></li>' for x in items) + '</ul></div>' for cat, _, items in SERVICES)
service = f'''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Repair done right.<br>Explained plainly.</h1>
<p class="lead">We find the real problem, show you photos of what we found, and only do the work you approve.</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="head"><h2>What we work on.</h2></div>
<div class="rows">{rows}</div>
</div></section>
<section class="section"><div class="wrap">
<div class="head"><h2>All services.</h2></div>
{all_svc}
</div></section>
{CLOSE}
'''
page("auto-repair.html", "Auto Repair in Las Vegas | Citea Motors",
     "Auto repair in Las Vegas: diagnostics, brakes, suspension, alignment, A/C and maintenance on most makes, with pickup and delivery and photo updates.", service)

# ---------------------------------------------------------------- tesla
t_rows = [
 ("Diagnostics", "Accurate diagnostics to find and fix warning alerts, noises and drivability concerns."),
 ("A/C and heating", "Warm air, weak airflow or inconsistent cooling. We inspect the climate system and explain the repair."),
 ("Suspension and steering", "Clunks over bumps, squeaks, or a change in ride and handling. We pinpoint worn components."),
 ("Brakes", "Inspection and service to keep you stopping with confidence."),
 ("Electrical", "Screens, windows, locks and other electrical problems."),
 ("Alignment and tires", "Alignment with printed readings, tire installs and rotations."),
 ("Pre-purchase inspections", "A thorough inspection before you buy a used Tesla, so you know what you're getting."),
]
tesla = f'''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Independent<br>Tesla service.</h1>
<p class="auth under">Authenticated independent Tesla repair shop</p>
<p class="lead">We provide dealer-grade service for all Tesla models: Model 3, Y, S, X and Cybertruck, without the long dealer wait times.</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="head"><h2>Tesla service and repair.</h2><p class="auth">Authenticated independent Tesla repair shop</p></div>
<div class="rows">{"".join(f"<div><h3>{a}</h3><p>{b}</p></div>" for a, b in t_rows)}</div>
</div></section>
<section class="section" id="tesla-services"><div class="wrap">
<div class="head"><h2>Tesla services.</h2><p class="auth">Authenticated independent Tesla repair shop</p></div>
{"".join(f'<h3 class="tsvc-h" id="{gid}">{title}</h3><ul class="tsvc">' + "".join(f'<li><a href="{slug}.html">{ico(i, 26)}<span>{name}</span></a></li>' for k in keys for slug, name, i, *_ in TESLA_SVC if i == k) + '</ul>' for gid, title, f, keys in TESLA_GROUPS)}
</div></section>
{CLOSE}
'''
page("tesla-repair.html", "Independent Tesla Repair in Las Vegas | Citea Motors",
     "Independent Tesla service in Las Vegas for Model 3, Y, S and X: diagnostics, A/C, suspension, brakes, electrical and pre-purchase inspections. An authenticated independent Tesla repair shop.", tesla)

for slug, name, i, title, lead, signs, does, note in TESLA_SVC:
    others = "".join(f'<li><a href="{s2}.html">{ico(i2, 26)}<span>{n2}</span></a></li>' for s2, n2, i2, *_ in TESLA_SVC if s2 != slug)
    body = f'''
<section class="hero simple"><div class="wrap"><div>
<p class="crumb"><a href="tesla-repair.html">Tesla repair</a></p>
<div class="bar"></div><h1 class="display">{title}.</h1>
<p class="auth under">Authenticated independent Tesla repair shop</p>
<p class="lead">{lead}</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="rows">
<div><h3>Signs it's time</h3><ul class="ticks">{"".join(f"<li>{x}</li>" for x in signs)}</ul></div>
<div><h3>What we do</h3><ul class="ticks">{"".join(f"<li>{x}</li>" for x in does)}</ul></div>
<div><h3>Good to know</h3><p>{note}</p></div>
<div><h3>You approve first</h3><p>We send photos and a price for each item. Nothing is done until you approve it.</p></div>
</div>
<p class="auth">Authenticated independent Tesla repair shop</p>
</div></section>
<section class="section"><div class="wrap">
<div class="head"><h2>Other Tesla services.</h2><p class="auth">Authenticated independent Tesla repair shop</p></div>
<ul class="tsvc">{others}</ul>
</div></section>
{CLOSE}
'''
    page(f"{slug}.html", f"{title} in Las Vegas | Citea Motors", f"{title} in Las Vegas at Citea Motors. {lead}"[:300], body)

# ---------------------------------------------------------------- one page per service
for cat, _, items in SERVICES:
    for slug, name, i, title, lead, signs, does, note in items:
        others = "".join(f'<li><a href="{s2}.html">{ico(i2, 26)}<span>{n2}</span></a></li>' for s2, n2, i2, *_ in items if s2 != slug)
        body = f'''
<section class="hero simple"><div class="wrap"><div>
<p class="crumb"><a href="auto-repair.html#{cat.lower().replace(' ', '-')}">{cat}</a></p>
<div class="bar"></div><h1 class="display">{title}.</h1>
<p class="lead">{lead}</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="rows">
<div><h3>Signs it's time</h3><ul class="ticks">{"".join(f"<li>{x}</li>" for x in signs)}</ul></div>
<div><h3>What we do</h3><ul class="ticks">{"".join(f"<li>{x}</li>" for x in does)}</ul></div>
<div><h3>Good to know</h3><p>{note}</p></div>
<div><h3>You approve first</h3><p>{APPROVE}</p></div>
</div>
</div></section>
<section class="section"><div class="wrap">
<div class="head"><h2>More {cat.lower()}.</h2></div>
<ul class="tsvc">{others}</ul>
</div></section>
{CLOSE}
'''
        page(f"{slug}.html", f"{title} in Las Vegas | Citea Motors", f"{title} in Las Vegas at Citea Motors. {lead}"[:300], body)

# ---------------------------------------------------------------- rivian and lucid
EV_MAKES = [
 ("rivian-repair.html", "Rivian", "R1T and R1S",
  "Independent service for the Rivian R1T and R1S in Las Vegas, without the wait.",
  [("Diagnostics", "Warning alerts, noises and drivability concerns, tracked down and explained."),
   ("Suspension and steering", "Clunks, creaks, uneven ride height or a change in handling. We find the worn parts."),
   ("Brakes", "Inspection, cleaning and service. Regenerative braking means brakes can stick from light use."),
   ("Alignment and tires", "Alignment with printed readings, tire installs, rotations and repairs, including all-terrain tires."),
   ("12V battery", "Testing and replacement when the truck won't wake or shows low-voltage warnings."),
   ("A/C and heating", "Weak cooling, poor airflow or odd noises. We test the system and recharge it to spec."),
   ("Pre-purchase inspections", "A thorough look before you buy a used Rivian, so you know what you're getting.")]),
 ("lucid-repair.html", "Lucid", "Air and Gravity",
  "Independent service for the Lucid Air and Gravity in Las Vegas, without the wait.",
  [("Diagnostics", "Warning alerts, noises and drivability concerns, tracked down and explained."),
   ("Suspension and steering", "Knocks, creaks or a change in ride and handling. We find the worn parts."),
   ("Brakes", "Inspection, cleaning and service. Regenerative braking means brakes can stick from light use."),
   ("Alignment and tires", "Alignment with printed readings, tire installs, rotations and repairs on performance tires."),
   ("12V battery", "Testing and replacement when the car won't wake or shows low-voltage warnings."),
   ("A/C and heating", "Weak cooling, poor airflow or odd noises. We test the system and recharge it to spec."),
   ("Pre-purchase inspections", "A thorough look before you buy a used Lucid, so you know what you're getting.")]),
]
for fname, make, models, lead, rows in EV_MAKES:
    body = f'''
<section class="hero simple"><div class="wrap"><div>
<p class="crumb"><a href="tesla-repair.html">Tesla and EV</a></p>
<div class="bar"></div><h1 class="display">Independent<br>{make} service.</h1>
<p class="lead">{lead}</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
<p class="note">Independent repair shop. Not affiliated with {make}.</p>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="head"><h2>{make} service and repair.</h2></div>
<div class="rows">{"".join(f"<div><h3>{a}</h3><p>{b}</p></div>" for a, b in rows)}
<div><h3>You approve first</h3><p>We send photos and a price for each item. Nothing is done until you approve it.</p></div></div>
</div></section>
{CLOSE}
'''
    page(fname, f"Independent {make} Repair in Las Vegas | Citea Motors",
         f"Independent {make} service in Las Vegas for the {models}: diagnostics, suspension, brakes, alignment, tires, 12V battery and A/C. Not affiliated with {make}.", body)

# ---------------------------------------------------------------- schedule
MAKES = "Acura Audi BMW Buick Cadillac Chevrolet Chrysler Dodge Fiat Ford Genesis GMC Honda Hyundai Infiniti Jaguar Jeep Kia Land_Rover Lexus Lincoln Lucid Mazda Mercedes-Benz Mini Mitsubishi Nissan Polestar Porsche Ram Rivian Subaru Tesla Toyota Volkswagen Volvo Other".split()
NEEDS = ["Diagnostics", "Check engine light or warning", "Brakes", "Suspension or steering", "A/C or heating", "Alignment or tires", "Maintenance or oil service", "Electrical", "Pre-purchase inspection", "Collision or body work", "Something else"]
schedule = f'''
<section class="hero simple" style="padding-bottom:40px"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Schedule a service.</h1>
<p class="lead">Tell us about your vehicle and what it needs. We'll text you to confirm the details.</p>
</div></div></section>
<section class="section" style="padding-top:0"><div class="wrap split top-align">
<div class="panel"><form class="form" data-kind="service">
<fieldset><legend>How would you like to start?</legend><div class="choice">
<label><input type="radio" name="handoff" value="I'll drop it off" checked><span><b>Drop it off</b>At 3274 Palm Parkway</span></label>
<label class="wg-pick" id="white-glove"><input type="radio" name="handoff" value="White glove offering: pickup and delivery"><span><b>White glove offering</b>We pick up and deliver to your door</span></label>
</div></fieldset>
<div id="pickupAddress"><label for="pa">Pickup address</label><input id="pa" name="pickup_address" autocomplete="street-address" placeholder="Street, city"></div>
<div class="two"><div><label for="sn">Name</label><input id="sn" name="name" autocomplete="name" required></div><div><label for="sp">Mobile phone</label><input id="sp" name="phone" type="tel" autocomplete="tel" required></div></div>
<div><label for="sv">Year, make and model</label><input id="sv" name="vehicle" autocomplete="off" placeholder="For example, 2019 Subaru WRX"></div>
<div><label for="sd">What does it need?</label><textarea id="sd" name="message" placeholder="Tell us what you'd like done, or what you're noticing"></textarea></div>
<div><label for="sdt">Preferred day and time</label><input id="sdt" name="preferred_time" autocomplete="off" placeholder="For example, Tuesday morning"></div>
<label class="agree"><input type="checkbox" name="agree_terms" value="Agreed to service terms and conditions" required><span>I agree to the <a href="service-terms.html" target="_blank" rel="noopener">terms and conditions</a></span></label>
<div data-consent></div><button class="btn" type="submit">Request service</button>
</form></div>
<div>
<h2 style="font-size:28px">What happens next</h2>
<div class="rows" style="margin-top:24px">
<div><h3>We confirm</h3><p>We text you to confirm the day and time.</p></div>
<div><h3>We inspect</h3><p>You get photos, findings and a price for each item.</p></div>
<div><h3>You decide</h3><p>Nothing is done without your approval.</p></div>
</div>
<table class="hours">{HOURS_ROWS}</table>
<p>Prefer to talk? Call or text {PHONE}.</p>
</div>
</div></section>
'''
page("schedule.html", "Schedule a Service | Citea Motors, Las Vegas",
     "Schedule service or repair at Citea Motors in Las Vegas: drop off, or choose the white glove offering with pickup and delivery.", schedule)

# ---------------------------------------------------------------- about
about = f'''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Serious about<br>service.</h1>
<p class="lead">Citea Motors is a Las Vegas service and repair company. We work on most makes, service Teslas, and make the parts that can't be bought.</p>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="rows">
<div><h3>How we work</h3><p>Every repair starts with an inspection, photos of what we find, and an estimate you approve on your phone before we touch anything.</p></div>
<div><h3>How we're different</h3><p>We pick up and deliver, keep you updated with photos and video, and return every vehicle clean. You deal with one shop from start to finish.</p></div>
<div><h3>Our tools</h3><p>Factory-level diagnostics, CAD modeling and 3D printing in our shop, and our own software to keep every job documented and on schedule.</p></div>
<div><h3>Our team</h3><p>Technicians and car people who like solving hard problems, from a check engine light to a fully built performance car. A good place to work comes first here.</p></div>
</div>
</div></section>
{VISIT}
'''
page("about.html", "About Citea Motors | Las Vegas Auto Repair",
     "Citea Motors is a Las Vegas service and repair company: pickup and delivery, photo updates, Tesla service and in-house fabrication.", about)

# ---------------------------------------------------------------- careers
careers = f'''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Work with us.</h1>
<p class="lead">We're a growing Las Vegas shop that repairs cars and works on Teslas. We're hiring, and the first thing we care about is a good place to work.</p>
</div></div></section>
<section class="section" style="padding-top:0"><div class="wrap split top-align">
<div class="panel"><h2 style="font-size:28px;margin-bottom:8px">Apply</h2><p class="muted">Takes about two minutes. A manager reads every application and we usually call within a day or two.</p>
<form class="form" data-kind="job_application">
<div class="two"><div><label for="cn">Name</label><input id="cn" name="name" autocomplete="name" required></div><div><label for="cp">Phone</label><input id="cp" name="phone" type="tel" autocomplete="tel" required></div></div>
<div><label for="ce">Email (optional)</label><input id="ce" name="email" type="email" autocomplete="email"></div>
<div class="two"><div><label for="cpos">Position</label><select id="cpos" name="position"><option value="">Select</option><option>Automotive technician</option><option>Tesla / EV technician</option><option>Lube, tire and quick-service technician</option><option>Service advisor / front desk</option><option>Detailer / shop helper</option><option>Something else</option></select></div>
<div><label for="cy">Years of experience</label><select id="cy" name="experience"><option value="">Select</option><option>None yet, eager to learn</option><option>Under 1 year</option><option>1 to 3 years</option><option>3 to 5 years</option><option>5 to 10 years</option><option>10+ years</option></select></div></div>
<div class="two"><div><label for="cc">Certifications (optional)</label><input id="cc" name="certifications" placeholder="ASE, EV, manufacturer"></div>
<div><label for="ct">Do you have your own tools?</label><select id="ct" name="tools"><option value="">Select</option><option>Yes, a full set</option><option>Some</option><option>No</option><option>Not needed for this role</option></select></div></div>
<div class="two"><div><label for="cs">When could you start?</label><select id="cs" name="start"><option value="">Select</option><option>Right away</option><option>Within 2 weeks</option><option>Within a month</option><option>Just looking</option></select></div>
<div><label for="cl">Resume or work link (optional)</label><input id="cl" name="resume_link" type="url" placeholder="https://"></div></div>
<div><label for="cm">Tell us about yourself</label><textarea id="cm" name="message"></textarea></div>
<div data-consent></div><button class="btn" type="submit">Send my application</button>
</form></div>
<div>
<div class="rows">
<div><h3>Who we're looking for</h3><p>Technicians who want steady, well-run work on domestic and import cars. Tesla and EV technicians, or people who want to learn. A service advisor who is good with customers. Helpers and detailers ready to grow with us.</p></div>
<div><h3>What it's like here</h3><p>A good work environment for our team members comes first. We're a modern shop with a clear process, good equipment and people who help each other. How you're paid (hourly, flat-rate or a mix) depends on the role, and we go over it with you up front.</p></div>
<div><h3>Prefer to talk?</h3><p>Call or text {PHONE}, or stop by in the morning at 3274 Palm Parkway.</p></div>
</div>
</div>
</div></section>
'''
page("careers.html", "Careers | Citea Motors, Las Vegas",
     "Join the Citea Motors team in Las Vegas: automotive and Tesla/EV technicians, service advisors and shop helpers.", careers)

# ---------------------------------------------------------------- contact
contact = f'''
<section class="hero simple" style="padding-bottom:40px"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Talk to us.</h1>
<p class="lead">Call, text or send a message.</p>
</div></div></section>
<section class="section" style="padding-top:0"><div class="wrap split top-align">
<div class="panel"><form class="form" data-kind="contact">
<div class="two"><div><label for="kn">Name</label><input id="kn" name="name" autocomplete="name" required></div><div><label for="kp">Phone</label><input id="kp" name="phone" type="tel" autocomplete="tel"></div></div>
<div><label for="ke">Email</label><input id="ke" name="email" type="email" autocomplete="email"></div>
<div><label for="ka">This is about</label><select id="ka" name="topic"><option>Repair or service</option><option>Tesla repair</option><option>Collision or body work</option><option>A repair you already have with us</option><option>Something else</option></select></div>
<div><label for="km">Message</label><textarea id="km" name="message" required></textarea></div>
<div data-consent></div><button class="btn" type="submit">Send message</button>
</form></div>
<div>
<h2 style="font-size:28px">Citea Motors</h2>
<p class="lead" style="margin-top:12px">3274 Palm Parkway<br>Las Vegas, NV 89104</p>
<div class="btns" style="margin:20px 0"><a class="btn" href="tel:+17029072107">Call (702) 907-2107</a><a class="btn line" href="sms:+17029072107">Text us</a></div>
<p><a href="mailto:service@citeamotors.com">service@citeamotors.com</a></p>
<table class="hours">{HOURS_ROWS}</table>
</div>
</div></section>
'''
shop = '''
<section class="shop-head"><div class="wrap">
<span class="bar" aria-hidden="true"></span>
<h1 class="shop-h">Vehicles we've cared for.</h1>
<p class="lead">We take pride in every vehicle we service and are committed to transparent repairs.</p>
<p class="shop-live"><span class="live-dot" aria-hidden="true"></span><span><b>Live from our shop.</b> This list comes straight from the work orders in our team portal and updates on its own as each car is picked up, so every vehicle here is one we actually worked on.</span></p>
<dl class="shop-stats"><div><dt>Vehicles serviced</dt><dd data-stat="cars">–</dd></div><div><dt>Makes</dt><dd data-stat="makes">–</dd></div><div><dt>Since</dt><dd data-stat="since">–</dd></div></dl>
</div></section>
<section class="shop-list"><div class="wrap">
<div class="shop-filters" role="group" aria-label="Filter by make"></div>
<div class="shop-jobs" role="group" aria-label="Filter by work"></div>
<p class="shop-count" aria-live="polite"></p>
<p class="shop-tip">Select a vehicle to see the type of work we performed.</p>
<div class="shop-rows"><p class="muted">Loading the list…</p></div>
<nav class="shop-pager" aria-label="Pages"></nav>
<dialog class="shop-glass" aria-labelledby="sgTitle"><div class="sg-card">
<button type="button" class="sg-x" aria-label="Close">&times;</button>
<p class="sg-meta"></p><h2 id="sgTitle" class="sg-h"></h2><p class="sg-sub">Type of work performed</p>
<ul class="sg-work"></ul>
<p class="sg-note">Descriptions show the kind of work each category covers, not a full repair record.</p>
<div class="sg-foot"><a class="btn" href="schedule.html">Schedule a service</a></div>
</div></dialog>
<div class="btns shop-cta"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></section>
'''
page("shop.html", "Vehicles We've Serviced | Citea Motors, Las Vegas", "Vehicles Citea Motors has serviced and repaired in Las Vegas: Tesla, Subaru, BMW, Porsche and more.", shop)

# ---------------------------------------------------------------- inventory (vehicles for sale)
# The cars come from the team portal's Vehicle inventory page (Supabase table listings). The deploy saves
# them to www_src/listings.json so they are in the page for search engines; site.js reads the live list
# when the page opens, so a car added, changed or marked sold in the portal shows right away.
try:
    _CARS = [c for c in json.load(open(os.path.join(_HERE, "www_src/listings.json"))) if isinstance(c, dict) and c.get("status") in ("for_sale", "pending")]
except (OSError, ValueError):
    _CARS = []
_CARS.sort(key=lambda c: (not c.get("featured"), c.get("sort") or 0))
def _car_key(c): return (re.sub(r"[^A-Za-z0-9]", "", c.get("vin") or "")[-6:] or str(c.get("id") or "")[:8]).lower()
def _car_name(c): return " ".join(str(x) for x in (c.get("year"), c.get("make"), c.get("model")) if x)
def _car_photo(c):
    ph = [u for u in (c.get("photos") or []) if isinstance(u, str) and u.startswith("https://") and '"' not in u and "<" not in u]
    return ph[0] if ph else ""
def _car_card(c):
    name, ph = _car_name(c), _car_photo(c)
    price = f'${int(c["price"]):,}' if c.get("price") else "Call for price"
    facts = [f'{int(c["miles"]):,} mi' if c.get("miles") else "", c.get("transmission") or "", c.get("drivetrain") or ""]
    img = f'<img src="{_esc(ph)}" alt="{_esc(name)}" loading="lazy" decoding="async" width="720" height="540" data-noedit>' if ph else '<span class="inv-noph">Photos coming soon</span>'
    pend = '<span class="inv-tag">Sale pending</span>' if c.get("status") == "pending" else ""
    return (f'<a class="inv-card" href="inventory.html?car={_esc(_car_key(c))}" data-car="{_esc(_car_key(c))}"><span class="inv-pic">{img}{pend}</span>'
            f'<span class="inv-body"><span class="inv-name">{_esc(name)}</span><span class="inv-trim">{_esc(c.get("trim") or "")}</span>'
            f'<span class="inv-price">{price}</span><span class="inv-facts">{_esc(" · ".join(x for x in facts if x))}</span></span></a>')
_INV_LD = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
    {"@type": "ListItem", "position": i + 1, "item": {"@type": "Car", "name": " ".join(x for x in (_car_name(c), c.get("trim") or "") if x), "url": f"https://citeamotors.com/inventory?car={_car_key(c)}",
        **({"image": _car_photo(c)} if _car_photo(c) else {}), **({"vehicleIdentificationNumber": c["vin"]} if c.get("vin") else {}),
        **({"mileageFromOdometer": {"@type": "QuantitativeValue", "value": c["miles"], "unitCode": "SMI"}} if c.get("miles") else {}),
        **({"offers": {"@type": "Offer", "price": c["price"], "priceCurrency": "USD", "availability": "https://schema.org/InStock"}} if c.get("price") else {})}}
    for i, c in enumerate(_CARS)]}
_INV_DATA = json.dumps(_CARS, separators=(",", ":")).replace("</", "<\\/")
inventory = f"""
<section class="shop-head"><div class="wrap">
<span class="bar" aria-hidden="true"></span>
<h1 class="shop-h">Inventory</h1>
<p class="lead">Vehicles for sale at Citea Motors. Every one is at our shop on Palm Parkway, where our technicians have been through it.</p>
</div></section>
<section class="inv-list"><div class="wrap">
<div class="shop-filters inv-filters" role="group" aria-label="Filter by make"></div>
<p class="shop-count inv-count" aria-live="polite">{len(_CARS)} vehicle{"" if len(_CARS) == 1 else "s"} for sale</p>
<div class="inv-grid">{"".join(_car_card(c) for c in _CARS) or '<p class="muted inv-empty">Nothing is listed right now. Call or text (702) 907-2107 to ask what is coming in.</p>'}</div>
<p class="inv-note">Prices do not include tax, title and registration. Call or text <a href="tel:+17029072107">(702) 907-2107</a> to see a vehicle in person.</p>
<script type="application/json" id="inv-data">{_INV_DATA}</script>
<script type="application/ld+json">{json.dumps(_INV_LD, separators=(",", ":")).replace("</", "<\\/")}</script>
<dialog class="inv-dlg" aria-labelledby="invTitle"><div class="inv-sheet">
<button type="button" class="sg-x inv-x" aria-label="Close">&times;</button>
<div class="inv-gal"><div class="inv-main"><img alt="" width="720" height="960" data-noedit><button type="button" class="inv-nav prev" aria-label="Previous photo">&#8249;</button><button type="button" class="inv-nav next" aria-label="Next photo">&#8250;</button><span class="inv-n"></span></div><div class="inv-thumbs"></div></div>
<div class="inv-info">
<p class="sg-meta inv-status"></p><h2 id="invTitle" class="sg-h"></h2><p class="inv-dtrim"></p><p class="inv-dprice"></p>
<dl class="inv-specs"></dl>
<div class="btns inv-act"><a class="btn" href="tel:+17029072107">Call (702) 907-2107</a><a class="btn line" href="sms:+17029072107">Text us</a></div>
<div class="inv-desc"></div>
<h3 class="inv-askh">Ask about this vehicle</h3>
<div class="inv-ask"></div>
</div>
</div></dialog>
<template id="inv-form"><form class="form" data-kind="availability">
<input type="hidden" name="vehicle">
<div class="two"><div><label for="iv-name">Name</label><input id="iv-name" name="name" autocomplete="name" required></div><div><label for="iv-phone">Mobile number</label><input id="iv-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel"></div></div>
<div><label for="iv-email">Email (optional)</label><input id="iv-email" name="email" type="email" autocomplete="email"></div>
<div><label for="iv-msg">Message</label><textarea id="iv-msg" name="message" rows="3">Is this vehicle still available? I'd like to come see it.</textarea></div>
<div data-consent></div>
<button class="btn" type="submit">Send</button>
</form></template>
</div></section>
"""
page("inventory.html", "Inventory: Vehicles for Sale | Citea Motors, Las Vegas", "Vehicles for sale at Citea Motors, 3274 Palm Parkway, Las Vegas. See photos, price and mileage, then call or text (702) 907-2107.", inventory)

page("contact.html", "Contact Citea Motors | Las Vegas", "Call, text or message Citea Motors at 3274 Palm Parkway, Las Vegas, NV 89104. (702) 907-2107.", contact)

# ---------------------------------------------------------------- legal + 404
def legal(fname, title, desc):
    h1, body = open(os.path.join(os.path.dirname(W), "www_src", fname[:-5] + ".body")).read().split("\n@@@\n")
    body = re.sub(r'<h2([^>]*)>(\d+)\.\s*', lambda m: f'<h2{m.group(1)}><span class="lg-n">{int(m.group(2)):02d}</span>', body)
    page(fname, title, desc, f'<section class="section"><div class="wrap prose"><div class="bar"></div><h1 class="display" style="font-size:clamp(36px,5vw,56px)">{h1}</h1>{body}</div></section>')
legal("service-terms.html", "Service Terms and Conditions | Citea Motors", "Repair, diagnostic, collision and storage terms, plus website terms and privacy, for Citea Motors, Las Vegas, NV.")
# the website terms now live inside the service terms page; keep the old address working
open(os.path.join(W, "terms.html"), "w").write('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Terms and Conditions | Citea Motors</title><meta name="robots" content="noindex"><link rel="canonical" href="service-terms.html#website"><meta http-equiv="refresh" content="0; url=service-terms.html#website"></head><body><p>Our website terms and privacy are now part of our <a href="service-terms.html#website">terms and conditions</a>.</p></body></html>')

page("404.html", "Page not found | Citea Motors", "This page has moved. Find service, Tesla repair and pickup at Citea Motors, Las Vegas.", '''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">This page<br>has moved.</h1>
<p class="lead">Here's where to go instead.</p>
<div class="btns"><a class="btn" href="index.html">Home</a><a class="btn line" href="inventory.html">Inventory</a><a class="btn line" href="schedule.html">Schedule a service</a><a class="btn line" href="contact.html">Contact</a></div>
</div></div></section>''')

for old in ("cars.html", "car.html", "sell-or-trade.html"):
    p = os.path.join(W, old)
    if os.path.exists(p): os.remove(p)
print("built")
