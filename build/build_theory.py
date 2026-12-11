import sys,re,json
sys.path.insert(0,'/home/claude/build')
from pages import pages
# topicId -> lista de (matéria, pág. inicial, pág. final); índices 0-based dentro de cada matéria
R={
'BANC':{0:[('BANC',3,3),('BANC',11,13),('BANC',42,43)],1:[('BANC',31,40)],2:[('BANC',4,4)],3:[('BANC',7,11),('BANC',16,17)],
 5:[('BANC',18,30),('BANC',55,59)],6:[('BANC',41,53)],7:[('BANC',60,62)],8:[('BANC',63,63)],9:[('BANC',63,63)],10:[('BANC',64,64)],
 11:[('BANC',65,66)],12:[('BANC',5,5)],13:[('BANC',6,6)],14:[('BANC',9,10)],15:[('BANC',70,74)],17:[('BANC',18,18)],22:[('VEND',35,43)]},
'VEND':{0:[('VEND',0,6)],1:[('VEND',7,8)],2:[('VEND',9,11)],3:[('VEND',12,17)],4:[('VEND',18,21)],5:[('VEND',22,22)],6:[('VEND',23,26)],
 7:[('VEND',26,28)],8:[('VEND',29,34)],9:[('VEND',35,43)],10:[('VEND',44,48)],11:[('VEND',49,52)],12:[('VEND',53,59)],
 13:[('VEND',60,63),('VEND',69,73)],14:[('VEND',64,68)],15:[('VEND',74,106)],16:[('VEND',107,132)]},
'PORT':{0:[('PORT',0,2),('PORT',5,15),('PORT',46,46)],1:[('PORT',3,4)],3:[('PORT',47,52)],4:[('PORT',19,23)],5:[('PORT',24,32)],
 6:[('PORT',42,44)],7:[('PORT',33,35)],8:[('PORT',39,40)],9:[('PORT',36,38)],10:[('PORT',41,41),('PORT',45,45)],11:[('PORT',53,57)],12:[('PORT',15,18)]},
'MAT':{0:[('MAT',0,5)],1:[('MAT',5,9)],2:[('MAT',10,13),('MATF',14,21)],4:[('MAT',1,2)],5:[('MAT',18,35)],6:[('MAT',21,23)],
 7:[('MAT',36,39)],8:[('MAT',40,46)],9:[('MAT',47,48)]},
'MATF':{0:[('MATF',0,0),('MAT',14,14)],1:[('MATF',0,1),('MAT',14,17)],2:[('MATF',1,3)],3:[('MATF',4,8)],4:[('MATF',3,3)],5:[('MATF',9,13)]},
'INFO':{0:[('INFO',3,11)],1:[('INFO',12,66)],2:[('INFO',80,81)],3:[('INFO',81,81)],4:[('INFO',4,6)],5:[('INFO',67,71),('INFO',73,73),('INFO',76,76)],
 6:[('INFO',71,72)],7:[('INFO',75,75)],8:[('INFO',86,89)],9:[('INFO',0,2),('INFO',73,74)]},
'ING':{0:[('ING',0,1),('ING',41,42)],1:[('ING',2,43)]},
'ATUAL':{0:[('ATUAL',0,3)],1:[('ATUAL',4,5)],2:[('ATUAL',6,9)],3:[('ATUAL',10,11),('BANC',75,75)],4:[('ATUAL',12,16)],5:[('ATUAL',17,26)],
 6:[('ATUAL',25,26),('BANC',76,76)],7:[('ATUAL',27,33)],8:[('ATUAL',34,42),('BANC',76,76)],9:[('ATUAL',43,46)],10:[('ATUAL',47,52)],
 11:[('ATUAL',53,55)],12:[('ATUAL',56,60)],13:[('ATUAL',61,61)],14:[('ATUAL',62,70)]}}
PG={}
def pg(s):
    if s not in PG:PG[s]=pages(s)
    return PG[s]
BUL=re.compile(r'^[•●➢▪◦·\-–]\s*')
def isH(l):
    t=l.strip()
    if len(t)<4 or len(t)>80:return False
    letters=[c for c in t if c.isalpha()]
    return len(letters)>=4 and all(c.isupper() for c in letters) and not re.search(r'[a-z]',t)
def reflow(lines):
    out=[];cur=''
    def flush():
        nonlocal cur
        if cur.strip():out.append(cur.strip())
        cur=''
    for raw in lines:
        l=raw.strip()
        if not l or re.fullmatch(r'\d{1,3}',l):continue
        if re.match(r'^(QUESTÕES|QUESTÃO|EXERCÍCIOS|QUESTÕES GABARITADAS|GABARITO)\b',l,re.I) and len(l)<40:
            flush();out.append('?'+('Gabarito' if l.upper().startswith('GAB') else 'Questões da apostila'));
            if l.upper().startswith('GAB') and ':' in l and len(l)>10: out.append(l)
            continue
        if isH(l):
            if out and out[-1].startswith('#') and not cur:out[-1]+=' '+l.title() if False else ' '+l
            else:
                flush();out.append('#'+l)
            continue
        if BUL.match(l) or re.match(r'^[A-Ea-e]\)\s',l) or re.match(r'^\d{1,2}[\.\)]\s+\S',l):
            flush();cur='-'+BUL.sub('',l) if BUL.match(l) else '-'+l;continue
        if cur and cur.rstrip().endswith('-') and l[:1].islower():cur=cur.rstrip()+l
        elif cur and re.search(r'[.!?:;)”"]$',cur.rstrip()) and l[:1].isupper() and not cur.startswith('-'):flush();cur=l
        elif cur:cur+=' '+l
        else:cur=l
    flush()
    # unir títulos consecutivos
    res=[]
    for b in out:
        if b.startswith('#') and res and res[-1].startswith('#'):res[-1]+=' '+b[1:]
        else:res.append(b)
    return res
pages_out={};m={}
for subj,d in R.items():
    for i,ranges in d.items():
        keys=[]
        for s,a,b in ranges:
            for n in range(a,b+1):
                k=s+':'+str(n)
                if k not in pages_out:pages_out[k]=reflow(pg(s)[n])
                if k not in keys:keys.append(k)
        m[subj+'-'+str(i)]=keys
# remove páginas vazias
for k in list(pages_out):
    if not pages_out[k]:
        del pages_out[k]
        for t in m:m[t]=[x for x in m[t] if x!=k]
json.dump({'p':pages_out,'m':m},open('/home/claude/theory.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
import os;print(os.path.getsize('/home/claude/theory.json'),len(pages_out),len(m))
