#!/usr/bin/env python3
"""Builds site/glass-demo/: the practice copy of the team portal (made-up sample data, nothing saved)
with the Liquid Glass theme (tools/glass-demo/glass.css, glass.js). Glass starts on; Settings > Appearance
has the switch to turn it off and on. A design preview only; the live portal is unchanged.
Run from the repo root after tools/practice/build_practice.py:
  python3 tools/glass-demo/build.py"""
import os, shutil, re
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC=os.path.join(ROOT,"site","practice"); OUT=os.path.join(ROOT,"site","glass-demo"); HERE=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(SRC,"index.html"),encoding="utf-8").read()
s=s.replace('<script src="practice-coach.js"></script>\n','')
for q in ('"',"'","`"): s=s.replace(q+"citeap-",q+"citealg-")
i=s.find("</head>"); s=s[:i]+'<link rel="stylesheet" href="glass.css">\n<script src="glass.js"></script>\n'+s[i:]
s=re.sub(r"<title>.*?</title>","<title>Liquid Glass demo – Citea Motors team portal</title>",s,count=1,flags=re.S)
os.makedirs(OUT,exist_ok=True)
open(os.path.join(OUT,"index.html"),"w",encoding="utf-8").write(s)
for f in os.listdir(SRC):
    p=os.path.join(SRC,f)
    if f in ("index.html","practice-coach.js") or not os.path.isfile(p): continue
    shutil.copy(p,os.path.join(OUT,f))
for f in ("glass.css","glass.js"): shutil.copy(os.path.join(HERE,f),os.path.join(OUT,f))
print("glass demo built:",OUT)
