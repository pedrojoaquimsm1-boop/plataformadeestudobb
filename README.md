# Plataforma de Estudo BB (PJ Study Flow)

Gerenciador de estudos gamificado para o concurso Banco do Brasil, Escriturário Agente Comercial (Cesgranrio).

- `app/pj-study-flow.html`: o app (arquivo único, JS puro). Carrega `questions.json` (banco de 340 questões) e `theory.json` (teoria da apostila por tópico) com URL relativa.
- `build/`: scripts que geram os dados (`build_bank.py`, `build_theory.py`, `parse_q.py`, `add_apostila.py`) e o CSS editorial (`new.css`).
- `data/`: questões-fonte em JSON.
- `docs.md`: arquitetura do banco de questões.

Observação: o app foi feito para rodar como Artifact do Claude (sincronização na nuvem via `claude.db`). Fora dele, funciona com `localStorage` e sem sincronização/IA.
Site estático: `index.html` + `questions.json` + `theory.json` na raiz (gerados por `python3 build/make_index.py`). Para testar: `python3 -m http.server` e abrir http://localhost:8000.
A apostila original (texto) não está no repositório.
