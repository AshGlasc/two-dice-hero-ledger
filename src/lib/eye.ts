// Olho da Matriz: o quanto a corporação já percebeu o grupo. Vale para a mesa inteira.

export const EYE_MAX = 6;

/** O que os jogadores leem e uma ideia para o mestre em cada passo. */
const STEPS = [
  { text: "Ninguém reparou no grupo.", idea: "" },
  { text: "Alguém fez perguntas sobre o grupo.", idea: "Um vizinho conta que ligaram perguntando." },
  {
    text: "Os nomes do grupo estão numa lista.",
    idea: "Um crachá para de funcionar; um contato fica frio.",
  },
  { text: "O grupo está sendo seguido.", idea: "A mesma van aparece em dois lugares diferentes." },
  { text: "Eles sabem o que o grupo procura.", idea: "Uma pista some antes de o grupo chegar." },
  { text: "Eles estão perto.", idea: "Alguém querido recebe uma visita educada." },
  { text: "Eles chegaram.", idea: "A equipe da Matriz entra em cena agora." },
] as const;

/** Passo atual, ou null enquanto o banco ainda não tem o relógio. */
export function eyeOf(settings: unknown): number | null {
  const raw = (settings as { eye_level?: unknown } | null | undefined)?.eye_level;
  return typeof raw === "number" ? Math.min(EYE_MAX, Math.max(0, Math.round(raw))) : null;
}

export const eyeText = (level: number) => STEPS[level]?.text ?? "";
export const eyeIdea = (level: number) => STEPS[level]?.idea ?? "";

export const eyeAfter = (level: number, delta: number) =>
  Math.min(EYE_MAX, Math.max(0, level + delta));

/** Forçar a barra precisa de um risco de verdade: sem relógio, ou com ele cheio, não dá. */
export const canPush = (level: number | null): boolean => level !== null && level < EYE_MAX;
