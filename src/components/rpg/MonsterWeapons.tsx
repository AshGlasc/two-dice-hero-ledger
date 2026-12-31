import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ItemArt } from "@/components/rpg/ItemArt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMonsters } from "@/hooks/use-monsters";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { appSettingsQuery } from "@/lib/difficulty";
import { hasLoot, newEntry } from "@/lib/loot";
import { parseChestItems, type ChestEntry } from "@/lib/passives";
import { catalogQuery, type Monster } from "@/lib/rpg-queries";
import { canDeliver, fungusUnlocked } from "@/lib/weapon-mods";

const EMPTY = { name: "", damage: "1d6", range: "1", description: "" };

/** Armas que o monstro carrega: viram ataques dele e caem na bolsa quando ele cai. */
export function MonsterWeapons({ monster }: { monster: Monster }) {
  const qc = useQueryClient();
  const { update } = useMonsters();
  const { data: catalog = [] } = useQuery(catalogQuery);
  const { data: settings } = useQuery(appSettingsQuery);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  // Antes da migração 0036 o monstro não tem onde guardar pertences.
  if (!hasLoot(monster)) return null;

  const loot = parseChestItems(monster.loot);
  const weapons = catalog.filter(
    (item) => item.category === "weapon" && canDeliver(item, fungusUnlocked(settings)),
  );
  const carried = loot.flatMap((entry) => {
    const item = catalog.find((x) => x.id === entry.catalog_item_id && x.category === "weapon");
    return item ? [{ entry, item }] : [];
  });
  const save = (next: ChestEntry[]) =>
    update.mutate({ id: monster.id, patch: { loot: next as unknown as NonNullable<Json> } });

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || busy) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("catalog_items")
      .insert({
        name: form.name.trim(),
        category: "weapon",
        description: form.description.trim(),
        damage: form.damage.trim() || "1d6",
        range: Math.max(1, Number(form.range) || 1),
        skill_key: "ferramenta_fisica",
        hand_slot: "right",
      })
      .select()
      .single();
    setBusy(false);
    if (error) {
      toast.error(`Não foi possível criar a arma: ${error.message}`);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["catalog_items"] });
    save([...loot, newEntry(data)]);
    setForm(EMPTY);
    setCreating(false);
    toast.success(`${data.name} criada e entregue a ${monster.name}.`);
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div>
        <h3 className="font-display text-xl font-bold uppercase">Armas que carrega</h3>
        <p className="text-sm text-muted-foreground">
          Cada arma vira um ataque na luta e cai na bolsa quando ele cai.
        </p>
      </div>
      {carried.length > 0 && (
        <ul className="space-y-2">
          {carried.map(({ entry, item }) => (
            <li
              key={entry.uid}
              className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2"
            >
              <span className="size-10 shrink-0 overflow-hidden rounded-md bg-muted">
                {item.image_url ? (
                  <img src={item.image_url} alt="" className="size-full object-cover" />
                ) : (
                  <ItemArt item={item} />
                )}
              </span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="block font-semibold">{item.name}</span>
                <span className="text-xs text-muted-foreground">
                  Dano {item.damage || "1d6"} · alcance {item.range ?? 1}
                </span>
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Tirar ${item.name}`}
                onClick={() => save(loot.filter((x) => x.uid !== entry.uid))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <select
        className="h-11 w-full rounded-md border border-border bg-background px-2 text-sm"
        value=""
        aria-label="Dar uma arma do catálogo"
        onChange={(event) => {
          const item = weapons.find((x) => x.id === event.target.value);
          if (item) save([...loot, newEntry(item)]);
        }}
      >
        <option value="">+ Dar uma arma do catálogo…</option>
        {weapons.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      {!creating ? (
        <Button type="button" variant="outline" className="h-11" onClick={() => setCreating(true)}>
          <Plus /> Criar arma nova
        </Button>
      ) : (
        <form onSubmit={create} className="grid gap-3 rounded-md border border-border p-3">
          <Input
            aria-label="Nome da arma"
            placeholder="Nome, ex.: Facão enferrujado"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="label-caps text-muted-foreground">Dano</span>
              <Input
                value={form.damage}
                onChange={(e) => setForm({ ...form, damage: e.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="label-caps text-muted-foreground">Alcance (casas)</span>
              <Input
                type="number"
                min={1}
                value={form.range}
                onChange={(e) => setForm({ ...form, range: e.target.value })}
              />
            </label>
          </div>
          <Input
            aria-label="Descrição da arma"
            placeholder="Descrição"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreating(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="paint" disabled={busy || !form.name.trim()}>
              Criar e dar
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
