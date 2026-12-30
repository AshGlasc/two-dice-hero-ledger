import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Heart, Lock, PawPrint, Shield, Swords } from "lucide-react";
import { toast } from "sonner";

import { Avatar } from "@/components/rpg/AvatarUpload";
import { supabase } from "@/integrations/supabase/client";
import { attackOptionsForMonster, monsterMental } from "@/lib/combat";
import { traitAttack, withTraits } from "@/lib/monster-nature";
import {
  canHaveCompanion,
  COMPANION_LEVEL,
  companionAttack,
  companionOf,
  companionStats,
  hasCompanions,
} from "@/lib/companion";
import { companionLevel } from "@/lib/fungus-tree";
import { monstersQuery, type Character } from "@/lib/rpg-queries";

const damageText = (d: { count: number; sides: number; bonus: number }) =>
  d.count === 0
    ? `${d.bonus}`
    : `${d.count}d${d.sides}${d.bonus > 0 ? `+${d.bonus}` : d.bonus < 0 ? d.bonus : ""}`;

/** Ficha do jogador: quem anda com ele, ou o que falta para ter alguém. */
export function CompanionCard({ character }: { character: Character }) {
  const { data: monsters = [], isPending } = useQuery(monstersQuery);
  if (!hasCompanions(character)) return null;
  if (!canHaveCompanion(character))
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        <Lock className="size-4 shrink-0" /> Companheiro: libera no nível {COMPANION_LEVEL}.
      </p>
    );
  const companion = companionOf(character, monsters.map(withTraits));
  if (character.companion_id && isPending) return null;
  if (!companion)
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed border-primary/60 p-4 text-sm">
        <PawPrint className="size-5 shrink-0 text-primary" /> Vaga de companheiro aberta.
        A confiança de alguém se conquista na história.
      </p>
    );
  const strength = companionLevel(character);
  const stats = companionStats(companion, strength);
  const attacks = attackOptionsForMonster(
    companion.id,
    companion.attacks,
    companion.attack_bonus,
    monsterMental(companion),
  ).map((option) => companionAttack(traitAttack(option, companion), strength));
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-5 shadow-paint">
      <div className="flex items-center gap-4">
        <Avatar src={companion.avatar_url} name={companion.name} className="size-16 text-lg" />
        <div className="min-w-0 flex-1">
          <p className="label-caps text-primary">Companheiro</p>
          <Link
            to="/bestiario/$id"
            params={{ id: companion.id }}
            className="font-display text-2xl font-bold uppercase hover:text-primary"
          >
            {companion.name}
          </Link>
          <p className="tabular flex flex-wrap gap-x-4 text-sm">
            <span className="flex items-center gap-1">
              <Heart className="size-4 text-destructive" /> {stats.hp} PV
            </span>
            <span className="flex items-center gap-1">
              <Shield className="size-4 text-intellect" /> Defesa {stats.defense}
            </span>
            <span className="flex items-center gap-1">
              <Swords className="size-4 text-primary" /> +{stats.attack}
            </span>
          </p>
        </div>
      </div>
      <ul className="space-y-1 text-sm">
        {attacks.map((a) => (
          <li key={a.id} className="flex justify-between gap-3 border-t border-border/60 pt-1">
            <span>{a.name}</span>
            <span className="shrink-0 text-muted-foreground">
              +{a.hitBonus} · {damageText(a.damage)} · {a.range} casa{a.range === 1 ? "" : "s"}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Entra em cena pela tela Agir. Ao lado do personagem luta contido, e fica mais forte a cada
        nível.
      </p>
    </section>
  );
}

/** Mestre escolhe quem acompanha o personagem. */
export function MasterCompanion({
  character,
  characters,
}: {
  character: Character;
  characters: Character[];
}) {
  const qc = useQueryClient();
  const { data: monsters = [] } = useQuery(monstersQuery);
  const save = useMutation({
    mutationFn: async (companion_id: string | null) => {
      const affected = [character.companion_id, companion_id].filter((id) => id !== null);
      const [scene, combat] = await Promise.all([
        supabase
          .from("combatants")
          .select("id")
          .eq("controller_id", character.id)
          .in("monster_id", affected),
        supabase.from("combat_state").select("active").eq("id", 1).maybeSingle(),
      ]);
      if (scene.error) throw scene.error;
      if (combat.error) throw combat.error;
      // Apagar alguém da fila no meio da luta faria a rodada recomeçar.
      if (scene.data.length > 0 && combat.data?.active)
        throw new Error("em combate. Troca liberada no fim da luta.");
      const { error } = await supabase
        .from("characters")
        .update({ companion_id })
        .eq("id", character.id);
      if (error) throw error;
      // Quem está em cena com a força do vínculo antigo sai: volta com a força certa ao ser chamado.
      if (scene.data.length > 0) {
        const { error: sceneError } = await supabase
          .from("combatants")
          .delete()
          .eq("controller_id", character.id)
          .in("monster_id", affected);
        if (sceneError) throw sceneError;
      }
      return companion_id;
    },
    onSuccess: (id) => {
      for (const key of ["group", "combat_group", "characters", "sheet", "combat"])
        void qc.invalidateQueries({ queryKey: [key] });
      const name = monsters.find((m) => m.id === id)?.name;
      toast.success(
        name
          ? `${name} agora acompanha ${character.name}.`
          : `${character.name} está sem companheiro.`,
      );
    },
    onError: (error) => toast.error(`Não foi possível salvar o companheiro: ${error.message}`),
  });
  if (!hasCompanions(character)) return null;
  const open = canHaveCompanion(character);
  /** Abaixo do nível o mestre ainda pode desfazer um vínculo antigo. */
  const bond = character.companion_id;
  const taken = new Set(
    characters.filter((c) => c.id !== character.id).map((c) => c.companion_id ?? ""),
  );
  return (
    <label className="mt-3 block space-y-1 text-sm">
      <span className="label-caps flex items-center gap-1 text-primary">
        <PawPrint className="size-4" /> Companheiro
      </span>
      <select
        className="block h-9 w-full rounded-md border border-border bg-background px-2 disabled:opacity-60"
        disabled={(!open && !bond) || save.isPending}
        value={bond ?? ""}
        onChange={(e) => save.mutate(e.target.value || null)}
      >
        <option value="">{open || bond ? "Ninguém" : `Libera no nível ${COMPANION_LEVEL}`}</option>
        {monsters
          .filter((m) => (open ? !taken.has(m.id) : m.id === bond))
          .map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
      </select>
      {!open && bond && (
        <span className="block text-xs text-muted-foreground">
          Só pode ser chamado a partir do nível {COMPANION_LEVEL}.
        </span>
      )}
    </label>
  );
}
