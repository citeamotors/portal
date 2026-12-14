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
 "wash": '<path d="M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z"/>',
 "service": '<path d="M14.5 4a4.5 4.5 0 0 0-4.2 6.1L4 16.4 7.6 20l6.3-6.3A4.5 4.5 0 0 0 20 9.5l-2.8 2.8-3.5-3.5L16.5 6A4.5 4.5 0 0 0 14.5 4z"/>',
 "ev": '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
 "diag": '<path d="M3 4h18v12H3z"/><path d="M8 20h8M12 16v4"/><path d="M6 11h3l1.5-3 3 5 1.5-2H18"/>',
 "fab": '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
 "collision": '<path d="M3 3h18v18H3z"/><path d="M7.5 12.5l3 3 6-7"/>',
}
def ico(k, size=30): return f'<svg class="ico" width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg>'

NAV = [("auto-repair.html", "Service"), ("tesla-repair.html", "Tesla and EV"), ("index.html#how", "How it works"), ("about.html", "About"), ("careers.html", "Careers"), ("contact.html", "Contact")]

# Header menu: each item opens a panel of cards (photo, title, links) and a list of links on the right.
# Photos marked None show a placeholder tile until we have the right picture.
MEGA = [
    ("service", "Service", [
        ("assets/hero-sti/m/01.webp", "Maintenance", [("Learn", "auto-repair.html"), ("Book", "schedule.html")]),
        ("assets/hero-sti/m/60.webp", "Diagnostics and repair", [("Learn", "auto-repair.html"), ("Book", "schedule.html")]),
        ("assets/hero-sti/m/95.webp", "Engine and performance", [("Learn", "auto-repair.html"), ("Book", "schedule.html")]),
    ], [("What we've serviced", "shop.html"), ("How it works", "index.html#how"), ("Pickup and delivery", "schedule.html"), ("Service terms", "service-terms.html"), ("Contact", "contact.html")]),
    ("ev", "Tesla and EV", [
        (None, "Tesla repair", [("Learn", "tesla-repair.html"), ("Book", "schedule.html")]),
        (None, "Battery and charging", [("Learn", "tesla-repair.html"), ("Book", "schedule.html")]),
        (None, "Hybrid service", [("Learn", "tesla-repair.html"), ("Book", "schedule.html")]),
    ], [("Tesla and EV service", "tesla-repair.html"), ("How it works", "index.html#how"), ("Schedule pickup", "schedule.html")]),
    ("more", "More", [
        (None, "What we've serviced", [("See the vehicles", "shop.html")]),
        (None, "About Citea Motors", [("Learn", "about.html")]),
        (None, "Careers", [("Open roles", "careers.html")]),
    ], [("Contact", "contact.html"), ("How it works", "index.html#how"), ("Terms", "terms.html"), ("Service terms", "service-terms.html")]),
]

def mega_html():
    btns, panels, sheet = [], [], []
    for key, label, cards, links in MEGA:
        btns.append(f'<button class="nv" type="button" aria-expanded="false" aria-controls="mg-{key}">{label}</button>')
        cs = []
        for img, title, ls in cards:
            pic = f'<img src="{img}" alt="" loading="lazy" width="1000" height="563">' if img else '<span class="mg-ph" aria-hidden="true">Photo</span>'
            cs.append(f'<div class="mg-card">{pic}<h3>{title}</h3><p>' + "".join(f'<a href="{h}">{t}</a>' for t, h in ls) + '</p></div>')
        side = "".join(f'<a href="{h}">{t}</a>' for t, h in links)
        panels.append(f'<div class="mega" id="mg-{key}" hidden><div class="mg-cards">{"".join(cs)}</div><div class="mg-list">{side}</div></div>')
        seen, rows = set(), []
        for _, title, ls in cards:
            if ls[0][1] not in seen: seen.add(ls[0][1]); rows.append(f'<a href="{ls[0][1]}">{title}</a>')
        for t, h in links:
            if h not in seen: seen.add(h); rows.append(f'<a href="{h}">{t}</a>')
        sheet.append(f'<div class="ms-group"><p class="ms-h">{label}</p>{"".join(rows)}</div>')
    return "".join(btns), "".join(panels), "".join(sheet)


HOURS_ROWS = '<tr><td>Monday – Friday</td><td>7:00 AM – 5:00 PM</td></tr><tr><td>Saturday</td><td>By appointment</td></tr><tr><td>Sunday</td><td>By appointment</td></tr>'

LD = {"@context": "https://schema.org", "@type": "AutoRepair", "name": "Citea Motors", "url": "https://citeamotors.com/", "telephone": "+1-702-907-2107", "email": "service@citeamotors.com",
      "image": "https://teams.citeamotors.com/og.png", "slogan": "Your car, taken care of.",
      "address": {"@type": "PostalAddress", "streetAddress": "3274 Palm Parkway", "addressLocality": "Las Vegas", "addressRegion": "NV", "postalCode": "89104", "addressCountry": "US"},
      "openingHoursSpecification": [{"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "opens": "07:00", "closes": "17:00"}]}

_HERE = os.path.dirname(os.path.abspath(__file__))
def _ver(rel):
    return hashlib.md5(open(os.path.join(_HERE, "www", rel), "rb").read()).hexdigest()[:8]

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
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&display=swap" rel="stylesheet">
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
<div><h4>Visit</h4><p>3274 Palm Parkway<br>Las Vegas, NV 89104</p><p>Mon – Fri <span class="mono">7:00 AM – 5:00 PM</span><br>Sat &amp; Sun by appointment</p></div>
<div><h4>Contact</h4><ul><li><a href="tel:+17029072107">(702) 907-2107</a></li><li><a href="sms:+17029072107">Text us</a></li><li><a href="mailto:service@citeamotors.com">service@citeamotors.com</a></li></ul></div>
<div><h4>Company</h4><ul><li><a href="auto-repair.html">Service and repair</a></li><li><a href="tesla-repair.html">Tesla and EV</a></li><li><a href="about.html">About</a></li><li><a href="careers.html">Careers</a></li><li><a href="https://teams.citeamotors.com/">Team portal</a></li></ul></div>
</div>
<div class="legal"><span>© <span data-year>2026</span> Citea Motors LLC. Independent repair shop, not affiliated with Tesla, Inc. or any vehicle manufacturer.</span><span><a href="service-terms.html">Service terms</a> &nbsp;·&nbsp; <a href="terms.html">Terms and privacy</a></span></div>
</div></footer>
<nav class="mbar" aria-label="Quick actions"><a class="btn" href="schedule.html">Schedule a service</a><a class="mb-ic" href="tel:+17029072107" aria-label="Call Citea Motors at (702) 907-2107"><svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg></a><a class="mb-ic" href="sms:+17029072107" aria-label="Text Citea Motors at (702) 907-2107"><svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H9l-5 4v-4H3z"/><path d="M7 9h10M7 12.5h6"/></svg></a></nav>
<script src="assets/site.js?v={_ver("assets/site.js")}" defer></script>
</body>
</html>
'''
    open(os.path.join(W, fname), "w").write(html)

VISIT = f'''<section class="section" id="visit"><div class="wrap split">
<div><h2>3274 Palm Parkway</h2><p class="lead" style="margin-top:12px">Las Vegas, NV 89104. Or skip the trip and we'll come to you.</p>
<table class="hours">{HOURS_ROWS}</table>
<div class="btns"><a class="btn" href="tel:+17029072107">Call (702) 907-2107</a><a class="btn line" href="https://maps.google.com/?q=Citea+Motors,+3274+Palm+Parkway,+Las+Vegas,+NV+89104" target="_blank" rel="noopener">Directions</a></div></div>
<iframe class="map" loading="lazy" title="Map to Citea Motors" src="https://www.google.com/maps?q=3274+Palm+Parkway,+Las+Vegas,+NV+89104&amp;output=embed"></iframe>
</div></section>'''

CLOSE = '''<section class="section ink close"><div class="wrap">
<div><div class="bar"></div><h2 class="display">Hand us the keys.<br>We'll handle the rest.</h2></div>
<div><p class="lead">Tell us about your vehicle and when to come get it. We'll text you to confirm a time.</p><div class="btns" style="margin-top:24px"><a class="btn" href="schedule.html">Schedule pickup</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div></div>
</div></section>'''

# ---------------------------------------------------------------- home
BRAKE = '<svg viewBox="0 0 200 120" aria-hidden="true" fill="none" stroke="#111111" stroke-width="2"><circle cx="100" cy="60" r="46"/><circle cx="100" cy="60" r="16"/><circle cx="100" cy="60" r="30" stroke="#B9BBBF" stroke-dasharray="3 6"/><path d="M136 26 h34 v68 h-34" stroke-width="3"/><path d="M146 34 v52" stroke="#B9BBBF"/><path d="M60 104 h80" stroke="#B9BBBF"/><text x="60" y="117" font-family="JetBrains Mono, monospace" font-size="9" fill="#63666B" stroke="none">2 MM</text></svg>'

WG = {k: '<svg viewBox="7 7 34 34" width="48" height="48" fill="none" stroke="currentColor" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + v + '</svg>' for k, v in {
    "door": '<path d="M10 22 L24 11 L38 22"/><path d="M13 20 V37 H35 V20"/><path d="M21 37 V27 H27 V37"/><path d="M25.6 32.2 h.01"/>',
    "key": '<circle cx="16" cy="24" r="7"/><circle cx="16" cy="24" r="2.5"/><path d="M23 24 H39"/><path d="M34 24 V29"/><path d="M38 24 V27.5"/>',
    "lens": '<rect x="8" y="15" width="32" height="22" rx="2"/><path d="M18 15 L20.5 11 H27.5 L30 15"/><circle cx="24" cy="26" r="6.5"/><circle cx="24" cy="26" r="3" /><path d="M34.5 19.5 h.01"/>',
    "shine": '<path d="M22 9 C23 18 26 21 35 22 C26 23 23 26 22 35 C21 26 18 23 9 22 C18 21 21 18 22 9 Z"/><path d="M35 30 C35.4 33.4 36.6 34.6 40 35 C36.6 35.4 35.4 36.6 35 40 C34.6 36.6 33.4 35.4 30 35 C33.4 34.6 34.6 33.4 35 30 Z"/>',
}.items()}

AIRF = '<svg viewBox="0 0 200 120" aria-hidden="true" fill="none" stroke="#111111" stroke-width="2"><rect x="40" y="22" width="120" height="76"/><path d="M52 30 l8 60 l8 -60 l8 60 l8 -60 l8 60 l8 -60 l8 60 l8 -60 l8 60 l8 -60 l8 60" stroke="#B9BBBF"/><path d="M60 52 h24 M110 70 h28" stroke="#63666B" stroke-width="4" stroke-linecap="round" opacity=".55"/></svg>'
LINK = '<svg viewBox="0 0 200 120" aria-hidden="true" fill="none" stroke="#111111" stroke-width="2"><circle cx="54" cy="60" r="18"/><circle cx="146" cy="60" r="18"/><circle cx="54" cy="60" r="7" stroke="#B9BBBF"/><circle cx="146" cy="60" r="7" stroke="#B9BBBF" stroke-dasharray="3 4"/><path d="M72 54 h56 M72 66 h56"/><path d="M168 46 l10 -8 M168 74 l10 8" stroke="#B9BBBF"/></svg>'

home = f'''
<section class="hero-scroll" aria-label="Citea Motors">
<div class="hs-stage">
<div class="hs-media">
<img class="hs-still" src="assets/hero-sti/d/01.webp" srcset="assets/hero-sti/m/01.webp 1000w, assets/hero-sti/t/01.webp 1800w, assets/hero-sti/d/01.webp 2560w" sizes="100vw" alt="A white 2006 Subaru WRX STI with gold wheels in a white studio" width="2560" height="1440" fetchpriority="high">
<canvas class="hs-canvas" aria-hidden="true"></canvas>
</div>
<div class="hs-intro">
<p class="hp-kick">Las Vegas, Nevada</p>
<h1 class="hp-h">Your car, taken care of.</h1>
<div class="hp-btns"><a class="btn dark" href="schedule.html">Schedule a service</a><a class="btn line" href="shop.html">What we've serviced</a></div>
</div>
<div class="hs-end">
<i class="hs-bar" aria-hidden="true"></i>
<p class="hs-kicker">EJ257 · 2.5L turbo flat-four</p>
<h2>You see what we see.</h2>
<p>Every vehicle gets a full inspection with honest recommendations, no upsells.</p>
<div class="btns"><a class="btn light" href="schedule.html">Schedule a service</a><a class="btn line" href="shop.html">What we've serviced</a></div>
</div>
<div class="hs-prog" aria-hidden="true"><i></i></div>
</div>
</section>

<section class="section approve-demo"><div class="wrap">
<div>
<div class="bar"></div>
<h2 class="display">You approve what we repair.</h2>
<p class="lead">We go over your vehicle thoroughly, you get the findings, approve right from your phone, and watch the progress of your repair in real time.</p>
</div>
<figure class="update portal" aria-label="Example customer portal: an inspection report for John Doe" style="margin:0">
<div class="u-top"><b>Inspection report</b><span>Example · try it</span></div>
<div class="pt-cust"><div><b>John Doe</b><span>2006 Subaru WRX STI · 84,210 mi</span></div><span class="pt-ro">RO 10482</span></div>
<div class="pt-sum"><span><i class="sv r"></i>1 urgent</span><span><i class="sv y"></i>2 soon</span><span><i class="sv g"></i>5 good</span></div>
<ul class="pt-items">
<li class="pt-item" data-price="289"><div class="pt-ph">{BRAKE}</div><div class="pt-bd"><div class="pt-row"><p class="pt-name"><i class="sv r" title="Urgent"></i>Front brake pads</p><b class="pt-price">$289</b></div><div class="pt-meas">MEASURED 2 MM · REPLACE AT 3 MM</div><p class="pt-note">Almost worn through, which is the grinding you hear.</p><div class="pt-act"><button type="button" data-act="yes">Approve</button><button type="button" data-act="no">Decline</button></div></div></li>
<li class="pt-item" data-price="45"><div class="pt-ph">{AIRF}</div><div class="pt-bd"><div class="pt-row"><p class="pt-name"><i class="sv y" title="Soon"></i>Engine air filter</p><b class="pt-price">$45</b></div><div class="pt-meas">DIRTY · 30,000 MI SINCE LAST</div><p class="pt-note">Partly blocked, which cuts airflow to the turbo.</p><div class="pt-act"><button type="button" data-act="yes">Approve</button><button type="button" data-act="no">Decline</button></div></div></li>
<li class="pt-item" data-price="210"><div class="pt-ph">{LINK}</div><div class="pt-bd"><div class="pt-row"><p class="pt-name"><i class="sv y" title="Soon"></i>Rear sway bar end links</p><b class="pt-price">$210</b></div><div class="pt-meas">BUSHINGS WORN · PLAY FELT</div><p class="pt-note">The clunk you hear over bumps. Safe for now.</p><div class="pt-act"><button type="button" data-act="yes">Approve</button><button type="button" data-act="no">Decline</button></div></div></li>
</ul>
<details class="pt-good"><summary><i class="sv g"></i>5 items checked and good</summary><p>Tires · 12V battery · Coolant · Lights · Wipers</p></details>
<div class="pt-total"><span>Approved total <small>example prices</small></span><b data-total>$0</b></div>
<div class="pt-sign">
<div class="pt-sign-top"><span>Sign to approve</span><button type="button" class="pt-clear">Clear</button></div>
<canvas class="pt-pad" aria-label="Signature box: draw your signature, or type your name below"></canvas>
<input class="pt-type" type="text" autocomplete="off" placeholder="Or type your full name" aria-label="Or type your full name to sign">
</div>
<button type="button" class="pt-submit" disabled>Sign and approve</button>
<p class="pt-hint" aria-live="polite">Approve at least one item, then sign.</p>
<div class="pt-track" hidden>
<div class="pt-live"><i></i>Repair progress · live</div>
<ol>
<li>Approved and signed by John Doe</li>
<li>Parts ordered</li>
<li>In repair</li>
<li>Quality check and road test</li>
<li>Washed and ready for delivery</li>
</ol>
<button type="button" class="pt-reset">Start over</button>
</div>
<p class="pt-demo">Demo only. Nothing you enter is sent or saved.</p>
</figure>
</div></section>

<section class="section wg" id="how"><div class="wrap">
<div class="wg-head">
<p class="wg-kick">The Citea experience</p>
<h2 class="wg-h">The <em>white&nbsp;glove</em> offering.</h2>
<p class="wg-lead">Five steps, from your driveway and back again. Only one of them asks anything of you.</p>
</div>
<ol class="wg-steps">
<li><span class="wg-sn">I</span><h3>We collect it</h3><p>Choose a time. We arrive at your door, note your vehicle's condition and take it into our care.</p></li>
<li><span class="wg-sn">II</span><h3>We inspect it</h3><p>A meticulous inspection and road test, documented in photographs and video.</p></li>
<li class="you"><span class="wg-you">Your one step</span><span class="wg-sn">III</span><h3>You approve</h3><p>Your findings arrive on your phone, each with its price. Approve what you wish with a signature.</p></li>
<li><span class="wg-sn">IV</span><h3>We perform the work</h3><p>Only what you have approved. Should anything change, you will hear from us first.</p></li>
<li><span class="wg-sn">V</span><h3>We return it</h3><p>Quality checked, washed and delivered to you, with a complete record of the work.</p></li>
</ol>
<p class="wg-div"><span>Included with every visit</span></p>
<div class="wg-grid">
<div><span class="wg-ic">{WG["door"]}</span><h3>Collected and returned</h3><p>From your home or office and back again. A visit to the shop is never required.</p></div>
<div><span class="wg-ic">{WG["key"]}</span><h3>Uninterrupted mobility</h3><p>A loaner vehicle, or a ride arranged on your behalf, for as long as yours is in our care.</p></div>
<div><span class="wg-ic">{WG["lens"]}</span><h3>Documented in detail</h3><p>Photographs and video of every finding, each with its price, delivered to your phone.</p></div>
<div><span class="wg-ic">{WG["shine"]}</span><h3>Returned spotless</h3><p>Every vehicle is washed before it is returned to you.</p></div>
</div>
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
<div class="head"><h2>Built for the hard jobs.</h2><p class="lead">So the everyday ones are easy.</p></div>
<div class="caps">
<div>{ico("service")}<h3>Service and repair</h3><p>Maintenance, brakes, suspension, alignment, A/C, engine and drivetrain work on most makes.</p><a class="link more" href="auto-repair.html">Service and repair</a></div>
<div>{ico("ev")}<h3>Tesla and EV</h3><p>Independent service for Model 3, Y, S and X: diagnostics, A/C, suspension, brakes and electrical.</p><a class="link more" href="tesla-repair.html">Tesla and EV</a></div>
<div>{ico("diag")}<h3>Diagnostics and electrical</h3><p>Warning lights, noises and electrical faults. We find the cause before we replace a part.</p></div>
<div>{ico("fab")}<h3>Fabrication</h3><p>CAD modeling and 3D printing in our shop. When a part is discontinued or doesn't exist, we design and make it.</p></div>
<div>{ico("collision")}<h3>Collision, managed</h3><p>Body and paint through our partner collision shop. We coordinate the repair, and you deal only with us.</p></div>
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
 ("Collision, managed", "Body and paint through our partner collision shop. Send photos of the damage, and we coordinate the repair from start to finish."),
]
rows = "".join(f"<div><h3>{a}</h3><p>{b}</p></div>" for a, b in svc_rows)
service = f'''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Repair done right.<br>Explained plainly.</h1>
<p class="lead">We find the real problem, show you photos of what we found, and only do the work you approve.</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule pickup</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="head"><h2>What we work on.</h2></div>
<div class="rows">{rows}</div>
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
<p class="lead">Service for Model 3, Model Y, Model S and Model X in Las Vegas, without the wait.</p>
<div class="btns"><a class="btn" href="schedule.html">Schedule pickup</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
<p class="note">Independent repair shop. Not affiliated with Tesla, Inc.</p>
</div></div></section>
<section class="section paper"><div class="wrap">
<div class="head"><h2>Tesla service and repair.</h2></div>
<div class="rows">{"".join(f"<div><h3>{a}</h3><p>{b}</p></div>" for a, b in t_rows)}</div>
</div></section>
{CLOSE}
'''
page("tesla-repair.html", "Independent Tesla Repair in Las Vegas | Citea Motors",
     "Independent Tesla service in Las Vegas for Model 3, Y, S and X: diagnostics, A/C, suspension, brakes, electrical and pre-purchase inspections. Not affiliated with Tesla, Inc.", tesla)

# ---------------------------------------------------------------- schedule
MAKES = "Acura Audi BMW Buick Cadillac Chevrolet Chrysler Dodge Fiat Ford Genesis GMC Honda Hyundai Infiniti Jaguar Jeep Kia Land_Rover Lexus Lincoln Lucid Mazda Mercedes-Benz Mini Mitsubishi Nissan Polestar Porsche Ram Rivian Subaru Tesla Toyota Volkswagen Volvo Other".split()
NEEDS = ["Diagnostics", "Check engine light or warning", "Brakes", "Suspension or steering", "A/C or heating", "Alignment or tires", "Maintenance or oil service", "Electrical", "Pre-purchase inspection", "Collision or body work", "Something else"]
schedule = f'''
<section class="hero simple" style="padding-bottom:40px"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">Schedule pickup.</h1>
<p class="lead">Tell us about your vehicle and what it needs. We'll text you to confirm a time.</p>
</div></div></section>
<section class="section" style="padding-top:0"><div class="wrap split top-align">
<div class="panel"><form class="form" data-kind="service">
<fieldset><legend>How should we get your vehicle?</legend><div class="choice">
<label><input type="radio" name="handoff" value="Pickup from my home or work" checked><span><b>Pick it up</b>From your home or work</span></label>
<label><input type="radio" name="handoff" value="I'll drop it off"><span><b>I'll drop it off</b>At 3274 Palm Parkway</span></label>
</div></fieldset>
<div id="pickupAddress"><label for="pa">Pickup address</label><input id="pa" name="pickup_address" autocomplete="street-address" placeholder="Street, city"></div>
<div class="two"><div><label for="sn">Name</label><input id="sn" name="name" autocomplete="name" required></div><div><label for="sp">Mobile phone</label><input id="sp" name="phone" type="tel" autocomplete="tel" required></div></div>
<div><label for="se">Email (optional)</label><input id="se" name="email" type="email" autocomplete="email"></div>
<div class="two"><div><label for="sy">Year</label><input id="sy" name="year" inputmode="numeric" maxlength="4"></div><div><label for="sm">Make</label><select id="sm" name="make"><option value="">Select</option>{"".join(f"<option>{m.replace('_', ' ')}</option>" for m in MAKES)}</select></div></div>
<div class="two"><div><label for="smo">Model</label><input id="smo" name="model"></div><div><label for="smi">Mileage</label><input id="smi" name="mileage" inputmode="numeric"></div></div>
<fieldset><legend>What does it need?</legend><div class="checks">{"".join(f'<label><input type="checkbox" name="services" value="{n}"> {n}</label>' for n in NEEDS)}</div></fieldset>
<div><label for="sd">Tell us more</label><textarea id="sd" name="message" placeholder="Noises, warning lights, when it started"></textarea></div>
<div class="two"><div><label for="sdt">Preferred day</label><input id="sdt" name="preferred_day" type="date"></div><div><label for="stm">Time of day</label><select id="stm" name="preferred_time"><option value="">Any time</option><option>Early morning (7–9)</option><option>Late morning (9–12)</option><option>Afternoon (12–5)</option></select></div></div>
<div data-consent></div><button class="btn" type="submit">Request pickup</button>
</form></div>
<div>
<h2 style="font-size:28px">What happens next</h2>
<div class="rows" style="margin-top:24px">
<div><h3>We confirm</h3><p>We text you to confirm the time and the pickup address.</p></div>
<div><h3>We inspect</h3><p>You get photos, findings and a price for each item.</p></div>
<div><h3>You decide</h3><p>Nothing is done without your approval.</p></div>
</div>
<table class="hours">{HOURS_ROWS}</table>
<p>Prefer to talk? Call or text {PHONE}.</p>
</div>
</div></section>
'''
page("schedule.html", "Schedule Pickup | Citea Motors, Las Vegas",
     "Request a pickup or drop-off for service or repair at Citea Motors in Las Vegas. We text you to confirm a time.", schedule)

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
<dl class="shop-stats"><div><dt>Vehicles picked up</dt><dd data-stat="cars">–</dd></div><div><dt>Makes</dt><dd data-stat="makes">–</dd></div><div><dt>Since</dt><dd data-stat="since">–</dd></div></dl>
</div></section>
<section class="shop-list"><div class="wrap">
<div class="shop-filters" role="group" aria-label="Filter by make"></div>
<div class="shop-jobs" role="group" aria-label="Filter by work"></div>
<p class="shop-count" aria-live="polite"></p>
<div class="shop-rows"><p class="muted">Loading the list…</p></div>
<div class="btns shop-cta"><a class="btn" href="schedule.html">Schedule a service</a><a class="btn line" href="tel:+17029072107">Call (702) 907-2107</a></div>
</div></section>
'''
page("shop.html", "What We've Serviced | Citea Motors, Las Vegas", "Vehicles Citea Motors has serviced and repaired in Las Vegas: Tesla, Subaru, BMW, Porsche and more.", shop)

page("contact.html", "Contact Citea Motors | Las Vegas", "Call, text or message Citea Motors at 3274 Palm Parkway, Las Vegas, NV 89104. (702) 907-2107.", contact)

# ---------------------------------------------------------------- legal + 404
def legal(fname, title, desc):
    h1, body = open(os.path.join(os.path.dirname(W), "www_src", fname[:-5] + ".body")).read().split("\n@@@\n")
    page(fname, title, desc, f'<section class="section"><div class="wrap prose"><div class="bar"></div><h1 class="display" style="font-size:clamp(36px,5vw,56px)">{h1}</h1>{body}</div></section>')
legal("terms.html", "Terms and Privacy | Citea Motors", "Website terms of use and privacy for Citea Motors, Las Vegas, NV.")
legal("service-terms.html", "Service Terms and Conditions | Citea Motors", "Repair, diagnostic, collision and storage terms for Citea Motors, Las Vegas, NV.")

page("404.html", "Page not found | Citea Motors", "This page has moved. Find service, Tesla repair and pickup at Citea Motors, Las Vegas.", '''
<section class="hero simple"><div class="wrap"><div>
<div class="bar"></div><h1 class="display">This page<br>has moved.</h1>
<p class="lead">We no longer list cars for sale on this site. Here's where to go instead.</p>
<div class="btns"><a class="btn" href="index.html">Home</a><a class="btn line" href="schedule.html">Schedule pickup</a><a class="btn line" href="contact.html">Contact</a></div>
</div></div></section>''')

for old in ("cars.html", "car.html", "sell-or-trade.html"):
    p = os.path.join(W, old)
    if os.path.exists(p): os.remove(p)
print("built")
