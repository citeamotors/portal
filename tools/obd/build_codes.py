#!/usr/bin/env python3
"""Builds site/m/obd/codes.json: plain descriptions for the generic OBD2 codes.
Input: dtcData.json from react-native-obd2-reader 1.0.0 (Apache-2.0), plus our own corrections below.
Only standard P0, P2 and U0 codes are kept. Everything else means something different on each brand,
so the scanner tells the team to look those up instead of guessing.
Usage: python3 tools/obd/build_codes.py path/to/dtcData.json"""
import collections, json, os, re, sys
d = json.load(open(sys.argv[1]))
d = {k: v.strip() for k, v in d.items() if re.match(r"^(P0|P2|U0)[0-9A-F]{3}$", k) and v.strip()}
B = {}
def bank(a, b, t): B[a] = t + " (Bank 1)"; B[b] = t + " (Bank 2)"
def sens(code, b, s, t): B[code] = f"{t} (Bank {b} Sensor {s})"
bank("P0171", "P0174", "System too lean"); bank("P0172", "P0175", "System too rich"); bank("P0170", "P0173", "Fuel trim malfunction")
bank("P0420", "P0430", "Catalyst system efficiency below threshold")
bank("P2187", "P2189", "System too lean at idle"); bank("P2188", "P2190", "System too rich at idle")
bank("P2096", "P2098", "Post-catalyst fuel trim too lean"); bank("P2097", "P2099", "Post-catalyst fuel trim too rich")
bank("P0010", "P0020", "Intake camshaft position actuator circuit"); bank("P0011", "P0021", "Intake camshaft timing over-advanced or system performance")
bank("P0012", "P0022", "Intake camshaft timing over-retarded"); bank("P0013", "P0023", "Exhaust camshaft position actuator circuit")
bank("P0014", "P0024", "Exhaust camshaft timing over-advanced or system performance"); bank("P0015", "P0025", "Exhaust camshaft timing over-retarded")
bank("P0016", "P0018", "Crankshaft and intake camshaft position don't correlate"); bank("P0017", "P0019", "Crankshaft and exhaust camshaft position don't correlate")
for base, t in ((130, "O2 sensor circuit"), (131, "O2 sensor circuit low voltage"), (132, "O2 sensor circuit high voltage"), (133, "O2 sensor slow response"), (134, "O2 sensor no activity"), (135, "O2 sensor heater circuit")):
    for i, (b, s) in enumerate(((1, 1), (1, 2), (1, 3))): sens("P%04d" % (base + 6 * i), b, s, t)
for i, t in enumerate(("O2 sensor circuit", "O2 sensor circuit low voltage", "O2 sensor circuit high voltage", "O2 sensor slow response", "O2 sensor no activity", "O2 sensor heater circuit")):
    for j, s in enumerate((1, 2, 3)):
        sens("P%04d" % (150 + i + 6 * j), 2, s, t)
for b, s, c in ((1, 1, 30), (1, 2, 36), (2, 1, 50), (2, 2, 56)):
    for k, t in enumerate(("O2 sensor heater control circuit", "O2 sensor heater control circuit low", "O2 sensor heater control circuit high")): sens("P%04d" % (c + k), b, s, t)
for c, b, s in (("P2195", 1, 1), ("P2197", 2, 1), ("P2270", 1, 2), ("P2272", 2, 2)): sens(c, b, s, "O2 sensor signal stuck lean")
for c, b, s in (("P2196", 1, 1), ("P2198", 2, 1), ("P2271", 1, 2), ("P2273", 2, 2)): sens(c, b, s, "O2 sensor signal stuck rich")
d.update(B)
dup = collections.Counter(v.lower() for v in d.values())
out = {k: (v + " *" if dup[v.lower()] > 1 else v) for k, v in sorted(d.items())}   # * = more than one code shares this wording
p = os.path.join(os.path.dirname(__file__), "..", "..", "site", "m", "obd", "codes.json")
json.dump(out, open(p, "w"), separators=(",", ":"), ensure_ascii=False)
print(len(out), "codes,", sum(v.endswith(" *") for v in out.values()), "need the bank or sensor checked")
