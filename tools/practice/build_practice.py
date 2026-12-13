#!/usr/bin/env python3
"""Builds site/practice/: the real team portal screens running on made-up sample data inside the browser
(tools/practice/practice-mock.js), with a coach panel (practice-coach.js) for front desk training.
It never talks to the real Citea Motors database, never texts and never charges a card.
Run from the repo root: python3 tools/practice/build_practice.py"""
import json, re, shutil, datetime, os, random, uuid

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "site", "index.html")
OUT = os.path.join(ROOT, "site", "practice")
HERE = os.path.dirname(os.path.abspath(__file__))
random.seed(7)
today = datetime.date.today()
now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None).replace(microsecond=0)
iso = lambda d: d.isoformat() + "Z" if isinstance(d, datetime.datetime) else d.isoformat()
day = lambda n: (today + datetime.timedelta(days=n)).isoformat()
ms = lambda dt: int(dt.replace(tzinfo=datetime.timezone.utc).timestamp() * 1000)
U = lambda: str(uuid.uuid4())

# ---------- people (all made up) ----------
MGR, TECH, ALEX, SAM, CHRIS, TONY = "p-kean", "p-kevin", "p-alex", "p-sam", "p-chris", "p-tony"
profiles = [
    dict(id=MGR, name="Kean", login="kean", role="gm", role_id="manager", active=True),
    dict(id=TONY, name="Tony", login="tony", role="gm", role_id="frontdesk", active=True),
    dict(id=TECH, name="Kevin", login="kevin", role="gm", role_id="frontdesk", active=True),
    dict(id=ALEX, name="Alex", login="alex", role="tech", role_id="tech", active=True),
    dict(id=CHRIS, name="Chris", login="chris", role="tech", role_id="tech", active=True),
]
for p in profiles:
    p.update(must_change=False, failed_attempts=0, locked_until=None, created_at=iso(now - datetime.timedelta(days=60)))
team_pins = [dict(user_id=u, pin="practice") for u in (MGR, TONY, TECH, ALEX, CHRIS)]
team_roles = [
    dict(id="owner", name="Owner", access="owner", perms={"cars": False}, is_system=True, sort=1),
    dict(id="manager", name="Manager", access="gm", perms={"cars": False}, is_system=False, sort=2),
    dict(id="tech", name="Technician", access="tech", perms={"cars": "repair", "pages": {"jobs": True, "clock": True, "training": True}}, is_system=False, sort=3),
    dict(id="frontdesk", name="Lead Tech / Front Desk", access="gm", is_system=False, sort=3, perms={"cars": "repair", "qbo": False, "delete": False, "costs": False, "textphone": False,
         "pages": {"jobs": True, "wip": True, "calendar": True, "board": True, "customers": True, "clock": True, "training": True, "parts": False, "inventory": False, "reports": False,
                   "forsale": False, "leads": False, "team": False, "timesheets": False, "settings": False, "logins": False}}),
]
shop_settings = [dict(id=1, rate_std=179, rate_tesla=199, tax=0.08375, open_time="07:00", close_time="17:00", pay_url="", zelle_to="(555) 010-0000",
                      snap_url=None, affirm_url=None, card_fee_pct=0, cash_discount_pct=0, square_app_id="sq0idp-practice",
                      body_rates={"body": 65, "refinish": 65, "frame": 85, "mech": 179, "materials": 42})]

# ---------- customers and vehicles (made up; 555 numbers) ----------
C = [("Jamie Carter", "(555) 201-4410", "jamie.carter@example.com"), ("Morgan Diaz", "(555) 201-7783", "morgan.diaz@example.com"),
     ("Taylor Brooks", "(555) 201-3392", ""), ("Riley Nguyen", "(555) 201-9024", "riley.n@example.com"),
     ("Jordan Patel", "(555) 201-5567", ""), ("Casey Kim", "(555) 201-6638", "casey.kim@example.com"),
     ("Avery Johnson", "(555) 201-2281", ""), ("Drew Martinez", "(555) 201-8156", "drew.m@example.com")]
V = [("2021", "Tesla", "Model 3", "5YJ3E1EA1MF000101", "38,412"), ("2016", "Subaru", "WRX STI", "JF1VA2M60G9800102", "91,207"),
     ("2018", "Honda", "Accord", "1HGCV1F30JA000103", "64,980"), ("2019", "Toyota", "Tacoma", "3TMCZ5AN0KM000104", "72,115"),
     ("2017", "BMW", "340i", "WBA8B3G50HN000105", "58,640"), ("2020", "Ford", "F-150", "1FTEW1E50LF000106", "81,333"),
     ("2015", "Mitsubishi", "Lancer Evolution", "JA32W8FV5FU000107", "77,902"), ("2022", "Tesla", "Model Y", "7SAYGDEE0NF000108", "21,456")]
customers, vehicles = [], []
for i, (n, ph, em) in enumerate(C):
    cid, vid = f"dc{i+1}", f"dv{i+1}"
    customers.append(dict(id=cid, name=n, phone=ph, email=em, notes="", extra={}, is_sample=True, created_at=iso(now - datetime.timedelta(days=40 - i))))
    y, mk, md, vin, mi = V[i]
    vehicles.append(dict(id=vid, customer_id=cid, year=y, make=mk, model=md, vin=vin, engine="", mileage=mi, plate=f"DEMO{i+1:02d}", photo=None, extra={}, is_sample=True, created_at=iso(now - datetime.timedelta(days=40 - i))))

# ---------- work orders ----------
def wo(n, ci, title, status, labor, parts, assignee, d=0, done_hrs=None, prio="normal", notes=""):
    c, v = customers[ci], vehicles[ci]
    row = dict(id=U(), number=n, date=day(d), title=title, status=status, customer_id=c["id"], vehicle_id=v["id"], year=v["year"], make=v["make"], model=v["model"],
               vin=v["vin"], mileage=v["mileage"], engine="", plate=v["plate"], labor=labor, parts=parts, rate=199 if v["make"] == "Tesla" else 179,
               worksheet="", promised="", assignee=assignee, priority=prio, notes=notes, done=status in ("completed", "picked_up"),
               completed_at=ms(now - datetime.timedelta(hours=done_hrs)) if done_hrs is not None else None, extra={}, is_sample=True, techs=[],
               created_at=iso(now - datetime.timedelta(days=-d + 1)), updated_at=iso(now))
    return row
P = lambda desc, qty, price: dict(lid=U()[:10], desc=desc, qty=qty, price=price, partId=None)
work_orders = [
    wo(1001, 0, "A/C not blowing cold", "estimate", [["Diagnose A/C system", 1.0], ["Replace A/C compressor", 4.0]], [P("A/C compressor", 1, 1095.00)], None, 0, notes="Customer says it started last week."),
    wo(1002, 1, "Front brakes and rotors", "approved", [["Front brake pads and rotors", 1.8]], [P("Front brake pads", 1, 139.99), P("Front rotors (pair)", 1, 248.00)], TECH, 0),
    wo(1003, 2, "Check engine light, misfire", "in_progress", [["Diagnose check engine light", 1.0], ["Replace ignition coil cyl 3", 0.5]], [P("Ignition coil", 1, 89.50)], TECH, 0, prio="high"),
    wo(1004, 3, "Oil service and tire rotation", "waiting_parts", [["Oil and filter change", 0.5], ["Rotate tires", 0.4]], [P("Synthetic oil 0W-20 (6 qt)", 1, 54.00), P("Oil filter", 1, 14.50)], ALEX, 0),
    wo(1005, 4, "Clunk over bumps", "estimate", [["Inspect front suspension", 0.8], ["Replace front lower control arms", 2.6]], [P("Front lower control arm", 2, 186.00)], None, 0),
    wo(1006, 5, "Alignment", "completed", [["Four-wheel alignment", 1.0]], [], CHRIS, -1, done_hrs=20),
    wo(1007, 6, "Clutch slipping", "picked_up", [["Replace clutch and flywheel", 7.5]], [P("Clutch kit", 1, 689.00), P("Flywheel", 1, 412.00)], ALEX, -4, done_hrs=80),
    wo(1008, 7, "Suspension noise, 12V battery", "approved", [["Diagnose suspension noise", 1.0], ["Replace 12V battery", 0.6]], [P("12V battery", 1, 165.00)], CHRIS, 0),
]
def total(w):
    lab = sum(float(l[1]) * w["rate"] for l in w["labor"]); pt = sum(p["qty"] * p["price"] for p in w["parts"])
    return round(lab + pt + round(pt * 0.08375, 2), 2)
payments = [dict(id=U(), wo_id=w["id"], amount=total(w), fee=0, discount=0, method=m, kind="payment", note=None, received_by=MGR, created_at=iso(now - datetime.timedelta(hours=h)), voided_at=None)
            for w, m, h in [(work_orders[5], "credit", 19), (work_orders[6], "zelle", 79)]]
appointments = [dict(id=U(), date=day(1), start="08:00", mins=60, customer_id=customers[1]["id"], vehicle_id=vehicles[1]["id"], vehicle="2016 Subaru WRX STI", concern="Pick up after brakes", tech=None, type="pickup", status="scheduled", notes="", wo_id=None, extra={}, is_sample=True),
                dict(id=U(), date=day(2), start="09:30", mins=90, customer_id=customers[4]["id"], vehicle_id=vehicles[4]["id"], vehicle="2017 BMW 340i", concern="Clunk over bumps", tech=None, type="dropoff", status="scheduled", notes="", wo_id=None, extra={}, is_sample=True)]
start = datetime.datetime.combine(today, datetime.time(14, 5))
clock_in = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None).replace(second=0, microsecond=0) - datetime.timedelta(hours=3)
punches = [dict(id=U(), user_id=u, in_ms=ms(clock_in - datetime.timedelta(minutes=k)), out_ms=None, geo=None) for u, k in [(ALEX, 0), (CHRIS, 12)]]

# ---------- website: cars for sale and leads (made up, no photos) ----------
listings = [dict(id=U(), status="for_sale", year=2018, make="Subaru", model="WRX", trim="Premium", body="Sedan", price=17900, miles=68210, vin="JF1VA1C60J9800201", stock="D201",
                 engine="2.0L H4 Turbo 268hp", transmission="6-Speed Manual", drivetrain="All Wheel Drive", ext_color="Crystal White Pearl", int_color="Black", fuel="Gasoline", mpg="21 City - 27 Hwy",
                 description="Demo listing. Clean title, one owner, new tires.\n- Apple CarPlay\n- Heated seats\n- Backup camera", photos=[], featured=True, sort=0, created_at=iso(now), updated_at=iso(now)),
            dict(id=U(), status="draft", year=2015, make="Honda", model="Civic", trim="Si", body="Coupe", price=13500, miles=99402, vin="2HGFG4A56FH000202", stock="D202",
                 engine="2.4L I4 205hp", transmission="6-Speed Manual", drivetrain="Front Wheel Drive", ext_color="Rallye Red", int_color="Black", fuel="Gasoline", mpg="22 City - 31 Hwy",
                 description="Demo draft listing. Add photos and set it to For sale.", photos=[], featured=False, sort=1, created_at=iso(now), updated_at=iso(now))]
leads = [dict(id=1, kind="availability", name="Pat Gomez", phone="(555) 301-1122", email="", message="Is the WRX still available? Can I see it Saturday?", data={"vehicle": "2018 Subaru WRX Premium", "has_trade_in": "yes"}, listing_id=listings[0]["id"], status="new", created_at=iso(now - datetime.timedelta(hours=3))),
         dict(id=2, kind="service", name="Lee Turner", phone="(555) 301-4455", email="lee@example.com", message="Squeal when braking.", data={"services": "Brakes", "year": "2019", "make": "Toyota", "model": "Camry"}, listing_id=None, status="new", created_at=iso(now - datetime.timedelta(hours=26)))]

body_jobs, body_parts = [], []

inventory = [dict(id=f"di{i}", part_no=pn, description=d, location=loc, vendor=ven, qty=q, min=m, price=pr, extra={}, is_sample=True) for i, (pn, d, loc, ven, q, m, pr) in enumerate([
    ("FL-500S", "Oil filter", "A1", "Parts store", 14, 6, 9.99), ("5W30-5QT", "Synthetic oil 5W-30 (5 qt)", "A2", "Parts store", 8, 4, 38.00),
    ("BP-1001", "Front brake pads", "B1", "Parts store", 3, 2, 89.99), ("WB-22", "Wiper blade 22 in", "C3", "Parts store", 10, 4, 19.99),
    ("CAB-01", "Cabin air filter", "C1", "Parts store", 2, 3, 24.99)])]
videos = [dict(id=f"dvid{i}", title=t, url=u, required=r, created_at=iso(now)) for i, (t, u, r) in enumerate([
    ("Welcome to the shop (demo)", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", True)])]

# parts manager sample data: one ready to order, one on the way, one still looking, one shop request
_w2, _w3, _w4 = work_orders[1], work_orders[2], work_orders[3]
def PR(descr, status, w=None, lid=None, kind="car", reason="not_ordered", source="auto", **kw):
    return dict(dict(id=U(), source=source, kind=kind, reason=reason, wo_id=w["id"] if w else None, part_lid=lid, descr=descr, qty=1, vehicle=None, vin=None, why=None, urgency="today" if reason == "not_ordered" else "week",
                link=None, photo=None, part_no=None, pref_supplier=None, price_ceiling=None, status=status, status_note=None, chosen_option=None, order_id=None, requested_by=None, requested_name="Parts manager",
                portal_ok_by=None, portal_ok_name=None, portal_ok_at=None, arrived_by=None, arrived_at=None, is_sample=True, created_at=iso(now), updated_at=iso(now)), **kw)
_ord = dict(id=U(), supplier="O'Reilly Auto Parts", order_no="PRACTICE-1001", total=41.20, promised=day(0), tracking=None, status="ordered", approved_by_name="Kean", approved_via="chat", approved_at=iso(now), note=None, created_at=iso(now), updated_at=iso(now))
parts_requests = [
    PR("Front brake pads", "ready", _w2, _w2["parts"][0]["lid"]),
    PR("Ignition coil", "new", _w3, _w3["parts"][0]["lid"]),
    PR("Oil filter", "ordered", _w4, _w4["parts"][1]["lid"], order_id=_ord["id"], status_note="Ordered at O'Reilly Auto Parts #PRACTICE-1001, approved by Kean"),
    PR("Shop towels (case)", "new", None, None, kind="shop", reason="manual", source="manual", requested_by=ALEX, requested_name="Alex", why="We are almost out", urgency="week"),
]
_r = parts_requests[0]["id"]
parts_options = [
    dict(id=U(), request_id=_r, rank=1, supplier="O'Reilly Auto Parts", part_no="BC1210", brand="Bosch QuietCast", descr="Front ceramic brake pads", cost=62.99, core=0, shipping=0, arrival="today by 2pm", arrival_date=day(0), link="https://www.oreillyauto.com/", note="Mid-grade ceramic, in stock locally", found_at=iso(now)),
    dict(id=U(), request_id=_r, rank=2, supplier="RockAuto", part_no="17D1210CH", brand="ACDelco Gold", descr="Front ceramic brake pads", cost=48.79, core=0, shipping=9.99, arrival="Thursday", arrival_date=day(3), link="https://www.rockauto.com/", note="Cheaper, but 3 days out", found_at=iso(now)),
]
seed = {"__v": now.strftime("%Y%m%d%H%M%S"), "profiles": profiles, "team_pins": team_pins, "team_roles": team_roles, "shop_settings": shop_settings,
        "customers": customers, "vehicles": vehicles, "work_orders": work_orders, "payments": payments, "appointments": appointments, "punches": punches,
        "listings": listings, "leads": leads, "body_jobs": body_jobs, "body_parts": body_parts, "body_photos": [], "body_time": [], "body_events": [],
        "inventory": inventory, "videos": [dict(id="fd-training-video", title="Front Desk training (video)", description="Walk-through of the team portal for the front desk: intake, approvals, work orders, sending to technicians and pickup.", url="training-videos/front-desk-training.mp4", required=True, released_at=None, extra={}), dict(id="fd-training-practice", title="Front Desk practice (interactive)", description="Practice the front desk on made-up customers. The coach checks each step.", url="https://teams.citeamotors.com/practice/", required=True, released_at=None, extra={})], "job_time": [], "video_views": [], "estimate_requests": [], "worksheets": [], "customer_links": [],
        "wo_costs": [], "parts_requests": parts_requests, "parts_options": parts_options, "parts_orders": [_ord], "parts_events": [], "part_costs": [], "car_deals": [], "team_info": [], "team_pay": [], "punch_edits": [], "qbo_links": [], "tech_skills": [], "dispatch_queue": [], "team_messages": [], "team_message_marks": [], "wo_drafts": [], "inventory_categories": []}

# ---------- build the page ----------
s = open(SRC, encoding="utf-8").read()
def rep(a, b):
    global s
    assert s.count(a) >= 1, a[:60]
    s = s.replace(a, b, 1)
SUPA = re.search(r'<script src="https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js[^"]*"></script>', s).group(0)
rep(SUPA, '<meta name="robots" content="noindex">\n<script>window.__DEMO_SEED__=' + json.dumps(seed, separators=(",", ":")).replace("</", "<\\/") + ';</script>\n'
    '<script src="practice-mock.js"></script>\n' + SUPA +
    '\n<script>(function(){var o=window.supabase.createClient;window.supabase.createClient=function(){return window.__citeaDemoPatchClient(o.apply(this,arguments));};})();</script>')
# everything this copy keeps in the browser gets its own names, so it can never mix with the real portal on the same site
for q in ('"', "`", "'"):
    s = s.replace(q + "citea-", q + "citeap-")
assert '"citeap-team-auth"' in s and '"citeap-upload-queue"' in s and '"citea-' not in s
rep("if(android){ location.href=`intent:smsto:", "if(window.__practiceGv){ window.__practiceGv(); } else if(android){ location.href=`intent:smsto:")
s = re.sub(r"<title>[^<]*</title>", "<title>Citea Motors Team Portal (Practice)</title>", s, count=1)
i = s.rfind("</body>"); s = s[:i] + '<script src="practice-coach.js"></script>\n' + s[i:]
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(s)
for f in ("practice-mock.js", "practice-coach.js"): shutil.copy(os.path.join(HERE, f), os.path.join(OUT, f))
for f in ("favicon.ico", "favicon.svg", "apple-touch-icon.png", "logo-dark.svg"):
    if os.path.exists(os.path.join(ROOT, "site", f)): shutil.copy(os.path.join(ROOT, "site", f), os.path.join(OUT, f))
print("practice built:", os.path.join(OUT, "index.html"), len(s), "bytes")
