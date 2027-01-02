/** Classes na forma simples: o mestre marca na ficha. A árvore completa vem depois. */
export const CLASSES = [
  { key: "medico", name: "Médico" },
  { key: "sucateiro", name: "Sucateiro" },
  { key: "tecnico", name: "Técnico" },
] as const;
export type ClassKey = (typeof CLASSES)[number]["key"];

export const HEAL_CLASSES: ClassKey[] = ["medico"];
export const WORKSHOP_CLASSES: ClassKey[] = ["sucateiro", "tecnico"];

/** Nulo = banco sem a coluna (migração 0051). */
export const classesOf = (c: object): string[] | null => {
  const list = (c as { classes?: unknown }).classes;
  return Array.isArray(list) ? (list as string[]) : null;
};

export const hasClass = (c: object | undefined, keys: ClassKey[]) =>
  !!c && keys.some((k) => classesOf(c)?.includes(k));

/** Quem do grupo pode fazer, para a linha de quem não pode. */
export const whoCan = (characters: { name: string; died_at?: string | null }[], keys: ClassKey[]) =>
  characters
    .filter((c) => !c.died_at && hasClass(c, keys))
    .map((c) => c.name)
    .join(", ") || "ninguém no grupo ainda";
