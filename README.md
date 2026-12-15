# Plataforma de Estudo BB (PJ Study Flow)

Plataforma de estudos para o concurso Banco do Brasil: teoria, questões, revisões, caderno de erros e desempenho.

## Configuração
O build (`node build.mjs`) gera env.js com os endpoints públicos NEON_AUTH_URL e NEON_DATA_API_URL. Configure os endpoints na Vercel para cada ambiente. Nunca exponha credenciais do banco.

A autenticação utiliza Neon Auth e o progresso utiliza Neon Data API com JWT e políticas de segurança por usuário na tabela pj_study_progress. O adaptador preserva a interface PJ_AUTH utilizada pelo aplicativo.

## Arquivos
- index.html: aplicativo
- auth.js e auth.css: autenticação e sincronização
- questions.json e theory.json: materiais de estudo
- build/: geradores de conteúdo
