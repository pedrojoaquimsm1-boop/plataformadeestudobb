import re,json
L=open('/home/claude/data/apostila.txt',encoding='utf8').read().split('\n')
B=[('PORT',11),('ING',4929),('MAT',8426),('ATUAL',11683),('MATF',17800),('BANC',19146),('VEND',26044),('INFO',38191)]
def pages(subj):
    i=[k for k,(s,_) in enumerate(B) if s==subj][0]
    a=B[i][1]-1;b=B[i+1][1]-1 if i+1<len(B) else len(L)
    seg=L[a:b];pg=[];cur=[]
    for l in seg:
        if l.startswith('Licensed to '):
            pg.append(cur);cur=[]
        else:cur.append(l)
    if cur:pg.append(cur)
    out=[]
    for p in pg[1:]:  # drop index page
        p=[x for x in p if not re.fullmatch(r'-{20,}',x.strip())]
        while p and re.fullmatch(r'\s*\d*\s*',p[-1]):p.pop()
        out.append(p)
    return out
if __name__=='__main__':
    for s,_ in B:
        p=pages(s);print(s,len(p),sum(len('\n'.join(x)) for x in p))
