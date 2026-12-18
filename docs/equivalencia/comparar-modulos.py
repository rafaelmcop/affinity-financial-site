#!/usr/bin/env python3
"""Comparacao reproduzivel recovered-live/ x bundle de producao v812.
Somente leitura: nao executa codigo do repo nem do bundle.
Uso: BUNDLE_V812=/caminho/current-worker.js RECOVERED_LIVE=recovered-live python3 comparar-modulos.py
Metrica: literais de string (>=4 chars) de cada modulo do repo presentes no
bundle decodificado (escapes \xNN/\uNNNN normalizados) + nomes de funcoes.
Presenca de literais nao prova comportamento identico; ver EQUIVALENCIA-PRODUCAO.md.
"""
import re, hashlib, json, os
from collections import Counter, defaultdict
BUNDLE=os.environ.get('BUNDLE_V812','current-worker.js')  # bundle exato da producao v812 (repo privado)
REPO=os.environ.get('RECOVERED_LIVE','recovered-live')
bundle=open(BUNDLE,encoding='utf-8',errors='replace').read()
# decode escapes in bundle text for substring search
dec=re.sub(r'\\x([0-9a-fA-F]{2})',lambda m:chr(int(m.group(1),16)),bundle)
dec=re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m.group(1),16)),dec)
dec=dec.replace('\\"','"').replace("\\'", "'")
marker=re.compile(r'^// (.+\.(?:js|mjs|cjs))$',re.M)
names=sorted(set(m.strip() for m in marker.findall(bundle)))
STR=re.compile(r'"(?:[^"\\\n]|\\.)*"|\'(?:[^\'\\\n]|\\.)*\'')
def literals(src):
    out=[]
    for x in STR.findall(src):
        v=x[1:-1].replace('\\/','/')
        v=re.sub(r'\\x([0-9a-fA-F]{2})',lambda m:chr(int(m.group(1),16)),v)
        v=re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m.group(1),16)),v)
        if len(v)>=4: out.append(v)
    return out
results=[]
for name in names:
    m=re.search(r'(worker|public)/(.+)$',name)
    if not m:
        results.append({'module':name,'status':'externo'}); continue
    rel=f"{m.group(1)}/{m.group(2)}"; path=os.path.join(REPO,rel)
    if not os.path.exists(path):
        results.append({'module':name,'rel':rel,'status':'ausente'}); continue
    src=open(path,encoding='utf-8',errors='replace').read()
    lits=literals(src)
    found=sum(1 for v in lits if v in dec)
    funcs=re.findall(r'(?:function|class)\s+([A-Za-z_$][\w$]*)',src)
    fpresent=sum(1 for n in funcs if re.search(r'\b'+re.escape(n)+r'\d*\b',bundle))
    results.append({'rel':rel,'lits':len(lits),'lits_found':found,
      'lit_ratio':round(found/len(lits),4) if lits else None,
      'funcs':len(funcs),'funcs_present':fpresent,
      'src_sha256':hashlib.sha256(src.encode()).hexdigest(),'src_bytes':len(src.encode())})
ok=[r for r in results if r.get('lit_ratio') is not None]
print('modulos',len(results),'externos',sum(1 for r in results if r.get('status')=='externo'),'comparados c/ literais',len(ok))
tot=sum(r['lits'] for r in ok); fnd=sum(r['lits_found'] for r in ok)
print(f'literais totais {tot} encontrados {fnd} = {fnd/tot:.4f}')
for thr in (1.0,0.99,0.95,0.90,0.75,0.5):
    print(f'modulos ratio>={thr}:',sum(1 for r in ok if r['lit_ratio']>=thr))
print('funcs',sum(r['funcs_present'] for r in ok),'/',sum(r['funcs'] for r in ok))
print('\nMenores ratios (lits>=10):')
for r in sorted([x for x in ok if x['lits']>=10],key=lambda x:x['lit_ratio'])[:15]:
    print(r['lit_ratio'],r['rel'],r['lits_found'],'/',r['lits'],'funcs',r['funcs_present'],'/',r['funcs'])
json.dump(results,open('modulos-resultado.json','w'),indent=1)
# test files discrimination by reading imports
import pathlib
tests=sorted(pathlib.Path(REPO).glob('*.test.mjs'))
print('\ntest files',len(tests))
cats=Counter(); detail={}
for t in tests:
    txt=t.read_text(encoding='utf-8',errors='replace')
    n=len(re.findall(r'\btest\s*\(|\bit\s*\(',txt))
    if 'puppeteer' in txt.lower(): c='puppeteer-direto'
    elif 'browser' in t.name: c='browser-sem-puppeteer-direto'
    else: c='unitario'
    cats[c]+=1; detail[t.name]={'cat':c,'tests_aprox':n}
print(cats)
print('browser sem puppeteer direto:',[k for k,v in detail.items() if v['cat']=='browser-sem-puppeteer-direto'])
json.dump(detail,open('testes-resultado.json','w'),indent=1)
