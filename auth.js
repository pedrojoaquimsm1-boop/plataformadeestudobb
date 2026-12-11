// Autenticação (Firebase Auth) + sincronização (Firestore) para a versão hospedada.
// Sem configuração (env.js vazio): o app abre em modo local, sem login.
const ENV = window.__ENV || {};
const V = '10.14.1', CDN = 'https://www.gstatic.com/firebasejs/' + V + '/';
try { document.documentElement.setAttribute('data-theme', localStorage.getItem('pjsf_theme') || 'dark'); } catch (e) { document.documentElement.setAttribute('data-theme', 'dark'); }
const root = document.getElementById('auth-root');
const start = () => { document.body.classList.remove('gated'); root.hidden = true; window.PJ_START(); };

const ERR = {
  'auth/invalid-credential': 'E-mail ou senha inválidos.',
  'auth/wrong-password': 'E-mail ou senha inválidos.',
  'auth/user-not-found': 'E-mail ou senha inválidos.',
  'auth/invalid-email': 'Digite um e-mail válido.',
  'auth/email-already-in-use': 'Este e-mail já está em uso. Tente entrar ou recuperar a senha.',
  'auth/weak-password': 'Senha muito fraca. Use pelo menos 6 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet. Verifique e tente de novo.',
  'auth/user-disabled': 'Esta conta foi desativada.',
  'auth/popup-closed-by-user': 'Login com Google cancelado.',
  'auth/cancelled-popup-request': 'Login com Google cancelado.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups e tente de novo.',
  'auth/operation-not-allowed': 'Este método de login não está habilitado no Firebase.',
  'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase (Authentication > Configurações > Domínios autorizados).',
};
const msg = e => ERR[e && e.code] || 'Não foi possível concluir. Tente novamente.';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const okEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

async function main() {
  if (!ENV.FIREBASE_API_KEY || !ENV.FIREBASE_PROJECT_ID) { console.warn('Firebase não configurado: modo local, sem login.'); return start(); }
  root.hidden = false; root.innerHTML = '<div class="au"><span class="brand-l">PJ STUDY FLOW</span><p class="sub" role="status">Carregando…</p></div>';
  let fb;
  try {
    const [app, auth, fs] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
    fb = { app, auth, fs };
  } catch (e) { root.innerHTML = '<div class="au"><span class="brand-l">PJ STUDY FLOW</span><div class="msg err">Não consegui carregar o serviço de login. Verifique a internet e recarregue a página.</div></div>'; return; }
  const a = fb.auth, f = fb.fs;
  const app = fb.app.initializeApp({ apiKey: ENV.FIREBASE_API_KEY, authDomain: ENV.FIREBASE_AUTH_DOMAIN, projectId: ENV.FIREBASE_PROJECT_ID, storageBucket: ENV.FIREBASE_STORAGE_BUCKET, messagingSenderId: ENV.FIREBASE_MESSAGING_SENDER_ID, appId: ENV.FIREBASE_APP_ID });
  const auth = a.getAuth(app); auth.languageCode = 'pt-BR';
  const dbx = f.getFirestore(app);
  let started = false;
  a.onAuthStateChanged(auth, user => {
    if (user) {
      if (started) return; started = true;
      const docRef = f.doc(dbx, 'users', user.uid, 'pjstudy', 'main');
      // Adaptador com a mesma interface usada pelo app (doc.set / onSnapshot / collection().doc().set).
      const ref = {
        set: o => f.setDoc(docRef, o),
        onSnapshot: (cb, err) => f.onSnapshot(docRef, s => cb({ exists: s.exists(), data: () => s.data() }), err),
        collection: n => ({
          doc: id => ({ set: o => f.setDoc(f.doc(docRef, n, id), o) }),
          onSnapshot: (cb, err) => f.onSnapshot(f.collection(docRef, n), s => cb({ docs: s.docs.map(d => ({ data: () => d.data() })) }), err),
        }),
      };
      window.PJ_AUTH = { uid: user.uid, name: user.displayName || '', email: user.email || '', photo: user.photoURL || '', ref, signOut: async () => { await a.signOut(auth); location.reload(); } };
      start();
    } else { started = false; render(); }
  });

  function render() {
    root.hidden = false; document.body.classList.add('gated');
    let mode = 'in';
    const draw = (note) => {
      const forgot = mode === 'forgot';
      root.innerHTML = `<div class="au">
        <div><span class="brand-l">PJ STUDY FLOW</span><h1 style="margin-top:14px">${forgot ? 'Recuperar senha' : mode === 'up' ? 'Criar conta' : 'Entrar'}</h1>
        <p class="sub">${forgot ? 'Enviaremos um link para você criar uma nova senha.' : 'Plataforma de estudos para o concurso do Banco do Brasil.'}</p></div>
        ${forgot ? '' : `<div class="tabs-a" role="tablist"><button role="tab" data-m="in" aria-selected="${mode === 'in'}">Entrar</button><button role="tab" data-m="up" aria-selected="${mode === 'up'}">Criar conta</button></div>`}
        <div id="au-note" role="status" aria-live="polite">${note || ''}</div>
        <form novalidate>
          ${mode === 'up' ? '<label>Nome completo<input name="name" autocomplete="name" maxlength="60"><span class="fe"></span></label>' : ''}
          <label>E-mail<input name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none"><span class="fe"></span></label>
          ${forgot ? '' : `<label>Senha<span class="pw"><input name="pw" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}"><button type="button" data-eye aria-label="Mostrar senha">Mostrar</button></span><span class="fe"></span></label>`}
          ${mode === 'up' ? '<label>Confirmar senha<span class="pw"><input name="pw2" type="password" autocomplete="new-password"></span><span class="fe"></span></label>' : ''}
          <button class="btn-a primary" type="submit">${forgot ? 'Enviar link' : mode === 'up' ? 'Criar conta' : 'Entrar'}</button>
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
        if (!okEmail(v('email').trim())) { fe('email', 'Digite um e-mail válido.'); bad = true; }
        if (!forgot && v('pw').length < 6) { fe('pw', 'A senha precisa ter pelo menos 6 caracteres.'); bad = true; }
        if (mode === 'up' && v('pw') !== v('pw2')) { fe('pw2', 'As senhas não são iguais.'); bad = true; }
        if (bad) return;
        busy(true, btn);
        try {
          const email = v('email').trim();
          if (forgot) {
            try { await a.sendPasswordResetEmail(auth, email); } catch (e) { if (e.code && e.code !== 'auth/user-not-found') throw e; }
            busy(false, btn); mode = 'in'; draw('<div class="msg ok">Se existir uma conta com esse e-mail, enviamos o link de redefinição. Confira também o spam.</div>'); return;
          }
          if (mode === 'up') { const c = await a.createUserWithEmailAndPassword(auth, email, v('pw')); await a.updateProfile(c.user, { displayName: v('name').trim() }); }
          else await a.signInWithEmailAndPassword(auth, email, v('pw'));
          // onAuthStateChanged inicia o app
        } catch (e) { busy(false, btn); err(msg(e)); }
      };
      const g = q('#gbtn');
      if (g) g.onclick = async () => { busy(true, g); try { await a.signInWithPopup(auth, new a.GoogleAuthProvider()); } catch (e) { busy(false, g); if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') err(msg(e)); } };
    };
    draw();
  }
}
main();
