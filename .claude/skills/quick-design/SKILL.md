---
name: quick-design
description: "Transforma uma ideia pequena de regra ou tela do RPG em uma proposta de uma página, antes de programar. Use para 'tive uma ideia de mecânica', 'e se o jogador pudesse...', 'mudar o valor de X'."
argument-hint: "[a ideia em uma frase]"
---

# Quick Design

Adaptado de Claude Code Game Studios (MIT, ver `.claude/skills/LICENSE-game-studios.md`).

Resultado: uma proposta curta que o mestre aprova **antes** de qualquer código. Responda em português simples.

## 1. Entender

Sem ideia no pedido, peça uma frase. Classifique:

- **Ajuste**: só muda um número.
- **Mudança**: altera uma regra que já existe.
- **Mecânica nova**: cria algo pequeno que não existe.

Se mexe em vários sistemas ou não cabe em uma página, diga isso e divida em partes.

## 2. Ler a regra atual

Leia o código, não a memória:

- Testes, atributos e subskills: `src/lib/skills.ts`
- Combate, condições, partes do corpo, névoa: `src/lib/combat.ts`, `src/lib/monster-body.ts`
- Regras sem rolagem: `src/lib/passives.ts`
- Fome, sede e energia máxima: `src/lib/survival.ts`
- Gasto e recuperação de energia: `src/routes/combate.tsx` (`spendEnergy`, `recoverPassiveEnergy`)
- Ataque completo (acerto, armadura, crítico): `resolveAttack` em `src/routes/combate.tsx`
- Valor final de um teste (itens, fome, exaustão): `skillValueFor` em `src/lib/combat.ts`
- Nível e custo de ataques: `src/lib/progression.ts`
- Dificuldade do mestre: `src/lib/difficulty.ts`
- Telas: `src/routes/` e `src/components/rpg/`

Veja também propostas anteriores em `design/propostas/`. Cite arquivo e linha da regra atual.

## 3. Filtros da mesa

Toda proposta responde aos três:

1. **Cliques**: o jogador faz isso em até 3 cliques? Conte-os.
2. **Peso**: o que o jogador precisa lembrar ou ler a mais? O app deve calcular sozinho.
3. **Clima**: combina com investigar uma corporação americana na Indonésia, no tom de Disco Elysium?

Se falhar em algum, simplifique antes de mostrar.

## 4. Proposta

```markdown
# [Nome]
**Tipo**: Ajuste | Mudança | Mecânica nova — **Data**: AAAA-MM-DD — **Situação**: proposta

## O que muda
Hoje: [regra atual, com arquivo:linha]
Depois: [regra nova, sem ambiguidade]

## Por que melhora a mesa
## Exemplo em jogo
[cena curta, com os dados rolados e o resultado]

## Cliques do jogador
1. …

## Afeta
[regras, telas, e se precisa de migração no banco (se sim, siga o `AGENTS.md`)]

## Pronto quando
- [ ] [critério que dá para testar]
```

Para rolagens, mostre a chance de sucesso em 2d6 antes e depois. Calcule por enumeração dos 36 resultados, com 6-6 sempre passando e 1-1 sempre falhando.

## 5. Aprovação

Mostre a proposta e pergunte se aprova, muda ou descarta. Só depois do sim, salve em `design/propostas/AAAA-MM-DD-nome.md`. Não programe sem um pedido para isso.
