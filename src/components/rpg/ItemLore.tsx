import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Dices } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { skillValueFor } from "@/lib/combat";
import { appSettingsQuery, applyMasterDifficulty } from "@/lib/difficulty";
import { LORE_SKILL, loreLevel, loreState, saveLore, type LoreItem } from "@/lib/item-lore";
import { logRolls } from "@/lib/roll-log";
import { combatGroupQuery } from "@/lib/rpg-queries";
import { roll2d6 } from "@/lib/skills";

/**
 * O que se sabe de um item. O jogador rola Enciclopédia uma vez; o mestre pode revelar ou
 * liberar outra tentativa. Não aparece quando o item não pede conhecimento.
 */
export function ItemLore({
  item,
  characterId,
}: {
  item: LoreItem | null | undefined;
  characterId: string | null | undefined;
}) {
  const { isMaster } = useMasterAuth();
  const qc = useQueryClient();
  const { data: group } = useQuery(combatGroupQuery);
  const { data: settings } = useQuery(appSettingsQuery);
  const [busy, setBusy] = useState(false);
  const rolling = useRef(false);
  const character = group?.characters.find((c) => c.id === characterId);
  if (!group || !item || !character || !("lore_level" in item) || !("known_items" in character))
    return null;
  const level = loreLevel(item);
  if (level.dc === null) return null;
  const state = loreState(character, item);

  const save = async (known: boolean | null) => {
    await saveLore(character.id, item.id, known);
    await Promise.all(
      [["combat_group"], ["group"], ["characters"], ["sheet", character.id]].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
  };
  const run = (task: () => Promise<void>) => {
    if (rolling.current) return;
    rolling.current = true;
    setBusy(true);
    void task()
      .catch((error: Error) => toast.error(`Não foi possível gravar: ${error.message}`))
      .finally(() => {
        rolling.current = false;
        setBusy(false);
      });
  };
  const study = () =>
    run(async () => {
      const test = applyMasterDifficulty(
        level.dc,
        settings?.difficulty_modifiers,
        character.id,
        LORE_SKILL,
      );
      const result = roll2d6(skillValueFor(group, character.id, LORE_SKILL), test.difficulty);
      const success = result.outcome.includes("success");
      // O resultado é gravado antes dos dados aparecerem: fechar a tela não dá outra chance.
      await save(success);
      await logRolls([
        {
          characterId: character.id,
          characterName: character.name,
          label: `Reconhecer ${item.name}`,
          result,
          skillKey: LORE_SKILL,
          ...(test.masterBonus !== 0 ? { masterBonus: test.masterBonus } : {}),
        },
      ]);
    });

  return (
    <div className="space-y-2 rounded-md border border-border p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <BookOpen className="size-4 text-intellect" />
        {state === "known"
          ? "Item reconhecido"
          : state === "failed"
            ? "Item não reconhecido"
            : "Efeito desconhecido"}
        <span className="ml-auto font-normal text-muted-foreground">
          {level.name} · {level.dc}
        </span>
      </p>
      {state !== "known" && level.key === "dificil" && (
        <p className="text-muted-foreground">Sem reconhecer, não dá para usar.</p>
      )}
      {state === "unknown" && !isMaster && (
        <Button type="button" className="h-11 w-full" disabled={busy} onClick={study}>
          <Dices /> Rolar Enciclopédia
        </Button>
      )}
      {state === "failed" && !isMaster && (
        <p className="text-muted-foreground">A tentativa já foi feita. Só o mestre libera outra.</p>
      )}
      {isMaster && (
        <div className="flex flex-wrap gap-2">
          {state !== "known" && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => run(() => save(true))}
            >
              Revelar
            </Button>
          )}
          {state !== "unknown" && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => run(() => save(null))}
            >
              {state === "known" ? "Fazer esquecer" : "Liberar nova tentativa"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
