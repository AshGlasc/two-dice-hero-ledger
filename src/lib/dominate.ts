/**
 * Esporo Dominador: o monstro obedece a quem o atingiu até o fim do próximo turno dele.
 * O comando é o mesmo `controller_id` do aliado emprestado; a condição marca que é passageiro.
 */
export const DOMINATED = "Dominado";
/** A mente que já cedeu não cede de novo neste combate. O mestre pode marcar chefes assim. */
export const SHUT_MIND = "Mente Fechada";

type Fighter = {
  id: string;
  kind: string;
  hp_current: number;
  character_id: string | null;
  controller_id?: string | null;
  conditions: string[];
};

/**
 * Sob domínio agora. A mente fechada com dono também conta: é o domínio cuja marca se perdeu numa
 * gravação de outro aparelho, e sem isso o inimigo ficaria aliado para sempre.
 */
export const isDominated = (x: {
  conditions?: string[] | null | undefined;
  controller_id?: string | null | undefined;
}) =>
  !!x.conditions?.includes(DOMINATED) || (!!x.controller_id && !!x.conditions?.includes(SHUT_MIND));

/** Por que este alvo não pode ser dominado agora; null = pode. */
export function dominateBlock(
  attacker: Pick<Fighter, "character_id">,
  target: Fighter,
  combatants: Fighter[],
  fighting: boolean,
): string | null {
  if (!fighting) return "o domínio só funciona durante o combate";
  if (!attacker.character_id || target.kind !== "monster" || target.controller_id)
    return "essa mente não pode ser dominada";
  if (target.conditions.includes(SHUT_MIND)) return "mente fechada ao fungo";
  const held = combatants.find(
    (x) => x.controller_id === attacker.character_id && x.hp_current > 0 && isDominated(x),
  );
  return held ? "já existe um monstro dominado por este personagem" : null;
}

/** O que muda no combatente quando o domínio pega. */
export const dominatePatch = (characterId: string, conditions: string[]) => ({
  controller_id: characterId,
  conditions: [
    ...conditions.filter((c) => c !== DOMINATED && c !== SHUT_MIND),
    DOMINATED,
    SHUT_MIND,
  ],
});
