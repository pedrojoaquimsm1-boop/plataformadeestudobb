// Neon Auth and Data API. All database access uses the authenticated user's JWT.
const ENV=window.__ENV||{};
const root=document.getElementById('auth-root');
try{document.documentElement.setAttribute('data-theme',localStorage.getItem('pjsf_theme')||'dark')}catch{}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const msg=e=>e.status===401?'E-mail ou senha inválidos.':e.status===429?'Muitas tentativas. Aguarde.':'Não foi possível concluir. Tente novamente.';
async function call(path,body){
 const res=await fetch(ENV.NEON_AUTH_URL+path,{credentials:'include',method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!res.ok)throw Object.assign(new Error('Auth '+res.status),{status:res.status});
 return res.json();
}
async function main(){
 root.hidden=false;
 if(!ENV.NEON_AUTH_URL||!ENV.NEON_DATA_API_URL){root.textContent='Serviço de login não configurado.';return;}
 let started=false;
 async function enter(){
 const session=await call('/get-session');
 const user=session?.user;
 if(!user)throw new Error('Sessão indisponível. Confirme seu e-mail e entre novamente.');
 if(started)return;
 const uid=user.id;
 async function data(query,body){
 const jwt=await call('/token');
 if(!jwt.token)throw new Error('Token indisponível');
 const res=await fetch(ENV.NEON_DATA_API_URL+'/pj_study_progress'+query,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+jwt.token,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:body?JSON.stringify(body):undefined});
 if(!res.ok)throw new Error('Data API '+res.status);
 return body?undefined:res.json();
 }
 const filter='user_id=eq.'+encodeURIComponent(uid);
 const save=(key,payload)=>data('?on_conflict=user_id,document_key',{user_id:uid,document_key:key,payload,updated_at:new Date().toISOString()});
 function watch(query,transform,cb,err){let active=true,last;let running=false;async function poll(){if(!active||running)return;running=true;try{const rows=await data(query);const next=JSON.stringify(rows);if(active&&next!==last){last=next;cb(transform(rows));}}catch(e){if(active&&err)err(e);}finally{running=false;}}poll();const timer=setInterval(poll,10000);return()=>{active=false;clearInterval(timer);};}
 const ref={set:o=>save('main',o),onSnapshot:(cb,err)=>watch('?'+filter+'&document_key=eq.main',rows=>({exists:!!rows.length,data:()=>rows[0]?.payload}),cb,err),collection:n=>({doc:id=>({set:o=>save(n+'/'+id,o)}),onSnapshot:(cb,err)=>watch('?'+filter+'&document_key=like.'+encodeURIComponent(n+'/*'),rows=>({docs:rows.map(d=>({data:()=>d.payload}))}),cb,err)})};
 window.PJ_AUTH={uid,name:user.name||'',email:user.email||'',photo:user.image||'',ref,signOut:async()=>{await call('/sign-out',{});location.reload();}};
 started=true;document.body.classList.remove('gated');root.hidden=true;window.PJ_START();
 }
  function render() {
    root.hidden = false; document.body.classList.add('gated');
    let mode = new URLSearchParams(location.search).has('token') ? 'reset' : 'in';
    const draw = (note) => {
      const reset = mode === 'reset'; const forgot = mode === 'forgot';
      root.innerHTML = `<div class="au">
        <div><span class="brand-l">PJ STUDY FLOW</span><h1 style="margin-top:14px">${reset ? 'Nova senha' : forgot ? 'Recuperar senha' : mode === 'up' ? 'Criar conta' : 'Entrar'}</h1>
        <p class="sub">${forgot ? 'Enviaremos um link para você criar uma nova senha.' : 'Plataforma de estudos para o concurso do Banco do Brasil.'}</p></div>
        ${forgot ? '' : `<div class="tabs-a" role="tablist"><button role="tab" data-m="in" aria-selected="${mode === 'in'}">Entrar</button><button role="tab" data-m="up" aria-selected="${mode === 'up'}">Criar conta</button></div>`}
        <div id="au-note" role="status" aria-live="polite">${note || ''}</div>
        <form novalidate>
          ${mode === 'up' ? '<label>Nome completo<input name="name" autocomplete="name" maxlength="60"><span class="fe"></span></label>' : ''}
          <label>E-mail<input name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none"><span class="fe"></span></label>
          ${forgot ? '' : `<label>Senha<span class="pw"><input name="pw" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}"><button type="button" data-eye aria-label="Mostrar senha">Mostrar</button></span><span class="fe"></span></label>`}
          ${mode === 'up' ? '<label>Confirmar senha<span class="pw"><input name="pw2" type="password" autocomplete="new-password"></span><span class="fe"></span></label>' : ''}
          <button class="btn-a primary" type="submit">${reset ? 'Salvar senha' : forgot ? 'Enviar link' : mode === 'up' ? 'Criar conta' : 'Entrar'}</button>
          ${mode === 'in' ? '<button type="button" class="link-a" data-m="forgot">Esqueci minha senha</button>' : ''}
          ${forgot ? '<button type="button" class="link-a" data-m="in">Voltar para o login</button>' : ''}
        </form>
        ${forgot ? '' : '<div class="or">ou</div><button class="btn-a" id="gbtn" type="button">Continuar com Google</button>'}
      </div>`;
      const q = s => root.querySelector(s), form = q('form');
      const busy = (on, btn) => { root.querySelectorAll('button,input').forEach(x => x.disabled = on); if (btn) { if (on) { btn.dataset.t = btn.textContent; btn.innerHTML = '<span class="spin" aria-hidden="true"></span> Aguarde'; } else btn.textContent = btn.dataset.t || btn.textContent; } };
      const fe = (name, text) => { const i = form.elements[name]; if (!i) return; const s = i.closest('label').querySelector('.fe'); s.textContent = text || ''; i.setAttribute('aria-invalid', text ? 'true' : 'false'); };
      const err = t => { q('#au-note').innerHTML = `<div class="msg err">${esc(t)}</div>`; };
      root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
      root.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const i = b.previousElementSibling; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha'); });
      const first = form.elements[0]; if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
      form.onsubmit = async ev => {
        ev.preventDefault(); const v = n => (form.elements[n] ? form.elements[n].value : ''); const btn = q('button[type=submit]');
        let bad = false;
        ['name', 'email', 'pw', 'pw2'].forEach(n => fe(n, ''));
        if (mode === 'up' && v('name').trim().split(/\s+/).filter(Boolean).length < 2) { fe('name', 'Informe nome e sobrenome.'); bad = true; }
        if (!reset && !okEmail(v('email').trim())) { fe('email', 'Digite um e-mail válido.'); bad = true; }
        if (!forgot && v('pw').length < 8) { fe('pw', 'A senha precisa ter pelo menos 8 caracteres.'); bad = true; }
        if (mode === 'up' && v('pw') !== v('pw2')) { fe('pw2', 'As senhas não são iguais.'); bad = true; }
        if (bad) return;
        busy(true, btn);
        try {
          const email = v('email').trim(); if(reset){ await call('/reset-password',{newPassword:v('pw'),token:new URLSearchParams(location.search).get('token')}); history.replaceState(null,'',location.pathname); mode='in'; draw('<div class="msg ok">Senha atualizada.</div>'); return; }
          if (forgot) {
            await call('/request-password-reset',{email,redirectTo:location.origin+location.pathname});
            busy(false, btn); mode = 'in'; draw('<div class="msg ok">Se existir uma conta com esse e-mail, enviamos o link de redefinição. Confira também o spam.</div>'); return;
          }
          if (mode === 'up') await call('/sign-up/email',{email,password:v('pw'),name:v('name').trim()}); else await call('/sign-in/email',{email,password:v('pw')}); await enter();
          // onAuthStateChanged inicia o app
        } catch (e) { busy(false, btn); err(msg(e)); }
      };
      const g = q('#gbtn');
      if (g) g.onclick = async () => { busy(true, g); try { const result=await call('/sign-in/social',{provider:'google',callbackURL:location.origin+location.pathname}); if(result.url) location.assign(result.url); else await enter(); } catch (e) { busy(false, g); if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') err(msg(e)); } };
    };
    draw();
  }
 if(new URLSearchParams(location.search).has('token'))render();else try{await enter()}catch{render()}
}
main();
