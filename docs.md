# PJ Study Flow: arquitetura do Banco de Questões, Simulado de Erros e Sessão de Fechamento

Stack real do projeto: página única (HTML/JS) + banco de documentos por usuário da plataforma (NoSQL, `data/users/<id>/...`) + arquivo estático `questions.json`. Não há servidor próprio: o "back-end" são serviços em JS puro sobre o banco de documentos.

## 1. Modelagem de dados

### Questions (estático, `questions.json`, 210 itens)
| campo | tipo | observação |
|---|---|---|
| id | string | `CG-BANC-12`, `LP21-7`, `EC-053`, `AI-xxxx` (geradas por IA) |
| source | enum | cesgranrio400, lp2021, estrategia100, ia |
| disc | enum | BANC, VEND, PORT, MAT, MATF, INFO, ING, ATUAL |
| topic | string | id do tópico do edital (`BANC-3`), mapeado por regras de palavra-chave |
| assunto | string | rótulo original da fonte |
| diff | enum | facil, medio, dificil (estimada por tamanho, cálculo e texto de apoio) |
| type | enum | mc (A a E) ou ce (Certo/Errado) |
| texto_base, enunciado | string | texto de apoio compartilhado e enunciado |
| alt | {A..E} | alternativas |
| gab | string | alternativa correta |
| just | {A..E} ou null | justificativa individual por alternativa (63 questões) |
| comentario | string ou null | comentário geral da fonte |
| fonte, ano | string, int | procedência |

### UserAttempts (append-only, `data/users/<id>/pjstudy/attempts/<ano-semana>`)
Um documento por semana ISO, com um array de tentativas:
`{ i: attempt_id, q: question_id, s: session_id, o: opção marcada ou null, k: 1|0 (is_correct), t: timestamp, d: time_spent_seconds, m: modo, x: posição na bateria, w: motivo do erro }`
Sem conflito entre aparelhos: a sincronização é união por `i`.

### StudySessions (`state.qsessions`)
`{ id, ts, topic, mode, n, correct, secs, acc, fatigue, journal }`

### StudyJournalEntries (`state.journal`)
`{ id, sid, topic, ts, mood, clarity(1-5), text, acc, secs, n }` ligado à sessão por `sid`.

### Estado derivado (não é gravado)
O status de cada questão é recalculado reproduzindo as tentativas em ordem de tempo (`qstates()`):
- errou: `loop=true`, `stage=0`, vence em 1 dia
- acertou em revisão: `stage++`, vence em 3 dias, depois 7 dias
- 3 acertos espaçados: `mastered=true`, sai da fila
Com a repetição espaçada desligada, vale a regra simples: última tentativa correta = dominada.

## 2. Serviços (funções em `pj-study-flow.html`)
- `addAttempt` / `pushAT` / `mergeAT` / `subscribeAttempts`: grava a tentativa no aparelho e na nuvem por semana, e funde as tentativas de outros aparelhos em tempo real.
- `confirmAnswer`: registra a tentativa, atualiza contadores do tópico e XP.
- `qstates` e `errorPool(disc)`: calculam a fila do Simulado de Erros. Regra: última tentativa errada, ou vencida no ciclo de repetição espaçada. Filtro por disciplina ou todas.
- `pickBattery(topic, 20)`: seleção em camadas. Inéditas do tópico, depois erradas do tópico, depois inéditas e erradas de tópicos irmãos da mesma disciplina (expansão controlada), por fim já acertadas (mais antigas primeiro). Evita repetir o que foi respondido nos últimos 3 dias quando há alternativa.
- `finishRun`: grava a sessão, agrega o resultado por tópico no painel e detecta fadiga (queda de acerto e de tempo nas últimas 5 questões).
- `saveDiary`: grava o diário, detecta ilusão de competência (confiança 4 ou 5 com acerto abaixo de 50%) e validação (acerto acima de 80% com humor frustrado ou clareza 1 a 2), e agenda a próxima revisão: 7, 5, 3 ou 1 dia conforme o acerto, reduzida a 40% quando humor é cansado/frustrado ou clareza baixa.
- `thermo`: termômetro de assuntos críticos (erro por tópico, semana quando há 3+ respostas) e micro-simulado dos 3 piores.
- `capsuleHTML`: cápsula do tempo com a última anotação do diário daquele tópico.
- IA opcional (capacidade `sample`): justificativa por alternativa, questão inédita semelhante e complemento da bateria. Tudo marcado como gerado por IA.

## 3. Componentes de front-end
`vBanco` (hub) → `vRun` (questão, opções, resolução comentada com `resolutionHTML`, motivo do erro) → `vDiag` (diagnóstico) → `vDiary` (diário) → `vDone` (insight e próxima revisão).
Modos: fechamento (20), erros (com relógio opcional de 3 min por questão), micro (assuntos críticos), livre.
Cores: alternativa correta em verde, a marcada errada em vermelho. Atalhos: A a E ou C/E, Enter.

## 4. Limites conhecidos
- Das 425 questões Cesgranrio do ebook de 400, só 55 têm gabarito no texto extraído; as demais foram deixadas de fora para não ensinar resposta errada.
- O simulado de 70 itens (sem gabarito) e o simulado do Carlos Kauãn (gabarito divergente em questões verificadas) ficaram fora.
- Justificativa por alternativa existe em 63 questões; nas demais a fonte só traz comentário geral (a IA pode completar sob demanda).
- Dificuldade e vínculo com o tópico do edital são estimativas automáticas.
