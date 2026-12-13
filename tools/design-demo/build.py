#!/usr/bin/env python3
"""Builds site/design-demo/: the practice copy of the team portal (made-up sample data, nothing saved)
wearing a proposed 2026-brand skin and motion (tools/design-demo/skin.css, motion.js). A design preview only;
the live portal is unchanged. Run from the repo root after tools/practice/build_practice.py:
  python3 tools/design-demo/build.py"""
import os, shutil, re
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC=os.path.join(ROOT,"site","practice"); OUT=os.path.join(ROOT,"site","design-demo"); HERE=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(SRC,"index.html"),encoding="utf-8").read()
s=s.replace('<script src="practice-coach.js"></script>\n','')
for q in ('"',"'","`"): s=s.replace(q+"citeap-",q+"citeadd-")
fonts='<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,300..800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">\n'
i=s.find("</head>"); s=s[:i]+fonts+'<link rel="stylesheet" href="skin.css">\n<script src="motion.js"></script>\n'+s[i:]
s=re.sub(r"<title>.*?</title>","<title>Team portal design demo – Citea Motors</title>",s,count=1,flags=re.S)
os.makedirs(OUT,exist_ok=True)
open(os.path.join(OUT,"index.html"),"w",encoding="utf-8").write(s)
for f in os.listdir(SRC):
    p=os.path.join(SRC,f)
    if f in ("index.html","practice-coach.js") or not os.path.isfile(p): continue
    shutil.copy(p,os.path.join(OUT,f))
for f in ("skin.css","motion.js","logo.svg"): shutil.copy(os.path.join(HERE,f),os.path.join(OUT,f))
print("design demo built:",OUT)
