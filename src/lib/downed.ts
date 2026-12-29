// 0 PV: o personagem fica caído com prazo. Salvo a tempo, volta com uma sequela; senão, morre.
import type { FxKind } from "@/lib/attack-fx";
import type { BodyPartKey } from "@/lib/skills";

/** Rodadas para salvar quem caiu; um crítico deixa só uma. */
export const DOWNED_ROUNDS = 3;
export const DOWNED_ROUNDS_CRIT = 1;
/** Dificuldade da rolagem arriscada, para quem socorre e para quem resiste sozinho. */
export const SAVE_DIFFICULTY = 10;
export const HELP_SKILL = "tecnica";
export const RESIST_SKILL = "limiar_dor";

export const DOWNED_CAUSES = ["comum", "queimadura", "mental", "fungo"] as const;
export type DownedCause = (typeof DOWNED_CAUSES)[number];

export type Downed = {
  /** Última rodada em que ainda dá para salvar; null = fora de combate, sem prazo. */
  until: number | null;
  part: BodyPartKey;
  cause: DownedCause;
  /** Rodada da última rolagem arriscada: vale uma por rodada. */
  tried?: number;
  dead?: boolean;
};

export function parseDowned(raw: unknown): Downed | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as Partial<Record<keyof Downed, unknown>>;
  return {
    until: typeof d.until === "number" ? d.until : null,
    part: (typeof d.part === "string" ? d.part : "tronco") as BodyPartKey,
    cause: DOWNED_CAUSES.find((c) => c === d.cause) ?? "comum",
    ...(typeof d.tried === "number" ? { tried: d.tried } : {}),
    ...(d.dead === true ? { dead: true } : {}),
  };
}

export const isDead = (x: { downed?: unknown }) => parseDowned(x.downed)?.dead === true;

/** Passou da última rodada sem ninguém salvar. */
export const runsOut = (d: Downed | null, round: number) =>
  !!d && !d.dead && d.until !== null && round > d.until;

/** Fora de combate (round null) o prazo não corre: não mostra contagem. */
export function downedText(d: Downed, round: number | null): string {
  if (d.dead) return "Morto";
  if (d.until === null || round === null) return "Caído";
  const left = Math.max(0, d.until - round);
  if (left === 0) return "Caído · última rodada";
  return `Caído · ${left} ${left === 1 ? "rodada" : "rodadas"}`;
}

export function causeOf(fx: FxKind, mental: boolean, infected: boolean): DownedCause {
  if (infected) return "fungo";
  if (mental) return "mental";
  return fx === "fogo" || fx === "explosao" ? "queimadura" : "comum";
}

/** Depois da rolagem: sucesso levanta; duplo 1 encurta o prazo em uma rodada. */
export function afterTry(d: Downed, round: number, fumble: boolean): Downed {
  return {
    ...d,
    tried: round,
    ...(fumble && d.until !== null ? { until: Math.max(round, d.until - 1) } : {}),
  };
}

/** Sequelas: permanentes, sem lado bom. Ficam na mesma lista das cicatrizes. */
export const SEQUELAS = [
  {
    key: "seq_vista",
    name: "Vista turva",
    text: "As bordas do mundo nunca mais voltaram.",
    down: "percepcao",
  },
  {
    key: "seq_mao",
    name: "Mão trêmula",
    text: "Os dedos obedecem com um segundo de atraso.",
    down: "coordenacao_motora",
  },
  {
    key: "seq_perna",
    name: "Perna manca",
    text: "Cada escada virou uma negociação.",
    down: "velocidade_reacao",
  },
  {
    key: "seq_folego",
    name: "Fôlego curto",
    text: "O ar entra, mas não chega ao fundo.",
    down: "vigor",
  },
  {
    key: "seq_eco",
    name: "Eco na cabeça",
    text: "Uma parte ficou no chão, ainda chamando.",
    down: "compostura",
  },
  {
    key: "seq_micelio",
    name: "Micélio sob a pele",
    text: "Manchas escuras. Às vezes, elas respiram.",
    down: "empatia",
  },
] as const;
export type Sequela = (typeof SEQUELAS)[number];

export const sequelasOf = (c: { scars?: string[] | null }): Sequela[] =>
  SEQUELAS.filter((s) => c.scars?.includes(s.key));

/** Sequela que combina com o golpe; se já tem essa, a próxima que ainda falta. null = tem todas. */
export function sequelaFor(d: Pick<Downed, "part" | "cause">, owned: readonly string[]) {
  const first =
    d.cause === "mental"
      ? "seq_eco"
      : d.cause === "fungo"
        ? "seq_micelio"
        : d.part === "cabeca"
          ? "seq_vista"
          : d.part.startsWith("braco")
            ? "seq_mao"
            : d.part.startsWith("perna")
              ? "seq_perna"
              : "seq_folego";
  const start = SEQUELAS.findIndex((s) => s.key === first);
  return (
    SEQUELAS.map((_, i) => SEQUELAS[(start + i) % SEQUELAS.length]!).find(
      // O fungo é segredo: a marca dele só vem de quem caiu por ele.
      (s) => !owned.includes(s.key) && (s.key !== "seq_micelio" || d.cause === "fungo"),
    ) ?? null
  );
}

/** Fogo e explosão também levam um item comum da mochila (nunca o equipado nem um arquivo). */
export function itemAtRisk<
  T extends { equipped: boolean; quantity: number; document_id?: string | null; mod_key?: string },
>(items: T[], cause: DownedCause, rnd = Math.random): T | null {
  if (cause !== "queimadura") return null;
  const loose = items.filter((i) => !i.equipped && i.quantity > 0 && !i.document_id && !i.mod_key);
  return loose[Math.floor(rnd() * loose.length)] ?? null;
}
