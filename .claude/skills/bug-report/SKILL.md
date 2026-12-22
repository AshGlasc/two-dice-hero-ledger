---
name: bug-report
description: "Registra e investiga um erro do app do RPG: passos, gravidade e causa no código. Use para 'deu erro quando...', 'sumiu o item', 'não funciona o botão X', ou para procurar erros em uma tela."
argument-hint: "[o que aconteceu] | analisar [tela ou arquivo] | verificar [BUG-0001]"
---

# Bug Report

Adaptado de Claude Code Game Studios (MIT, ver `.claude/skills/LICENSE-game-studios.md`).

Responda em português simples. Investigue e registre; corrija só se pedirem.

**Nunca** rode o app, testes ou scripts contra o banco da campanha: o `.env` aponta para ele. Para reproduzir, use um teste do vitest com `@/integrations/supabase/client` simulado.

## Registrar

1. Descubra: o que a pessoa fez, o que esperava, o que apareceu, se era mestre ou jogador, celular ou computador. Pergunte só o que faltar para reproduzir.
2. Ache o código responsável e siga o caminho do clique até o banco.
3. Tente reproduzir com um teste. Diga se a causa está **confirmada** (reproduzida) ou é **provável** (só leitura).

```markdown
# BUG-0001: [título]
**Situação**: aberto — **Gravidade**: S1 | S2 | S3 | S4 — **Data**: AAAA-MM-DD
**Quem vê**: mestre | jogador — **Acontece**: sempre | às vezes | raro

## Passos
1. …
**Esperado**: …
**Aconteceu**: …

## Causa ([confirmada | provável])
[arquivo:linha e explicação curta]

## Correção sugerida
## Como contornar na mesa agora
```

Gravidade: **S1** perde dados ou para a sessão. **S2** uma ação principal falha. **S3** atrapalha, mas há outro caminho. **S4** visual.

Número: o maior em `design/erros/BUG-*.md`, mais 1. Pergunte antes de salvar em `design/erros/BUG-0001.md`.

## Analisar

Procure nesta ordem os erros comuns deste projeto:

- resultado do Supabase sem checar `error`, ou aviso de sucesso antes de salvar
- ler, calcular e gravar sem proteção contra dois cliques ou duas pessoas
- valor antigo da tela usado depois de um `await`
- consulta que não é atualizada depois de salvar
- jogador vendo na tela algo que só o mestre deveria ver (o banco aberto, sem login, é escolha do projeto: ver `AGENTS.md`)
- texto que promete um efeito que o código não aplica

Liste só o que tem um cenário concreto de falha: título, gravidade, cenário, arquivo:linha, confirmado ou provável. Depois pergunte quais registrar.

## Verificar

Leia o registro, confira a correção no código e rode o teste ligado a ela. Se nenhum teste cobre o caso, peça que alguém repita os passos no app. Código alterado, sozinho, não prova que o erro sumiu. Marque `corrigido e verificado`, `ainda acontece` ou `não verificado`.
