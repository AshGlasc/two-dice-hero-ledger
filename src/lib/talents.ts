/**
 * Árvore humana: talentos de I a III, abertos a todo personagem, com ou sem fungo.
 * `characters.talents` guarda a chave uma vez por nível; tudo o que eles mudam sai daqui.
 */
export const TALENTS = [
  {
    key: "inspecionar",
    name: "Inspecionar",
    flavor: "O detalhe que ninguém varreu.",
    levels: [
      "+1 para achar pistas no mapa, até sem rolar, e para analisar contaminação.",
      "+2 para achar pistas no mapa, até sem rolar, e para analisar contaminação.",
      "+3 para achar pistas no mapa, até sem rolar, e para analisar contaminação.",
    ],
  },
  {
    key: "forca",
    name: "Força Bruta",
    flavor: "Porta também é opinião.",
    levels: [
      "+1 de dano com soco, chute e arma corpo a corpo.",
      "+2 de dano com soco, chute e arma corpo a corpo.",
      "+3 de dano com soco, chute e arma corpo a corpo.",
    ],
  },
  {
    key: "aguia",
    name: "Olhos de Águia",
    flavor: "Longe é só uma questão de paciência.",
    levels: [
      "+1 casa de alcance em ataques à distância.",
      "+2 casas de alcance em ataques à distância.",
      "+2 casas de alcance, e a cobertura do alvo não conta.",
    ],
  },
  {
    key: "leitura",
    name: "Leitura",
    flavor: "Gente também se lê nas entrelinhas.",
    levels: [
      "+1 em Convencer e Intimidar.",
      "+2 em Convencer e Intimidar.",
      "+3 em Convencer e Intimidar.",
    ],
  },
] as const;

export type TalentKey = (typeof TALENTS)[number]["key"];

export const TALENT_MAX = 3;
const COSTS = [1, 1, 2];
export const ROMAN = ["I", "II", "III"] as const;

type Host = { talents?: string[] | null };

/** Antes da migração 0048 a coluna não vem na linha: a árvore fica escondida. */
export const hasTalents = (c: object) => "talents" in c;

export const talentLevel = (c: Host | null | undefined, key: TalentKey) =>
  Math.min(TALENT_MAX, c?.talents?.filter((k) => k === key).length ?? 0);

/** Pontos para sair do nível `level` para o seguinte. */
export const talentCost = (level: number) => COSTS[level] ?? 0;

/** Por que o talento não sobe; null = pode. */
export function talentBlock(
  c: Host & { skill_points?: number | null; died_at?: string | null },
  key: TalentKey,
): string | null {
  const level = talentLevel(c, key);
  if (level >= TALENT_MAX) return "nível máximo";
  if (c.died_at) return "personagem morto";
  const missing = talentCost(level) - (c.skill_points ?? 0);
  if (missing > 0) return missing === 1 ? "falta 1 ponto" : `faltam ${missing} pontos`;
  return null;
}

/** Casas a mais nos ataques à distância. */
export const eagleRange = (c: Host) => Math.min(2, talentLevel(c, "aguia"));
export const ignoresCover = (c: Host | null | undefined) => talentLevel(c, "aguia") >= TALENT_MAX;
