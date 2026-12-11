import sys,re,json
sys.path.insert(0,'/home/claude/build')
from pages import pages
QM=re.compile(r'^\s*(QUEST[ÕO]ES|QUESTÃO|EXERCÍCIOS)\b.*$',re.I)
GM=re.compile(r'^\s*GABARITO\b',re.I)
GCONT=re.compile(r'^[\s\dA-Ea-eCertoErado:\)\-,.–|]*$')
def stream(s):
    L=[]
    for n,p in enumerate(pages(s)):
        for l in p:L.append((n,l))
    return L
def regions(L):
    out=[];i=0
    while i<len(L):
        if QM.match(L[i][1]) and len(L[i][1].strip())<32:
            j=i+1
            while j<len(L) and not GM.match(L[j][1]):
                if j-i>1500:break
                j+=1
            if j<len(L) and GM.match(L[j][1]):
                k=j+1;gt=L[j][1]
                while k<len(L) and k-j<12 and L[k][1].strip() and GCONT.match(L[k][1]) :gt+=' '+L[k][1];k+=1
                out.append((i,j,gt));i=k;continue
        i+=1
    return out
def gab(gt):
    gt=re.sub(r'(?i)gabarito\s*:?','',gt)
    d={}
    for m in re.finditer(r'(\d{1,2})\s*[:\)\-–]\s*(Certo|Errado|[A-Ea-e])\b',gt):
        d[int(m.group(1))]=m.group(2).upper() if len(m.group(2))==1 else m.group(2).capitalize()
    return d
def parse(s):
    L=stream(s);res=[]
    for a,b,gt in regions(L):
        g=gab(gt)
        seg=L[a+1:b]
        # split into questions by sequential numbering
        qs=[];cur=None;exp=1
        for n,l in seg:
            m=re.match(r'^\s*(\d{1,2})\s*[\.\)\-]\s*(\S.*)$',l)
            if m and int(m.group(1))==exp:
                cur={'n':exp,'pg':n,'t':[m.group(2)]};qs.append(cur);exp+=1
            elif cur is not None:cur['t'].append(l)
        for q in qs:
            txt='\n'.join(q['t'])
            m=re.search(r'(?m)^\s*\(?[aA][\)\.]\s',txt)
            if not m:
                # certo/errado
                if g.get(q['n']) in('Certo','Errado') and q['n'] in g:
                    en=re.sub(r'\s+',' ',txt).strip()
                    res.append({'subj':s,'pg':q['pg'],'type':'ce','en':en,'alt':{},'gab':g[q['n']]})
                continue
            en=txt[:m.start()];rest=txt[m.start():]
            parts=re.split(r'(?m)^\s*\(?([a-eA-E])[\)\.]\s*',rest)
            alt={}
            for i in range(1,len(parts)-1,2):alt[parts[i].upper()]=re.sub(r'\s+',' ',parts[i+1]).strip()
            gk=g.get(q['n'])
            if len(alt)<4 or gk not in alt:continue
            res.append({'subj':s,'pg':q['pg'],'type':'mc','en':re.sub(r'\s+',' ',en).strip(),'alt':alt,'gab':gk})
    return res
if __name__=='__main__':
    tot=0
    for s in ['PORT','ING','MAT','MATF','ATUAL','BANC','VEND','INFO']:
        L=stream(s);r=regions(L);q=parse(s);tot+=len(q);print(s,'regions',len(r),'questions',len(q),[x['pg'] for x in q][:12])
    print(tot)
