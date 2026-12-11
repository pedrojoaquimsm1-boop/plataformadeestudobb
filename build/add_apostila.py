import sys,re,json
sys.path.insert(0,'/home/claude/build')
from pages import pages
import parse_q as pq
src=open('/home/claude/build/build_theory.py',encoding='utf8').read()
R=eval(src[src.index('R={')+2:src.index('PG={}')].strip())
def topic_for(s,pg):
    best=None
    for tsub,d in R.items():
        for i,rs in d.items():
            for (rs_s,a,b) in rs:
                if rs_s==s and a<=pg<=b:
                    w=b-a
                    if best is None or w<best[0]:best=(w,tsub+'-'+str(i))
    if best:return best[1]
    # mais próxima anterior na mesma matéria
    c=[]
    for tsub,d in R.items():
        for i,rs in d.items():
            for (rs_s,a,b) in rs:
                if rs_s==s and b<=pg:c.append((pg-b,tsub+'-'+str(i)))
    return min(c)[1] if c else None
KWP=[(r'crase|à\b','PORT-9'),(r'concord','PORT-7'),(r'regência|regente|preposição','PORT-8'),(r'vírgula|pontuação|dois-pontos','PORT-11'),(r'verbo|tempo verbal|modo (?:indicativo|subjuntivo)','PORT-5'),(r'acento|acentu|paroxítona|proparoxítona|oxítona','PORT-3'),(r'coes|coerên|conectivo|conjunção|pronome relativo','PORT-12'),(r'oração|sujeito|predicado|objeto|complemento','PORT-6'),(r'pronome|colocação|ênclise|próclise|mesóclise','PORT-10'),(r'gênero|tipo textual|narrativ|dissertativ','PORT-1')]
KWI=[(r'antiv[ií]rus|malware|v[ií]rus|phishing|firewall|ransomware|backdoor|spyware|criptograf|cavalo de troia|senha','INFO-2'),(r'Word|parágrafo|margem','INFO-1'),(r'Excel|planilha|célula|fórmula','INFO-1'),(r'PowerPoint|slide','INFO-1'),(r'Chrome|navegador|Firefox|histórico|cookies?|Ctrl','INFO-6'),(r'e-?mail|correio','INFO-7'),(r'nuvem|backup|OneDrive|Drive','INFO-9'),(r'rede social|Facebook|Instagram|WhatsApp','INFO-8'),(r'Windows|arquivo|pasta|Explorer','INFO-4'),(r'Internet|protocolo|IP|URL|LAN|WAN|intranet|HTTP','INFO-5')]
def kwtopic(s,text,pg,default):
    for lst,pref in ((KWP,'PORT'),(KWI,'INFO')):
        if s==pref:
            for p,t in lst:
                if re.search(p,text,re.I):return t
    return default
def clean(t):return re.sub(r'\s+',' ',t).strip()
out=[];cnt={}
def add(s,pg,typ,en,alt,gab,com,topic,tag):
    if typ=='mc':
        flat=' '.join(k+'. '+v for k,v in alt.items())
        flat=re.sub(r'(?:^|\s)([A-E])\.\s*\(\s*\)\s*',lambda m:'\n'+m.group(1)+'|',' '+flat)
        na={}
        for ln in flat.split('\n'):
            if '|' in ln[:3]:na[ln[0]]=clean(ln[2:])
        if len(na)>=4 and ('( )' in ' '.join(alt.values()) or len(na)>len(alt)):alt=na
        alt={k:re.sub(r'^\(\s*\)\s*','',v).strip() for k,v in alt.items()}
        if len(alt)<4 or gab not in alt:return
    cnt[s]=cnt.get(s,0)+1
    out.append({'id':'AP-%s-%d'%(s,cnt[s]),'source':'apostila','disc':s if s!='MATF' else 'MATF','assunto':'','fonte':'Apostila Banco do Brasil ('+tag+')','ano':None,'type':typ,
      'texto_base':None,'enunciado':en,'alt':alt,'gab':gab,'just':None,'comentario':com,'topic':topic,'diff':2,'hasJust':False})
# 1) formato numerado + gabarito
for s in ['PORT','ING','MAT','ATUAL','INFO']:
    for q in pq.parse(s):
        if q['type']=='ce':
            g='A' if q['gab']=='Certo' else 'B'
            add(s,q['pg'],'ce',q['en'],{'A':'Certo','B':'Errado'},g,None,kwtopic(s,q['en'],q['pg'],topic_for(s,q['pg'])),'questões do capítulo')
        else:add(s,q['pg'],'mc',q['en'],q['alt'],q['gab'],None,kwtopic(s,q['en']+' '+' '.join(q['alt'].values()),q['pg'],topic_for(s,q['pg'])),'questões do capítulo')
# 2) BANC: Resposta + Comentário
P=pages('BANC');L=[]
for n in range(81,len(P)):
    for l in P[n]:L.append((n,l))
txt='\n'.join(l for n,l in L)
txt=txt[txt.index('QUESTÕES GABARITADAS')+20:]
parts=[];exp=1;pos=[]
for m in re.finditer(r'(?m)^\s*(\d{1,2})\s*[\.\-–—]\s*(?=\S)',txt):
    if int(m.group(1))==exp:pos.append(m.start());exp+=1
pos.append(len(txt))
KW=[('7',r'câmbio|cambial'),('15',r'garantia|aval|fiança|hipoteca|penhor'),('3',r'compromissad|Selic|Copom|política monetária'),('6',r'ações|bolsa|debênture|mercado de capitais|CVM|fundos|underwriting|acionista'),('5',r'CDB|poupança|cartão|consórcio|seguro|previdência|capitalização|crédito rural|FGTS'),('0',r'Conselho Monetário|CMN|Banco Central|Bacen'),('1',r'banco comercial|banco múltiplo|cooperativa|caixa econômica|financeira')]
def tb(t):
    for k,p in KW:
        if re.search(p,t,re.I):return 'BANC-'+k
    return 'BANC-0'
for a,b in zip(pos,pos[1:]):
    t=txt[a:b];t=re.sub(r'^\s*\d{1,2}\s*[\.\-–—]\s*','',t)
    m=re.search(r'Resposta(?: Correta)?\s*:\s*[“"]?\s*([A-Za-zçéÉ]+)',t)
    if not m:continue
    gk=m.group(1);body=t[:m.start()];rest=t[m.end():]
    cm=re.search(r'Coment[áa]rio\s*:\s*(.*)$',rest,re.S);com=clean(cm.group(1)) if cm else None
    if gk.lower() in('certo','errado'):
        en=clean(re.sub(r'^\(\s*\)\s*','',body.strip()))
        add('BANC',0,'ce',en,{'A':'Certo','B':'Errado'},'A' if gk.lower()=='certo' else 'B',com,tb(en+' '+(com or '')),'questões comentadas')
    else:
        ms=re.search(r'\(A\)',body)
        if not ms:continue
        en=clean(body[:ms.start()]);alts={}
        for mm in re.finditer(r'\(([A-E])\)\s*(.*?)(?=\([A-E]\)\s|$)',body[ms.start():],re.S):alts[mm.group(1)]=clean(mm.group(2))
        if len(alts)>=4 and gk.upper() in alts:add('BANC',0,'mc',en,alts,gk.upper(),com,tb(en+' '+(com or '')),'questões comentadas')
# 3) MATF: Questão ... A) ... Comentário/Gabarito
PM=pages('MATF');tx='\n'.join('\n'.join(p) for p in PM)
for m in re.finditer(r'Quest[ãa]o(?:\s*\d+)?\s*:\s*(.*?)\n\s*A\)\s(.*?)Gabarito\s*:\s*([A-E])\b\s*[-–]?\s*(.*?)(?=\n\s*Quest[ãa]o|\n[A-ZÁÉÍ][^\n]{25,}:\s*$|\Z)',tx,re.S):
    en=clean(m.group(1));blk='A) '+m.group(2)
    cm=re.search(r'Coment[áa]rio\s*:',blk)
    altpart=blk[:cm.start()] if cm else blk
    alts={}
    for mm in re.finditer(r'(?m)^\s*([A-E])\)\s*(.*?)(?=^\s*[A-E]\)\s|\Z)',altpart,re.S):alts[mm.group(1)]=clean(mm.group(2))
    g=m.group(3)
    if len(alts)>=3 and g in alts and not re.search(r'\s[B-D]\.\s',en):
        com=clean((blk[cm.end():] if cm else '')+' '+m.group(4))[:900]
        add('MATF',0,'mc',en,alts,g,com or None,'MATF-3','questões comentadas')
json.dump(out,open('/home/claude/build/apostila_q.json','w',encoding='utf8'),ensure_ascii=False,indent=0)
from collections import Counter
print(len(out),Counter(x['disc'] for x in out),Counter(x['type'] for x in out),sum(1 for x in out if x['comentario']),Counter(x['topic'] for x in out).most_common(8))
