#!/usr/bin/env python3
"""Builds site/customer-demo/: the customer estimate / repair / invoice page with the 2026 redesign switched on,
running on a made-up customer (tools/customer-demo/mock.js). Nothing is sent or saved; the live customer page is unchanged.
Run from the repo root: python3 tools/customer-demo/build.py"""
import os, re
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); HERE=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(ROOT,"site","approve.html"),encoding="utf-8").read()
tag=re.search(r'<script src="https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js[^"]*"></script>',s); assert tag
mock=open(os.path.join(HERE,"mock.js"),encoding="utf-8").read().replace("</","<\\/")
css='''<style>.cdemo{position:sticky;top:0;z-index:50;background:#0B0B0C;color:#fff;font:500 12.5px/1.4 Archivo,Arial,sans-serif;padding:10px 12px;display:flex;gap:8px 14px;align-items:center;justify-content:center;flex-wrap:wrap}
.cdemo div{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}.cdemo button{background:transparent;color:#fff;border:1px solid #5E6166;padding:7px 11px;min-height:36px;font:inherit;cursor:pointer}
.cdemo button[aria-pressed=true]{background:#fff;color:#0B0B0C;border-color:#fff}@media print{.cdemo{display:none}}</style>'''
s=s.replace(tag.group(0),'<meta name="robots" content="noindex">\n'+css+'\n<script>\n'+mock+'</script>',1)
s=re.sub(r"<title>.*?</title>","<title>Customer page design demo – Citea Motors</title>",s,count=1,flags=re.S)
out=os.path.join(ROOT,"site","customer-demo"); os.makedirs(out,exist_ok=True)
open(os.path.join(out,"index.html"),"w",encoding="utf-8").write(s)
print("customer demo built:",out)
