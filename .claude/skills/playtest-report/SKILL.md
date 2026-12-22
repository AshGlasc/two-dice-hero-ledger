---
name: playtest-report
description: "Organiza o que aconteceu em uma sessão do RPG: o que divertiu, o que travou, erros e as 3 prioridades. Use depois de jogar: 'jogamos ontem e...', 'os jogadores reclamaram de...', ou para gerar um roteiro de observação."
argument-hint: "[novo | suas anotações, mesmo bagunçadas]"
---

# Playtest Report

Adaptado de Claude Code Game Studios (MIT, ver `.claude/skills/LICENSE-game-studios.md`).

Responda em português simples.

## Modo "novo"

Entregue só esta lista, para o mestre preencher durante o jogo:

```markdown
# Sessão de [data]
- Onde alguém perguntou "onde clica?":
- Ação que levou mais de 3 cliques:
- Momento em que a mesa parou para esperar o app:
- Regra que ninguém lembrou de usar:
- Momento em que todos reagiram (riso, susto, silêncio):
- Erros na tela (o que fez, o que apareceu):
```

## Com anotações

1. Separe o que foi **observado** do que é **opinião**. Não complete lacunas: pergunte no máximo três coisas ou marque "não informado".
2. Confira no código cada reclamação. Pode ser erro, regra confusa ou algo que já funciona e está escondido. Cite arquivo e linha.
3. Coloque cada ponto em um grupo: **Erro**, **Difícil de usar**, **Equilíbrio**, **Regra** ou **Funcionou bem**.

```markdown
# Sessão de [data]
**Versão**: [commit, se souber]

## Até 3 prioridades
1. [problema] — [quem foi afetado] — [próximo passo]

## O que funcionou (não mexer)
## Erros
## Difícil de usar
[com a contagem de cliques de hoje e a possível, e a causa provável (arquivo:linha)]
## Equilíbrio
[causa provável (arquivo:linha), ou NÃO AVALIADO e o que falta]
## Regras
## Não informado
```

Prioridade: primeiro o que perde dados ou trava a mesa, depois o que afeta todos os jogadores a cada turno, depois o resto.

Use nomes de personagens, não os nomes reais dos jogadores. Mostre o relatório e pergunte se pode salvar em `design/sessoes/AAAA-MM-DD.md`.

Próximos passos: erros seguem para `bug-report`, números para `balance-check`, regras para `quick-design`.
