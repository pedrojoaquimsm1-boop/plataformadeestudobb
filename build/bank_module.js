/* ============================ BANCO DE QUESTÕES ============================ */
let QB=[],QMAP={},QB_STATE='load',AI_OK=false,RUN=null,attSynced=false,aiBusy=false;
const INT=[1,3,7];
const MOODS=[['confiante','Confiante / Fluindo'],['cansado','Cansado'],['frustrado','Frustrado / Travado'],['distraido','Distraído']];
const WHY=[['teoria','Não sabia a teoria'],['atencao','Falta de atenção / li rápido'],['pegadinha','Caí na pegadinha']];
const MODE_L={fechamento:'Sessão de fechamento',erros:'Simulado de erros',micro:'Micro-simulado crítico',livre:'Prática livre'};
const DIFF_L={facil:'Fácil',medio:'Médio',dificil:'Difícil'};
let AT=[];try{AT=JSON.parse(localStorage.getItem('pjsf_att')||'[]')}catch(e){AT=[]}
const allQ=()=>QB.concat(S.aiQs||[]);
const qget=id=>QMAP[id]||(S.aiQs||[]).find(q=>q.id===id);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const tlabel=id=>TMAP[id]?SUBJ[TMAP[id].subj].s+' › '+TMAP[id].title:id;
const stripPre=s=>String(s||'').replace(/^(Correta|Incorreta)\s*[:.\-–—]\s*/i,'');
const wkKey=ts=>{const d=new Date(ts);const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear();const w=Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7);return y+'-W'+String(w).padStart(2,'0')};
let dirtyWeeks=new Set(),attTimer=null,attSaving=false;
function saveAT(){try{localStorage.setItem('pjsf_att',JSON.stringify(AT))}catch(e){}}
function addAttempt(a){AT.push(a);saveAT();dirtyWeeks.add(wkKey(a.t));schedPushAT()}
function schedPushAT(){clearTimeout(attTimer);attTimer=setTimeout(pushAT,700)}
async function pushAT(){if(!ref)return;if(attSaving){attTimer=setTimeout(pushAT,500);return}attSaving=true;
 const ws=[...dirtyWeeks];dirtyWeeks.clear();
 try{for(const w of ws){const arr=AT.filter(a=>wkKey(a.t)===w);await ref.collection('attempts').doc(w).set({json:JSON.stringify(arr),n:arr.length,dev:DEV})}}catch(e){ws.forEach(w=>dirtyWeeks.add(w));setSync('err')}
 attSaving=false}
function mergeAT(arr){const have=new Set(AT.map(a=>a.i));let add=0;arr.forEach(a=>{if(a&&a.i&&!have.has(a.i)){AT.push(a);have.add(a.i);add++}});if(add){AT.sort((x,y)=>x.t-y.t);saveAT()}return add}
function subscribeAttempts(){
 ref.collection('attempts').onSnapshot(snap=>{let add=0;const cloud=new Set();
  snap.docs.forEach(d=>{const x=d.data();if(!x||!x.json)return;try{const arr=JSON.parse(x.json);arr.forEach(a=>cloud.add(a.i));if(x.dev!==DEV)add+=mergeAT(arr)}catch(e){}});
  if(!attSynced){attSynced=true;AT.forEach(a=>{if(!cloud.has(a.i))dirtyWeeks.add(wkKey(a.t))});if(dirtyWeeks.size)pushAT()}
  if(add&&!RUN&&view==='banco')render()},()=>{})}
async function loadBank(){
 try{const r=await fetch('questions.json');if(!r.ok)throw new Error(r.status);QB=await r.json();QB.forEach(q=>QMAP[q.id]=q);QB_STATE='ok'}catch(e){QB_STATE='err'}
 if(view==='banco'||view==='painel')render()}
async function probeAI(){try{const sm=await window.claude.use('sample');AI_OK=!!sm}catch(e){AI_OK=false}}

/* ----- estado derivado por questão (repetição espaçada) ----- */
function qstates(){const m={};AT.forEach(a=>{let s=m[a.q];if(!s)s=m[a.q]={n:0,hits:0,wrong:0,last:null,lastT:0,loop:false,stage:0,due:0,mastered:false};
 s.n++;s.lastT=a.t;s.last=!!a.k;if(a.k)s.hits++;else s.wrong++;
 if(!a.k){s.loop=true;s.stage=0;s.due=a.t+INT[0]*864e5;s.mastered=false}
 else if(s.loop){s.stage++;if(s.stage>=3){s.loop=false;s.mastered=true}else s.due=a.t+INT[s.stage]*864e5}});return m}
function errorPool(disc,topics){const st=qstates(),now=Date.now(),srs=S.settings.srs!==false;const o={ids:[],wrongNow:0,due:0,wait:0,mastered:0};
 allQ().forEach(q=>{if(disc&&q.disc!==disc)return;if(topics&&!topics.includes(q.topic))return;const s=st[q.id];if(!s)return;
  const wrongNow=s.last===false;const dueNow=srs&&s.loop&&s.due<=now;
  if(wrongNow||dueNow){o.ids.push(q.id);if(wrongNow)o.wrongNow++;else o.due++}
  else if(srs&&s.loop)o.wait++;
  if(srs?s.mastered:s.last===true)o.mastered++});
 return o}
function pickBattery(topicId,n){const t=TMAP[topicId],st=qstates(),now=Date.now(),recent=3*864e5;
 const inT=allQ().filter(q=>q.topic===topicId),sib=allQ().filter(q=>q.disc===t.subj&&q.topic!==topicId);
 const isNew=q=>!st[q.id],isWrong=q=>st[q.id]&&st[q.id].last===false,isRecent=q=>st[q.id]&&now-st[q.id].lastT<recent;
 const old=(a,b)=>st[a.id].lastT-st[b.id].lastT;
 const tiers=[inT.filter(isNew),inT.filter(isWrong),sib.filter(isNew),sib.filter(isWrong),inT.filter(q=>!isNew(q)&&!isWrong(q)).sort(old),sib.filter(q=>!isNew(q)&&!isWrong(q)).sort(old)];
 const out=[],used=new Set();
 tiers.forEach((tier,ti)=>{const ord=ti>=4?tier:shuffle(tier.filter(q=>!isRecent(q))).concat(shuffle(tier.filter(isRecent)));
  ord.forEach(q=>{if(out.length<n&&!used.has(q.id)){used.add(q.id);out.push(q.id)}})});
 return shuffle(out)}
function batteryInfo(topicId){const st=qstates(),t=TMAP[topicId];const inT=allQ().filter(q=>q.topic===topicId),sib=allQ().filter(q=>q.disc===t.subj&&q.topic!==topicId);
 return{inT:inT.length,newT:inT.filter(q=>!st[q.id]).length,wrongT:inT.filter(q=>st[q.id]&&st[q.id].last===false).length,sib:sib.length,total:inT.length+sib.length}}
function thermo(){const st={},wk=Date.now()-7*864e5;
 AT.forEach(a=>{const q=qget(a.q);if(!q)return;const o=st[q.topic]||(st[q.topic]={n:0,e:0,n7:0,e7:0});o.n++;if(!a.k)o.e++;if(a.t>=wk){o.n7++;if(!a.k)o.e7++}});
 return Object.entries(st).map(([k,o])=>{const w7=o.n7>=3;const n=w7?o.n7:o.n,e=w7?o.e7:o.e;return{topic:k,n,e,rate:n?e/n:0,w:w7?'na semana':'no geral'}}).filter(r=>r.n>=3).sort((a,b)=>b.rate-a.rate||b.n-a.n)}
function thermoHTML(withBtn){const rows=thermo().slice(0,5);
 if(!rows.length)return '<p class="small muted">Responda pelo menos 3 questões de um mesmo assunto para ver o termômetro.</p>';
 return rows.map(r=>`<div class="hbar" style="grid-template-columns:minmax(110px,46%) 1fr 44px" title="${r.e} erros em ${r.n} (${r.w})"><span class="small">${esc(tlabel(r.topic).slice(0,60))}</span><div class="tr"><i class="${r.rate>=.5?'low':''}" style="width:${Math.round(r.rate*100)}%"></i></div><b>${Math.round(r.rate*100)}%</b></div>`).join('')+'<p class="tiny muted">Percentual de erro por assunto (semana quando há 3+ respostas, senão geral).</p>'+(withBtn&&rows.length?'<button class="btn primary" data-act="bk-micro">Micro-simulado dos 3 piores assuntos</button>':'')}
function lastJournal(topic){for(let i=S.journal.length-1;i>=0;i--){const j=S.journal[i];if(j.topic===topic&&j.text)return j}return null}
function capsuleHTML(topic){const j=lastJournal(topic);if(!j)return '';const d=new Date(j.ts).toLocaleDateString('pt-BR');
 return `<div class="card soft" style="border-left:3px solid var(--action)"><div class="tiny muted">Cápsula do tempo · ${d}</div><p class="small">Na última vez que você estudou <b>${esc(TMAP[topic].title.split(':')[0])}</b>, você escreveu: <i>“${esc(j.text)}”</i></p></div>`}

/* ----- execução da bateria ----- */
function startRun(mode,ids,opts){opts=opts||{};if(!ids.length){toast('Não há questões disponíveis para este filtro');return}
 RUN={sid:uid(),mode,topic:opts.topic||null,list:ids.slice(),i:0,res:[],sel:null,rev:false,qStart:Date.now(),t0:Date.now(),timed:opts.timed||0,stage:'q',lastAtt:null,sibs:new Set(opts.sibs||[]),abandon:false};view='banco';render();window.scrollTo(0,0)}
function runQ(){return qget(RUN.list[RUN.i])}
function confirmAnswer(auto){const q=runQ();if(!q||RUN.rev)return;if(!auto&&!RUN.sel)return;const sel=RUN.sel||null;const ok=sel===q.gab;const secs=Math.max(1,Math.round((Date.now()-RUN.qStart)/1000));
 const a={i:uid(),q:q.id,s:RUN.sid,o:sel,k:ok?1:0,t:Date.now(),d:secs,m:RUN.mode,x:RUN.i,w:null};addAttempt(a);RUN.lastAtt=a;RUN.rev=true;
 RUN.res.push({qid:q.id,sel,ok,secs,sib:RUN.sibs.has(q.id)});
 const tp=q.topic&&TMAP[q.topic]?T(q.topic):null;if(tp){tp.q++;if(ok)tp.hit++;if(tp.status==='nao')tp.status='estudando'}
 addXP(ok?4:2);commit(true);render()}
function finishRun(){RUN.stage='diag';const r=RUN.res;const n=r.length,c=r.filter(x=>x.ok).length,secs=r.reduce((a,x)=>a+x.secs,0);
 RUN.n=n;RUN.c=c;RUN.secs=secs;RUN.acc=n?Math.round(c*100/n):0;RUN.fat=fatigue(r);
 const tp={};r.forEach(x=>{const q=qget(x.qid);if(!q||!q.topic)return;const o=tp[q.topic]||(tp[q.topic]={q:0,h:0});o.q++;if(x.ok)o.h++});
 const ck=nowTask();Object.entries(tp).forEach(([t,o])=>S.qlog.push({id:uid(),ts:Date.now(),date:ymd(),hour:new Date().getHours(),subj:TMAP[t].subj,topic:t,q:o.q,h:0,hit:o.h,energy:ck?ck.energy:null}));
 S.qsessions.push({id:RUN.sid,ts:Date.now(),topic:RUN.topic,mode:RUN.mode,n,correct:c,secs,acc:RUN.acc,fatigue:!!RUN.fat});
 if(S.qsessions.length>300)S.qsessions=S.qsessions.slice(-300);
 if(n>=10)addXP(20);checkAch();commit(true);render();window.scrollTo(0,0)}
function fatigue(r){if(r.length<15)return null;const head=r.slice(0,r.length-5),tail=r.slice(-5);
 const acc=a=>a.filter(x=>x.ok).length/a.length,tm=a=>a.reduce((s,x)=>s+x.secs,0)/a.length;
 const dA=(acc(head)-acc(tail))*100,dT=(1-tm(tail)/tm(head))*100;
 if(dA>=25||(dA>=15&&dT>=35))return{dA:Math.round(dA),dT:Math.round(dT),head:Math.round(acc(head)*100),tail:Math.round(acc(tail)*100)};return null}
function reviewDays(acc,mood,clar){let d=acc>=85?7:acc>=70?5:acc>=50?3:1;if(mood==='cansado'||mood==='frustrado'||clar<=2)d=Math.max(1,Math.round(d*.4));else if(mood==='distraido')d=Math.max(1,Math.round(d*.7));return d}
function saveDiary(){const mood=RUN.mood,clar=RUN.clar;if(!mood||!clar){toast('Escolha o estado e a clareza (1 a 5)');return}
 const text=($('#jtxt').value||'').trim().slice(0,400);const topic=RUN.topic;const e={id:uid(),sid:RUN.sid,topic,ts:Date.now(),mood,clarity:clar,text,acc:RUN.acc,secs:RUN.secs,n:RUN.n};S.journal.push(e);if(S.journal.length>250)S.journal=S.journal.slice(-250);
 const qs=S.qsessions.find(x=>x.id===RUN.sid);if(qs)qs.journal=e.id;
 const hist=S.qsessions.filter(x=>x.id!==RUN.sid&&x.n>=10);const avg=hist.length?Math.round(hist.reduce((a,x)=>a+x.acc,0)/hist.length):70;
 let msg,kind;
 if(RUN.acc<50&&clar>=4){msg='Cuidado com as pegadinhas nesse tópico: sua confiança está alta, mas os detalhes derrubaram sua nota ('+RUN.acc+'%). Vamos revisar os erros?';kind='warn'}
 else if(RUN.acc>=80&&(mood==='frustrado'||clar<=2)){msg='Seu desempenho foi de '+RUN.acc+'%, acima da sua média'+(hist.length?' ('+avg+'%)':'')+'. A sensação de insegurança não bate com os resultados: o esforço está funcionando.';kind='ok'}
 else if(RUN.acc>=80){msg='Ótimo: '+RUN.acc+'% de acerto e confiança alinhada. Siga o cronograma de revisões.';kind='ok'}
 else{msg='Resultado de '+RUN.acc+'%. Revise as questões erradas e anote o que mais confundiu.';kind='info'}
 let nextDue=null;
 if(topic&&TMAP[topic]){const days=reviewDays(RUN.acc,mood,clar);S.reviews=S.reviews.filter(r=>!(r.topic===topic&&!r.done&&r.post));nextDue=addDays(ymd(),days);S.reviews.push({id:uid(),topic,due:nextDue,label:days+(days===1?' dia':' dias')+' após a bateria',q:10,done:false,post:true});RUN.days=days;RUN.adjusted=(mood==='cansado'||mood==='frustrado'||clar<=2)}
 RUN.insight={msg,kind,nextDue};RUN.stage='done';addXP(10);commit(true);render();window.scrollTo(0,0)}

/* ----- IA (opcional, via capacidade sample) ----- */
async function aiRun(prompt){const sm=await window.claude.use('sample');if(!sm)throw new Error('indisponível');return await sm.json(prompt)}
async function aiJustFor(qid){if(aiBusy)return;const q=qget(qid);aiBusy=true;toast('Gerando justificativas…');render();
 try{const p='Você é professor de concursos bancários (banca Cesgranrio). Explique, em português do Brasil, por que CADA alternativa da questão abaixo está certa ou errada, de forma objetiva (1 a 2 frases cada). O gabarito oficial é a alternativa '+q.gab+' e você deve respeitá-lo.\n\nQuestão: '+(q.texto_base?q.texto_base.slice(0,1500)+'\n':'')+q.enunciado+'\n'+Object.entries(q.alt).map(([k,v])=>k+') '+v).join('\n')+'\n\nResponda APENAS com JSON no formato {"'+Object.keys(q.alt).join('":"...","')+'":"..."}.';
  const r=await aiRun(p);const ks=Object.keys(q.alt);if(!ks.every(k=>typeof r[k]==='string'&&r[k].length>3))throw new Error('formato');
  S.aiJust=S.aiJust||{};S.aiJust[qid]=Object.fromEntries(ks.map(k=>[k,String(r[k]).slice(0,500)]));commit(true);toast('Justificativas geradas (IA)')}
 catch(e){toast('Não consegui gerar agora. Tente de novo.')}
 aiBusy=false;render()}
async function aiNewQuestions(refQ,k,topic,afterId){if(aiBusy)return;aiBusy=true;toast('Gerando '+(k>1?k+' questões':'questão')+' inédita'+(k>1?'s':'')+'…');render();
 try{const t=TMAP[topic];const p='Você é elaborador de questões da banca Cesgranrio para o concurso de Escriturário do Banco do Brasil (Agente Comercial). Crie '+k+' questão(ões) INÉDITA(S) de múltipla escolha com 5 alternativas (A a E), em português do Brasil, sobre o tópico "'+t.title+'" ('+SUBJ[t.subj].n+')'+(refQ?', testando exatamente a mesma regra, fórmula ou conceito desta questão-modelo (sem repetir o enunciado nem os valores):\n'+refQ.enunciado+'\n'+Object.entries(refQ.alt).map(([kk,v])=>kk+') '+v).join('\n')+'\nGabarito da questão-modelo: '+refQ.gab:'')+'.\nSe houver cálculo, confira a conta duas vezes: apenas uma alternativa pode estar correta. Responda APENAS com um array JSON, cada item no formato {"enunciado":"...","alt":{"A":"...","B":"...","C":"...","D":"...","E":"..."},"gab":"A","just":{"A":"...","B":"...","C":"...","D":"...","E":"..."}} em que just explica cada alternativa em 1 frase.';
  let r=await aiRun(p);if(!Array.isArray(r))r=[r];const made=[];
  r.forEach(x=>{if(!x||!x.enunciado||!x.alt||!'ABCDE'.split('').every(c=>typeof x.alt[c]==='string')||!'ABCDE'.includes(x.gab))return;
   const id='AI-'+uid();const q={id,source:'ia',disc:t.subj,assunto:t.title,fonte:'Gerada por IA (sem gabarito oficial; confira)',ano:null,type:'mc',texto_base:null,enunciado:String(x.enunciado).slice(0,1500),alt:Object.fromEntries('ABCDE'.split('').map(c=>[c,String(x.alt[c]).slice(0,400)])),gab:x.gab,just:x.just&&'ABCDE'.split('').every(c=>typeof x.just[c]==='string')?Object.fromEntries('ABCDE'.split('').map(c=>[c,String(x.just[c]).slice(0,400)])):null,comentario:null,topic,diff:refQ?refQ.diff:'medio',hasJust:!!x.just,ai:true};made.push(q)});
  if(!made.length)throw new Error('vazio');
  S.aiQs=(S.aiQs||[]).concat(made);if(S.aiQs.length>60)S.aiQs=S.aiQs.slice(-60);
  if(afterId&&RUN){RUN.list.splice(RUN.i+1,0,...made.map(m=>m.id));made.forEach(m=>RUN.sibs.delete(m.id))}
  commit(true);toast(made.length+' questão(ões) criada(s) por IA. Confira o gabarito com sua teoria.')}
 catch(e){toast('Não consegui gerar agora. Tente de novo.')}
 aiBusy=false;render()}

/* ----- telas ----- */
const paras=s=>String(s||'').split('\n').map(x=>esc(x)).join('<br>');
function resolutionHTML(q,sel){const keys=Object.keys(q.alt),ai=(S.aiJust||{})[q.id],just=q.just||ai,ce=q.type==='ce';
 let h='<div class="res stack" style="gap:8px"><h3>Resolução comentada</h3><div class="small">Gabarito'+(q.ai?' (gerado por IA, sem confirmação oficial)':' oficial')+': <b>'+(ce?q.alt[q.gab].toUpperCase():q.gab)+'</b>'+(sel&&sel!==q.gab?' · você marcou <b style="color:var(--danger)">'+(ce?q.alt[sel]:sel)+'</b>':sel?'':' · sem resposta')+'</div>';
 if(just&&!ce){h+=keys.map(k=>`<div class="rj ${k===q.gab?'ok':'bad'}"><b class="small">${k}) ${k===q.gab?'Correta':'Incorreta'}${k===sel&&k!==q.gab?' · sua resposta':''}</b><p class="small">${esc(stripPre(just[k]))}</p></div>`).join('');if(!q.just&&ai)h+='<p class="tiny muted">Justificativas geradas por IA: confira com sua teoria.</p>'}
 if(q.comentario)h+=`<div class="rj gen"><b class="small">${just&&!ce?'Comentário geral':ce?'Comentário':'Comentário da fonte'}</b><p class="small">${paras(q.comentario)}</p></div>`;
 if(!just&&!ce){h+='<p class="small muted">Esta fonte traz comentário geral, sem explicar cada alternativa.</p>'+(AI_OK?`<button class="btn sm" data-act="bk-aijust" ${aiBusy?'disabled':''}>Gerar justificativa por alternativa (IA)</button>`:'')}
 if(!q.comentario&&!just)h+='<p class="small muted">Sem comentário disponível para esta questão.</p>';
 return h+'</div>'}
function vRun(){
 if(RUN.stage==='diag')return vDiag();if(RUN.stage==='diary')return vDiary();if(RUN.stage==='done')return vDone();
 const q=runQ(),total=RUN.list.length,ce=q.type==='ce',keys=Object.keys(q.alt),last=RUN.i>=total-1;
 const wrong=RUN.rev&&RUN.sel!==q.gab;
 return `<section class="card stack"><div class="row between"><span class="label">${MODE_L[RUN.mode]}</span><span class="row"><span class="pill" id="qt" ${RUN.timed?'':'hidden'}></span><span class="pill">Questão ${RUN.i+1} de ${total}</span></span></div>
  <div class="bar"><i style="width:${Math.round(RUN.i*100/total)}%"></i></div>
  <div class="row"><span class="pill">${esc(SUBJ[q.disc].s)}</span>${q.topic&&TMAP[q.topic]?`<span class="pill" title="${esc(TMAP[q.topic].title)}">${esc(TMAP[q.topic].title.split(':')[0].slice(0,38))}</span>`:''}<span class="pill">${DIFF_L[q.diff]||''}</span>${RUN.sibs.has(q.id)?'<span class="pill warn">tópico irmão</span>':''}${q.ai?'<span class="pill bad">gerada por IA</span>':''}</div>
  ${q.texto_base?`<details open><summary class="small muted" style="cursor:pointer">Texto de apoio</summary><div class="passage">${paras(q.texto_base)}</div></details>`:''}
  <div class="qtext">${paras(q.enunciado)}</div>
  <div class="stack" style="gap:8px" role="radiogroup">${keys.map(k=>{let cls='';if(RUN.rev){if(k===q.gab)cls='good';else if(k===RUN.sel)cls='bad'}return `<button class="opt ${cls}" role="radio" aria-checked="${RUN.sel===k}" aria-pressed="${RUN.sel===k}" data-act="bk-sel" data-k="${k}" ${RUN.rev?'disabled':''}><b>${ce?(k==='A'?'C':'E'):k}</b><span>${esc(q.alt[k])}</span></button>`}).join('')}</div>
  ${RUN.rev?'':`<div class="row"><button class="btn primary" data-act="bk-confirm" ${RUN.sel?'':'disabled'}>Confirmar resposta</button><button class="btn ghost" data-act="bk-abort">Encerrar</button></div><p class="tiny muted">Dica: teclas ${ce?'C/E':'A a E'} escolhem e Enter confirma.</p>`}
 </section>
 ${RUN.rev?`<section class="card stack">${resolutionHTML(q,RUN.sel)}
  ${wrong&&RUN.lastAtt&&!RUN.lastAtt.w?`<div class="stack" style="gap:6px"><span class="small muted">Por que você errou? (1 toque)</span><div class="seg">${WHY.map(w=>`<button data-act="bk-why" data-k="${w[0]}">${w[1]}</button>`).join('')}</div></div>`:wrong&&RUN.lastAtt?`<span class="pill">Motivo: ${esc((WHY.find(w=>w[0]===RUN.lastAtt.w)||[])[1]||'')}</span>`:''}
  <div class="row">${AI_OK&&q.topic&&TMAP[q.topic]&&!q.ai?`<button class="btn sm" data-act="bk-aisim" ${aiBusy?'disabled':''}>Gerar questão inédita semelhante (IA)</button>`:''}<button class="btn sm" data-act="stuck" data-topic="${q.topic||''}">Travei nessa questão</button></div>
  <button class="btn primary" data-act="bk-next">${last?'Ver diagnóstico':'Próxima questão'}</button></section>`:''}`}
function vDiag(){const r=RUN.res,wrong=r.filter(x=>!x.ok);const byTopic={};wrong.forEach(x=>{const q=qget(x.qid);if(q&&q.topic)byTopic[q.topic]=(byTopic[q.topic]||0)+1});
 const reasons={};RUN.res.forEach((x,i)=>{});const wAt=AT.filter(a=>a.s===RUN.sid&&!a.k&&a.w);const rc={};wAt.forEach(a=>rc[a.w]=(rc[a.w]||0)+1);
 return `<section class="card stack"><h2>Diagnóstico</h2><div class="row between"><div><b style="font-size:30px">${RUN.acc}%</b> <span class="muted">${RUN.c} de ${RUN.n} certas</span></div><div class="small muted">Tempo ${fmtMin(RUN.secs/60)} · média ${r.length?Math.round(RUN.secs/r.length):0}s por questão</div></div>
  <div class="dots" aria-label="Resultado por questão">${r.map((x,i)=>`<i class="${x.ok?'g':'r'}" title="Questão ${i+1}: ${x.ok?'certa':'errada'} (${x.secs}s)"></i>`).join('')}</div>
  ${RUN.fat?`<div class="card soft small" style="border-left:3px solid var(--warn)">Seu rendimento caiu nas últimas 5 questões (de ${RUN.fat.head}% para ${RUN.fat.tail}%${RUN.fat.dT>0?', com '+RUN.fat.dT+'% menos tempo por questão':''}). Na próxima sessão, tente blocos de 15 questões ou uma pausa de 3 minutos na metade.</div>`:''}
  ${Object.keys(rc).length?`<div class="row">${WHY.filter(w=>rc[w[0]]).map(w=>`<span class="pill">${w[1]}: ${rc[w[0]]}</span>`).join('')}</div>`:''}
  ${wrong.length?`<div class="stack" style="gap:6px"><h3>Para rever</h3>${Object.entries(byTopic).map(([t,n])=>`<div class="small">${dotc(TMAP[t].subj)} ${esc(TMAP[t].title.slice(0,70))} <span class="muted">· ${n} erro(s)</span></div>`).join('')}</div>`:'<p class="small">Nenhum erro. As questões acertadas saem da fila de revisão conforme a regra escolhida.</p>'}
  <div class="row">${wrong.length?'<button class="btn" data-act="bk-redo">Refazer as erradas agora</button>':''}${RUN.mode==='fechamento'?'<button class="btn primary" data-act="bk-diary">Continuar: diário (30 s)</button>':'<button class="btn primary" data-act="bk-end">Concluir</button>'}</div></section>`}
function vDiary(){const t=RUN.topic;return `<section class="card stack"><h2>Diário de fechamento</h2><p class="small muted">Leva 30 segundos. Suas palavras voltam como lembrete na próxima vez que estudar este assunto.</p>
  <div class="stack" style="gap:6px"><span class="small muted">Como você se sentiu?</span><div class="seg">${MOODS.map(m=>`<button data-act="bk-mood" data-k="${m[0]}" aria-pressed="${RUN.mood===m[0]}">${m[1]}</button>`).join('')}</div></div>
  <div class="stack" style="gap:6px"><span class="small muted">Clareza sobre o assunto (1 confuso, 5 domino)</span><div class="seg">${[1,2,3,4,5].map(n=>`<button data-act="bk-clar" data-k="${n}" aria-pressed="${RUN.clar===n}">${n}</button>`).join('')}</div></div>
  <label class="f">O que travou hoje ou qual foi o maior insight desse assunto?<textarea id="jtxt" maxlength="400" placeholder="Ex.: Converter a taxa mensal para anual antes de aplicar a fórmula">${esc(RUN.jtxt||'')}</textarea></label>
  <div class="row"><button class="btn primary" data-act="bk-diary-save">Salvar e fechar</button><button class="btn ghost" data-act="bk-end">Pular</button></div></section>`}
function vDone(){const i=RUN.insight;return `<section class="card stack"><h2>Sessão encerrada</h2>
  <div class="card soft small" style="border-left:3px solid var(--${i.kind==='warn'?'warn':i.kind==='ok'?'good':'accent'})">${esc(i.msg)}</div>
  ${i.nextDue?`<p class="small">Próxima revisão deste assunto: <b>${i.nextDue.split('-').reverse().join('/')}</b>${RUN.adjusted?' (antecipada porque o esforço foi alto)':''}.</p>`:''}
  <div class="row">${RUN.res.some(x=>!x.ok)?'<button class="btn" data-act="bk-redo">Refazer as erradas</button>':''}<button class="btn primary" data-act="bk-end">Voltar ao banco</button></div></section>`}

function vBanco(){
 if(QB_STATE==='load')return '<section class="card muted">Carregando banco de questões…</section>';
 if(QB_STATE==='err')return '<section class="card stack"><h2>Banco de questões</h2><p class="muted">Não consegui carregar o arquivo de questões (questions.json). Atualize a página; se continuar, abra o link de novo.</p></section>';
 if(RUN)return vRun();
 const st=qstates(),all=allQ(),seen=Object.keys(st).length;const at=AT.length,hit=AT.filter(a=>a.k).length;
 const topic=(subView.bk&&subView.bk.topic)||defaultBkTopic();const info=batteryInfo(topic);
 const fd=subView.bkd||'';const ep=errorPool(fd||null);
 const qsec=S.settings.qsec||180,timedErr=S.settings.timedErr!==false,srs=S.settings.srs!==false;
 const short=info.total<20;
 const opts=ORDER.map(k=>`<optgroup label="${esc(SUBJ[k].n)}">${TOPICS.filter(t=>t.subj===k).map(t=>{const n=all.filter(q=>q.topic===t.id).length;return `<option value="${t.id}" ${t.id===topic?'selected':''}>${esc(t.title.slice(0,64))} (${n})</option>`}).join('')}</optgroup>`).join('');
 const hist=S.qsessions.slice(-5).reverse();
 return `<section class="card stack"><div class="row between"><h2>Banco de questões</h2><span class="pill">${all.length} questões</span></div>
  <div class="small muted">${at?`Você respondeu ${at} (${Math.round(hit*100/at)}% de acerto) em ${seen} questões diferentes.`:'Comece por uma bateria de fechamento ou pela prática livre.'} Fontes: Cesgranrio, prova BB 2021 comentada e questões Certo/Errado. Dificuldade estimada pelo app.</div></section>
 <section class="card stack"><h3>Sessão de fechamento · 20 questões</h3><p class="small muted">Use logo depois de estudar um assunto. Prioriza questões inéditas para você.</p>
  <label class="f">Assunto estudado<select data-act-change="bk-topic">${opts}</select></label>
  <div class="small">${info.newT} inédita(s) e ${info.wrongT} errada(s) neste assunto${info.sib?`, mais ${info.sib} de assuntos irmãos`:''}.</div>
  ${short?`<p class="small" style="color:var(--warn)">O banco só tem ${info.total} questão(ões) para completar 20 nesta disciplina.${AI_OK?' Você pode completar com questões geradas por IA.':''}</p>`:''}
  ${capsuleHTML(topic)}
  <div class="row"><button class="btn go" style="font-size:16px;padding:13px" data-act="bk-start" data-topic="${topic}" ${info.total?'':'disabled'}>Iniciar bateria${info.total<20?' ('+info.total+')':' de 20'}</button></div>
  ${short&&AI_OK?`<button class="btn" data-act="bk-aifill" data-topic="${topic}" ${aiBusy?'disabled':''}>Completar com questões de IA (+${Math.min(8,20-info.total)})</button>`:''}</section>
 <section class="card stack"><h3>Simulado de erros</h3><p class="small muted">Reúne as questões cuja última tentativa foi errada${srs?' e as que já voltaram do intervalo de revisão':''}. Acertar tira a questão da fila${srs?' só depois de 3 acertos espaçados (1, 3 e 7 dias)':''}.</p>
  <div class="row"><span class="pill ${ep.ids.length?'warn':''}">${ep.ids.length} pendente(s)</span><span class="pill">${ep.wrongNow} errada(s) na última vez</span>${srs?`<span class="pill">${ep.due} vencida(s) no ciclo</span><span class="pill">${ep.wait} aguardando</span>`:''}<span class="pill ok">${ep.mastered} dominada(s)</span></div>
  <label class="f">Disciplina<select data-act-change="bk-disc"><option value="">Todas com pendência</option>${ORDER.map(k=>`<option value="${k}" ${fd===k?'selected':''}>${esc(SUBJ[k].s)} (${errorPool(k).ids.length})</option>`).join('')}</select></label>
  <label class="row small" style="cursor:pointer"><input type="checkbox" data-act-change="bk-srs" ${srs?'checked':''}> Repetição espaçada (1, 3 e 7 dias)</label>
  <label class="row small" style="cursor:pointer"><input type="checkbox" data-act-change="bk-timed" ${timedErr?'checked':''}> Contra o relógio (${Math.round(qsec/60)} min por questão, média da banca)</label>
  <button class="btn primary" data-act="bk-err" ${ep.ids.length?'':'disabled'}>Gerar simulado de erros (${Math.min(30,ep.ids.length)})</button></section>
 <section class="card stack"><h3>Termômetro de assuntos críticos</h3>${thermoHTML(true)}</section>
 <section class="card stack"><h3>Prática livre</h3>
  <div class="row"><select data-act-change="bk-fdisc" style="flex:1;min-width:130px"><option value="">Todas as disciplinas</option>${ORDER.map(k=>`<option value="${k}" ${(subView.fd||'')===k?'selected':''}>${esc(SUBJ[k].s)}</option>`).join('')}</select>
  <select data-act-change="bk-fdiff" style="flex:1;min-width:110px"><option value="">Toda dificuldade</option>${Object.entries(DIFF_L).map(([k,v])=>`<option value="${k}" ${(subView.fdf||'')===k?'selected':''}>${v}</option>`).join('')}</select></div>
  <button class="btn" data-act="bk-free">Praticar 10 questões</button></section>
 ${hist.length?`<section class="card stack"><h3>Últimas baterias</h3>${hist.map(h=>`<div class="topic" style="grid-template-columns:1fr auto"><div class="t" style="cursor:default">${esc(MODE_L[h.mode]||h.mode)}${h.topic&&TMAP[h.topic]?' · '+esc(TMAP[h.topic].title.split(':')[0].slice(0,40)):''}<div class="tiny muted">${new Date(h.ts).toLocaleDateString('pt-BR')} · ${h.n} questões · ${fmtMin(h.secs/60)}</div></div><span class="pill ${h.acc>=70?'ok':'warn'}">${h.acc}%</span></div>`).join('')}</section>`:''}`}
function defaultBkTopic(){if(A){const seg=A.plan[A.segIdx];if(seg&&seg.topic)return seg.topic}const ls=S.sessions[S.sessions.length-1];if(ls&&ls.topic&&TMAP[ls.topic])return ls.topic;const est=TOPICS.find(t=>(S.topics[t.id]||{}).status==='estudando');return est?est.id:'BANC-0'}

function bankChange(el){const a=el.dataset&&el.dataset.actChange;if(!a||a.indexOf('bk-')!==0)return false;
 if(a==='bk-topic'){subView.bk={topic:el.value};render()}
 else if(a==='bk-disc'){subView.bkd=el.value;render()}
 else if(a==='bk-srs'){S.settings.srs=el.checked;commit()}
 else if(a==='bk-timed'){S.settings.timedErr=el.checked;commit()}
 else if(a==='bk-fdisc'){subView.fd=el.value;render()}
 else if(a==='bk-fdiff'){subView.fdf=el.value;render()}
 return true}
function bankAct(act,d){
 switch(act){
 case 'bk-start':{const ids=pickBattery(d.topic,20);const sibs=ids.filter(id=>qget(id).topic!==d.topic);startRun('fechamento',ids,{topic:d.topic,sibs});break}
 case 'bk-err':{const fd=subView.bkd||'';const ep=errorPool(fd||null);let ids=shuffle(ep.ids).slice(0,30);startRun('erros',ids,{timed:S.settings.timedErr!==false?(S.settings.qsec||180):0,topic:null});break}
 case 'bk-micro':{const rows=thermo().slice(0,3);if(!rows.length){toast('Sem dados suficientes');break}const st=qstates();let ids=[];rows.forEach(r=>{const pick=pickBattery(r.topic,4);ids=ids.concat(pick)});ids=[...new Set(ids)];startRun('micro',shuffle(ids),{});break}
 case 'bk-free':{const st=qstates();let pool=allQ().filter(q=>(!subView.fd||q.disc===subView.fd)&&(!subView.fdf||q.diff===subView.fdf));const nw=shuffle(pool.filter(q=>!st[q.id])),ol=shuffle(pool.filter(q=>st[q.id]));startRun('livre',nw.concat(ol).slice(0,10).map(q=>q.id),{});break}
 case 'bk-sel':if(RUN&&!RUN.rev){RUN.sel=d.k;render()}break;
 case 'bk-confirm':confirmAnswer(false);break;
 case 'bk-why':{if(RUN&&RUN.lastAtt){RUN.lastAtt.w=d.k;saveAT();dirtyWeeks.add(wkKey(RUN.lastAtt.t));schedPushAT();render()}break}
 case 'bk-next':if(RUN.i>=RUN.list.length-1)finishRun();else{RUN.i++;RUN.sel=null;RUN.rev=false;RUN.lastAtt=null;RUN.qStart=Date.now();render();window.scrollTo(0,0)}break;
 case 'bk-abort':if(RUN.res.length)finishRun();else{RUN=null;render()}break;
 case 'bk-redo':{const ids=RUN.res.filter(x=>!x.ok).map(x=>x.qid);const mode=RUN.mode==='fechamento'?'erros':RUN.mode;startRun(mode,ids,{topic:RUN.topic,timed:0});break}
 case 'bk-diary':RUN.stage='diary';render();break;
 case 'bk-mood':RUN.jtxt=($('#jtxt')||{}).value||RUN.jtxt;RUN.mood=d.k;render();break;
 case 'bk-clar':RUN.jtxt=($('#jtxt')||{}).value||RUN.jtxt;RUN.clar=+d.k;render();break;
 case 'bk-diary-save':saveDiary();break;
 case 'bk-end':RUN=null;render();window.scrollTo(0,0);break;
 case 'bk-aijust':aiJustFor(runQ().id);break;
 case 'bk-aisim':{const q=runQ();aiNewQuestions(q,1,q.topic,true);break}
 case 'bk-aifill':aiNewQuestions(null,Math.min(8,20-batteryInfo(d.topic).total),d.topic,false);break;
 }}
setInterval(()=>{if(!RUN||RUN.stage!=='q'||!RUN.timed||RUN.rev||view!=='banco')return;const el=$('#qt');if(!el)return;const left=RUN.timed-(Date.now()-RUN.qStart)/1000;el.textContent='⏱ '+fmtClock(left);el.className='pill'+(left<30?' bad':'');if(left<=0)confirmAnswer(true)},500);
function bankKey(ev){if(!RUN||RUN.stage!=='q'||view!=='banco'||$('#modalRoot').children.length)return;const tg=ev.target.tagName;if(/INPUT|TEXTAREA|SELECT/.test(tg))return;const q=runQ();if(!q)return;
 if(ev.key==='Enter'){if(!RUN.rev)confirmAnswer(false);else bankAct('bk-next',{});return}
 if(RUN.rev)return;let k=ev.key.toUpperCase();if(q.type==='ce')k=k==='C'?'A':k==='E'?'B':'';if(k&&q.alt[k]){RUN.sel=k;render()}}
