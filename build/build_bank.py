import re,json,glob,sys
D='/home/claude/data/'
SRC=glob.glob('/mnt/user-data/attachments/*/0298ba2c*.txt')[0]
L=open(SRC,encoding='utf8').read().split('\n')
NOISE=re.compile(r'^(Clique na coruja|diretamente em nosso Sistema|Licensed to|www\.estrategia|Estratégia Concursos|Equipe .*|\d{1,3}\s*$|Conhecimentos Bancários .*Prof.*|Vendas e Negociação .*Prof.*|Atualidades .*Prof.*)')
def clean(lines):
    out=[l.rstrip() for l in lines if not NOISE.match(l.strip()) and not re.match(r'^\s*\d+\s*$',l)]
    return out
# resolution part: from line index 1213 on to gabarito table (3053)
start=1212;end=[i for i,l in enumerate(L) if l.strip()=='GABARITO PREENCHIDO'][-1]
sections=[(1212,'BANC'),(1888,'VEND'),(2412,'ATUAL')]
def subj_at(i):
    s='BANC'
    for a,k in sections:
        if i>=a: s=k
    return s
qs=[];cur=None
for i in range(start,end):
    l=L[i]
    m=re.match(r'^QUESTÃO\s+(\d+)\s*$',l.strip())
    if m:
        if cur: qs.append(cur)
        cur={'n':int(m.group(1)),'disc':subj_at(i),'lines':[]};continue
    if cur is not None: cur['lines'].append(l)
if cur: qs.append(cur)
# answer table
key={}
tail='\n'.join(L[end:])
for a,b in re.findall(r'(\d{1,3})\s+(CERTO|ERRADO)',tail): key.setdefault(int(a),b)
items=[];bad=[]
for q in qs:
    t='\n'.join(q['lines'])
    m=re.search(r'ENUNCIADO DA QUESTÃO\s*\n(.*?)\n\s*\(\s*(X?)\s*\)\s*CERTO\s*\n\s*\(\s*(X?)\s*\)\s*ERRADO\s*\n\s*SOLUÇÃO DA QUESTÃO\s*\n(.*)$',t,re.S)
    if not m: bad.append((q['n'],'noparse'));continue
    en=' '.join(x.strip() for x in clean(m.group(1).split('\n')) if x.strip())
    gx='CERTO' if m.group(2)=='X' else 'ERRADO' if m.group(3)=='X' else None
    sol=' '.join(x.strip() for x in clean(m.group(4).split('\n')) if x.strip())
    sol=re.sub(r'\s+',' ',sol).strip()
    if gx is None: bad.append((q['n'],'nogab'));continue
    if key.get(q['n']) and key[q['n']]!=gx: bad.append((q['n'],'keymismatch %s %s'%(key[q['n']],gx)));continue
    items.append({'id':'EC-%03d'%q['n'],'source':'estrategia100','disc':q['disc'],'assunto':'','fonte':'Estratégia Concursos, 100 questões inéditas (estilo Cebraspe)','ano':None,'type':'ce','texto_base':None,'enunciado':en,'alt':{'A':'Certo','B':'Errado'},'gab':'A' if gx=='CERTO' else 'B','just':None,'comentario':sol[:1800],'incompleta':False})
print('CE parsed',len(items),'bad',bad)
json.dump(items,open(D+'q_ce100.json','w',encoding='utf8'),ensure_ascii=False)

# ---------- merge, topic mapping, difficulty ----------
R=lambda s:re.compile(s,re.I)
RULES={
'BANC':[('lavagem|coaf|9\\.613|3\\.978|4\\.001',16),('lgpd|13\\.709|dados pessoais|anonimiza',19),('sigilo banc|complementar n.? ?105|lc 105',18),('anticorrup|12\\.846',20),('cibern|4\\.893',21),('sarb|autorregula',17),('ético|ética|código de ética',22),('socioambiental',23),('\\basg\\b|sustentab',24),
 ('garantia|\\baval\\b|fiança|hipoteca|penhor|alienação fiduciária',15),('câmbio fixo|câmbio flutuante|regime cambial|regimes? de (taxa|câmbio)',8),('câmbio real|taxa real de câmbio|paridade|cambio real',9),('exportad|importad|desvaloriza|valoriza|balança comercial',10),('diferencial de juros|fluxo de capitais|prêmio de risco|capitais',11),('câmbio|cambial|\\bcambio',7),
 ('interbancár|\\bcdi\\b',12),('selic|copom|política monetária|quantitative|compuls|redesconto|inflação|moeda',3),('tesouro|dívida pública|orçamento|título público',4),('ações|debênture|bolsa|\\bb3\\b|mercado de capitais|\\bcvm\\b|derivativ',6),('curva de juros|juros reais|taxa de juros nominal',14),
 ('cartão|poupança|previdência|consórcio|capitalização|seguro|crédito rural|\\bcdc\\b|\\bcdb\\b|\\blci\\b|\\blca\\b|investiment|financiamento',5),('\\bcmn\\b|bacen|banco central|\\bsfn\\b|sistema financeiro nacional|órgão normativo|supervis',0),
 ('banco comercial|múltiplo|caixa econômica|bndes|cooperativ|financeira|banco de desenvolvimento|banco de investimento|sociedade de crédito',1),('tesouraria|varejo|recuperação de crédito|inadimpl',13)],
'VEND':[('deficiência|13\\.146|acessibilidade',15),('8\\.078|defesa do consumidor|\\bcdc\\b|fornecedor',16),('ouvidoria|4\\.860',14),('4\\.949|política de relacionamento',13),('canais remotos|canal remoto|omnichannel|multicanal',11),('lead|inbound|copywriting|gatilho|marketing digital|\\bseo\\b',8),('segmenta',1),('valor percebido',2),('experiência do cliente|jornada|\\bnps\\b',3),('intangib|inseparab|variabilid|perecib',5),('qualidade',6),('ética|conduta',9),('atendimento',10),('comportamento do consumidor|motivação|maslow',12),('aprendizagem|organizacion|sustentabilidade',4),('estratég|swot|porter|forças competitivas|posicionamento|concorr|identidade|imagem',0),('venda|pré-abordagem|abordagem|objeç|fechamento|negociação|sondagem|prospec',7)],
'PORT':[('crase',9),('concordância',7),('regência',8),('colocação pronominal|próclise|ênclise|mesóclise',10),('pontuação|vírgula',11),('ortografia',2),('acentua',3),('coesão|coerência|conectivo|conjunç|operador|referencia',12),('verbo|verbal|tempo|modo|voz ',5),('sintaxe|oração|período|sujeito|predicado',6),('classe|emprego de palavras|pronome|adjetivo|preposição|significação|sentido|palavra',4),('tipolog|gênero',1)],
'MAT':[('matriz|determinante|sistema linear',6),('progress|sequência',7),('conjunto',4),('lógica|proposi',3),('função|funções|logaritm|exponenc|polinom',5),('probabilidade|combinat|arranjo|permuta',8),('média|mediana|moda|desvio',9),('porcent|razão|proporc|regra de três|%',2),('medida|metro|litro|unidade',1)],
'MATF':[('sac|price|amortiza|prestaç',5),('desconto',4),('taxa (nominal|efetiva|equivalente|proporcional|real|aparente)|equivalente',3),('composto',2),('simples',1)],
'INFO':[('windows|linux|sistema operacional',0),('word|excel|powerpoint|planilha|office|libreoffice',1),('usb|hardening|antimalware',3),('phishing|malware|vírus|ransomware|criptograf|backup|firewall|autenticação|segurança',2),('arquivo|pasta|diretório',4),('navegador|edge|firefox|chrome',6),('e-mail|correio|fórum|wiki',7),('rede social|twitter|instagram|whatsapp|telegram',8),('nuvem|cloud',9),('business intelligence|big data|análise de dados|\\bbi\\b',10),('rede|internet|intranet|protocolo|\\bip\\b|http|\\bdns\\b|\\bvpn\\b',5)],
'ING':[('grammar|gramática|tense|verb|preposition',1)],
'ATUAL':[('\\bpix\\b',12),('open (banking|finance)',3),('mobile',2),('internet banking',1),('fintech|startup|big tech',5),('shadow|sombra',6),('blockchain|bitcoin|cripto|drex|cbdc|moeda digital',8),('funções da moeda|função da moeda|meio de troca|reserva de valor',7),('marketplace',9),('correspondente',10),('arranjo',11),('segmenta',13),('cibern|segurança|fraude',14),('novos modelos|neobank|banco digital',4)]}
DEF={'BANC':2,'VEND':7,'PORT':0,'MAT':0,'MATF':0,'INFO':5,'ING':0,'ATUAL':0}
ATT={}
def topic_of(q):
    k=q['disc'];a=(q.get('assunto') or '').lower();body=(q['enunciado']+' '+(q.get('comentario') or '')).lower()
    for txt in (a,body[:900]):
        if not txt: continue
        for pat,idx in RULES.get(k,[]):
            if re.search(pat,txt,re.I): return '%s-%d'%(k,idx)
    return '%s-%d'%(k,DEF[k])
srcs=[]
for f in ('q_cesgranrio.json','q_lp2021.json','q_ce100.json'):
    srcs+=json.load(open(D+f,encoding='utf8'))
TAIL=re.compile(r'\s*(VENDAS E NEGOCIAÇÃO|ATUALIDADES DO MERCADO FINANCEIRO[S]?|SOLUÇÕES DAS QUESTÕES.*)\s*$')
final=[];seen=set();dropped=[]
for q in srcs:
    if q.get('incompleta'): dropped.append((q['id'],'incompleta'));continue
    if q['type']=='mc':
        if sorted(q['alt'].keys())!=list('ABCDE') or q['gab'] not in q['alt'] or not all(q['alt'].values()): dropped.append((q['id'],'alts'));continue
    key=re.sub(r'\W+','',q['enunciado'].lower())[:160]
    if key in seen: dropped.append((q['id'],'dup'));continue
    seen.add(key)
    if q.get('comentario'): q['comentario']=TAIL.sub('',q['comentario']).strip()
    q['topic']=topic_of(q)
    nums=len(re.findall(r'\d+[\.,]?\d*',q['enunciado']))
    att={'1':1,'2':1,'3':2,'4':3}
    from_att=int(re.search(r'-(\d+)$',q['topic']).group(1))
    tl=len(q['enunciado'])+sum(len(v) for v in q['alt'].values())+len(q.get('texto_base') or '')//3
    score=(1 if q['disc'] in('MAT','MATF') else 0)+(1 if nums>=6 else 0)+(1 if tl>650 else 0)+(1 if tl>1100 else 0)+(1 if q.get('texto_base') else 0)+(1 if q['type']=='mc' else 0)
    q['diff']='facil' if score<=1 else 'medio' if score<=2 else 'dificil'
    q['hasJust']=bool(q.get('just'))
    q.pop('incompleta',None);q.pop('suspeito',None)
    final.append(q)
from collections import Counter
print('FINAL',len(final),'dropped',dropped)
print(Counter(q['disc'] for q in final));print(Counter(q['source'] for q in final));print(Counter(q['diff'] for q in final))
print('just per-alt',sum(q['hasJust'] for q in final))
tc=Counter(q['topic'] for q in final);print(len(tc),'topics covered')
json.dump(final,open('/home/claude/questions.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
import os;print(os.path.getsize('/home/claude/questions.json')//1024,'KB')
