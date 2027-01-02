// Regras de XP e nível (puras). Todos os números do ritmo da campanha ficam em XP_RULES.

export const XP_RULES = {
  /** XP por acontecimento. "enemy", "boss" e "clue" contam por vez; "skill", uma por perícia na cena. */
  values: { enemy: 30, boss: 60, clue: 20, skill: 5, action: 10, secret: 20 },
  /** Nível 1 → 2 custa levelBase; cada nível seguinte custa levelStep a mais. */
  levelBase: 100,
  levelStep: 50,
  /** Pontos de árvore por nível ganho. */
  pointsPerLevel: 1,
};

export type XpKind = keyof typeof XP_RULES.values;

const KIND_TEXT: Record<XpKind, [string, string]> = {
  enemy: ["Inimigo derrubado", "Inimigos derrubados"],
  boss: ["Chefe derrubado", "Chefes derrubados"],
  clue: ["Pista achada", "Pistas achadas"],
  skill: ["Perícia usada", "Perícias usadas"],
  action: ["Ação marcante", "Ações marcantes"],
  secret: ["Segredo cumprido", "Segredos cumpridos"],
};

const isKind = (kind: string): kind is XpKind => Object.hasOwn(XP_RULES.values, kind);

/** XP para sair deste nível. */
export const levelCost = (level: number) =>
  XP_RULES.levelBase + XP_RULES.levelStep * (Math.max(1, level) - 1);

/** Soma o ganho ao XP do nível atual e sobe quantos níveis couberem. */
export function applyXp(level: number, xp: number, gain: number) {
  let next = Math.max(1, level);
  let rest = xp + Math.max(0, gain);
  while (next < 100 && rest >= levelCost(next)) {
    rest -= levelCost(next);
    next++;
  }
  return { level: next, xp: rest, gained: next - Math.max(1, level) };
}

export type XpPart = { label: string; xp: number };

/** Junta os acontecimentos de um personagem em linhas do resumo. `detail` nomeia cada um. */
export function xpParts(
  events: { kind: string; ref: string; label: string }[],
  skillName: (key: string) => string | undefined,
): XpPart[] {
  return (Object.keys(XP_RULES.values) as XpKind[]).flatMap((kind) => {
    const found = events.filter((e) => e.kind === kind && isKind(e.kind));
    const names =
      kind === "skill"
        ? // Chave que não é perícia (atributo, coisa antiga) não conta.
          [...new Set(found.map((e) => e.ref))].flatMap((key) => skillName(key) ?? [])
        : found.map((e) => e.label);
    const count = kind === "skill" ? names.length : found.length;
    if (count === 0) return [];
    const title = KIND_TEXT[kind][count === 1 ? 0 : 1];
    const detail = kind === "clue" || kind === "secret" ? "" : `: ${names.join(", ")}`;
    return [
      {
        label: `${count > 1 ? `${count} × ` : ""}${title}${detail}`,
        xp: count * XP_RULES.values[kind],
      },
    ];
  });
}

export const sumParts = (parts: XpPart[]) => parts.reduce((total, p) => total + p.xp, 0);

export type SceneCloseRow = {
  character_id: string;
  name: string;
  xp: number;
  parts: XpPart[];
  level_from: number;
  level_to: number;
  points: number;
};

/** Lê o que o banco guardou, ignorando o que estiver estragado. */
export function parseCloseRows(raw: unknown): SceneCloseRow[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Partial<SceneCloseRow>[]).flatMap((r) =>
    r && typeof r.character_id === "string" && typeof r.level_to === "number"
      ? [
          {
            character_id: r.character_id,
            name: String(r.name ?? ""),
            xp: Number(r.xp) || 0,
            parts: Array.isArray(r.parts) ? r.parts : [],
            level_from: Number(r.level_from) || r.level_to,
            level_to: r.level_to,
            points: Number(r.points) || 0,
          },
        ]
      : [],
  );
}

/** Junta as cenas encerradas depois de `seen` (data ISO) em uma só comemoração. */
export function unseenCloses(
  closes: { id: number; created_at: string; rows: unknown }[],
  characterId: string,
  seen: string | null,
) {
  const since = seen ? Date.parse(seen) : 0;
  const scenes = closes
    .filter((c) => !(Date.parse(c.created_at) <= since))
    .flatMap((close) => {
      const row = parseCloseRows(close.rows).find((r) => r.character_id === characterId);
      // Cena sem nada para este personagem não interrompe ninguém.
      return row && (row.xp > 0 || row.level_to > row.level_from) ? [{ ...row, close }] : [];
    })
    .sort((a, b) => a.close.id - b.close.id);
  if (scenes.length === 0) return null;
  const ups = scenes.filter((s) => s.level_to > s.level_from);
  return {
    scenes,
    xp: scenes.reduce((total, s) => total + s.xp, 0),
    points: scenes.reduce((total, s) => total + s.points, 0),
    /** Nível alcançado, ou null se nenhuma cena subiu de nível. */
    level: ups.length ? Math.max(...ups.map((s) => s.level_to)) : null,
    seenUntil: scenes[scenes.length - 1]!.close.created_at,
  };
}
