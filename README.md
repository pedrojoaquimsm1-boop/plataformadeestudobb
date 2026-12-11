# Plataforma de Estudo BB (PJ Study Flow)

Gerenciador de estudos gamificado para o concurso Banco do Brasil, Escriturário Agente Comercial (Cesgranrio): ciclo de estudo adaptado à energia, edital verticalizado, teoria da apostila por tópico, banco de questões (340), revisões espaçadas, caderno de erros, relato diário do estudo e painel de desempenho.

## Estrutura
- `index.html`: o app (site estático, gerado por `python3 build/make_index.py` a partir de `app/pj-study-flow.html`).
- `auth.js` / `auth.css`: login, criação de conta e recuperação de senha (Firebase Authentication) e sincronização (Firestore).
- `build.mjs`: gera `env.js` com a configuração pública do Firebase a partir das variáveis de ambiente.
- `questions.json`, `theory.json`: banco de questões e teoria.
- `firestore.rules`: regras de segurança (cada aluno acessa só os próprios dados).
- `build/`: scripts que geram os dados e o CSS.

## Configurar o login (Firebase) em 5 passos
1. **Criar o projeto:** https://console.firebase.google.com > Adicionar projeto.
2. **Ativar a autenticação:** Build > Authentication > Começar > Método de login: ative **E-mail/senha** e, se quiser, **Google**.
3. **Domínios autorizados:** Authentication > Configurações > Domínios autorizados > adicione o domínio da Vercel (ex.: `plataformadeestudobb.vercel.app`). `localhost` já vem liberado.
4. **Criar o banco:** Build > Firestore Database > Criar banco (modo produção) > aba **Regras** > cole o conteúdo de `firestore.rules` > Publicar.
5. **Pegar as chaves:** Configurações do projeto (engrenagem) > Seus apps > ícone Web `</>` > registre o app > copie o `firebaseConfig`.

Cadastre as chaves como variáveis de ambiente na Vercel (Project > Settings > Environment Variables, ambiente Production e Preview), depois faça um novo deploy:

| Variável | Valor do `firebaseConfig` |
|---|---|
| `FIREBASE_API_KEY` | `apiKey` |
| `FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `FIREBASE_PROJECT_ID` | `projectId` |
| `FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `FIREBASE_APP_ID` | `appId` |

Local: copie `.env.example` para `.env`, preencha, rode `node build.mjs` e `python3 -m http.server`.

Observação: a chave web do Firebase não é segredo (ela identifica o projeto no navegador). A proteção dos dados vem das regras do Firestore e dos domínios autorizados. Sem as variáveis, o site abre em modo local, sem login.

## Como funciona
- Quem não está logado vê só a tela de login. Depois de entrar, o `uid` fica em `window.PJ_AUTH.uid` e todo o progresso (estado, tentativas de questões, relatos) é salvo no Firestore em `users/{uid}/pjstudy/main` e em `users/{uid}/pjstudy/main/attempts/{semana}`, além de uma cópia no navegador separada por conta.
- Na primeira entrada de uma conta, o progresso que já estava salvo neste navegador (antes do login) é importado.
