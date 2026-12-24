---
name: balance-check
description: "Confere o equilíbrio do RPG com contas: chance de acerto, dano, armas, armadura, energia, itens, monstros e progressão. Use para 'isso está forte demais?', 'o monstro está difícil?', 'vale a pena essa arma?'."
argument-hint: "[combate | itens | energia | progressão | monstro: ficha]"
---

# Balance Check

Adaptado de Claude Code Game Studios (MIT, ver `.claude/skills/LICENSE-game-studios.md`).

Só analisa. Não muda nenhum valor sem o mestre aprovar. Responda em português simples.

## 1. De onde vêm os números

- Regras: `src/lib/combat.ts`, `skills.ts`, `passives.ts`, `survival.ts`, `progression.ts`, `custom-attacks.ts`, `monster-body.ts`, `difficulty.ts`
- `src/routes/combate.tsx` (`resolveAttack` e energia): crítico, armadura de monstro, esquiva e desarme só existem aqui
- Itens padrão: `src/lib/starter-catalog.ts` e `drizzle/migrations/0025_seed_catalog_starter_kit.sql`
- Fichas, monstros e itens criados na mesa: só existem no banco. **Nunca consulte o banco da campanha.** Peça a ficha colada no chat ou um backup baixado na página do mestre.

O backup tem dados privados, inclusive notas do mestre e o PIN codificado. Leia só as tabelas necessárias (`characters`, `character_skills`, `weapons`, `backpack_items`, `monsters`, `catalog_items`; de `app_settings`, só `difficulty_modifiers`). Extraia-as com um script, sem abrir o arquivo inteiro, e nunca o adicione ao git.

Faltou um dado: escreva **NÃO AVALIADO — SEM DADOS** naquela parte e diga o que falta. Não invente ficha típica sem avisar que é um exemplo.

## 2. Contas

Use as funções reais do projeto, em um teste temporário do vitest que você apaga no fim, ou enumere os 36 resultados de 2d6. 6-6 sempre passa e 1-1 sempre falha, ataques rolam de 2 a 4 dados e valem os 2 maiores (`rollHit`). Intimidar, Convencer e ataques contra Vontade são mental contra mental: 7 + mental do alvo (`monsterMental`). No teste, simule `@/integrations/supabase/client`. Não estime de cabeça.

- **Combate**: chance de acerto, esquiva, dano médio por turno já com armadura, turnos até derrubar cada lado, e cada parte do corpo contra "Geral".
- **Contra jogador**: some a esquiva, que é 2d6 + Velocidade de Reação e precisa passar do ataque: corta o dano pela metade, sem efeitos; duplo 6 anula tudo (`dodgeOutcome`). Crítico e ataques contra Vontade ou Esquiva não dão essa rolagem. Monstros não esquivam.
- **Itens**: item que é sempre melhor que outro, item que nunca vale a pena, bônus que somam sem limite.
- **Energia**: quanto entra e sai por turno, quantos turnos até a exaustão, peso da fome e da sede.
- **Progressão**: ganho por nível, níveis sem novidade, saltos de poder.

Procure sempre: uma escolha que domina todas as outras, personagem que não pode ser ferido, e regra que a tela promete mas o código não aplica.

## 3. Relatório

```markdown
## Equilíbrio: [assunto]
**Resultado**: EQUILIBRADO | ATENÇÃO | PROBLEMA GRAVE | NÃO AVALIADO
**Dados usados**: [arquivos e fichas]

| O que | Hoje | Problema | Sugestão | Depois da mudança |
|---|---|---|---|---|

**Escolhas que dominam**: …
**Não avaliado**: …
```

- **PROBLEMA GRAVE**: uma escolha domina todas, ou alguém fica invencível.
- **ATENÇÃO**: um ajuste de número resolve.

O projeto não tem metas de equilíbrio escritas. Diga qual referência usou (por exemplo, combate de 3 a 5 rodadas) e que ela é sua sugestão.

Termine perguntando qual ajuste o mestre quer. Para mudar uma regra, siga `quick-design`.
