import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sprout, Wrench, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { NetworkLog } from "@/components/rpg/FungusTree";
import { isCustomAttack } from "@/lib/custom-attacks";
import { appSettingsQuery } from "@/lib/difficulty";
import {
  sheetQueryKey,
  type BackpackItem,
  type Character,
  type CharacterSheet,
  type Weapon,
} from "@/lib/rpg-queries";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { isFungusFree } from "@/lib/infection";
import { hasPerk, hiddenByLevel } from "@/lib/fungus-tree";
import { graftMod, installMod, removeMod } from "@/lib/weapon-mod-actions";
import {
  fungusUnlocked,
  graftPerk,
  GRAFTS,
  hasMods,
  installBlock,
  isGraft,
  modByKey,
  modFits,
  modsOf,
  MOD_SLOTS,
  type WeaponMod,
} from "@/lib/weapon-mods";

/** Um toque por vez: o segundo só vale depois que o banco respondeu. */
function useModAction(characterId: string) {
  const qc = useQueryClient();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<string>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    try {
      toast.success(await action());
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível mudar a arma.");
      return false;
    } finally {
      await Promise.all([
        qc.invalidateQueries({ queryKey: sheetQueryKey(characterId) }),
        qc.invalidateQueries({ queryKey: ["group"] }),
        qc.invalidateQueries({ queryKey: ["combat_group"] }),
      ]);
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, run };
}

const askFungal = (mod: WeaponMod, weapon: Weapon) =>
  !mod.fungal ||
  confirm(
    `${mod.name} é uma peça viva. Instalar em ${weapon.name} custa 1 de sanidade, e tirar duplo 1 com a arma custa mais 1. Instalar?`,
  );

const installed = (r: { weapon: Weapon; mod: WeaponMod }) =>
  `${r.weapon.name} agora tem ${r.mod.name}.`;

/** Nos cartões de arma: o que está instalado e as peças da mochila que cabem aqui. */
export function WeaponModSlots({
  weapon,
  backpack,
  owner,
}: {
  weapon: Weapon;
  backpack: BackpackItem[];
  owner: Character;
}) {
  const { busy, run } = useModAction(weapon.character_id);
  const { isMaster } = useMasterAuth();
  if (!hasMods(weapon)) return null;
  const mods = modsOf(weapon);
  const pieces = backpack.flatMap((item) => {
    const mod = modByKey(item.mod_key);
    return mod && !installBlock(weapon, mod) ? [{ item, mod }] : [];
  });
  const grafts = owner.died_at
    ? []
    : GRAFTS.filter(
        (key) => hasPerk(owner, graftPerk(key)) && !hiddenByLevel(graftPerk(key), owner.level),
      )
        .map((key) => modByKey(key)!)
        .filter((mod) => !installBlock(weapon, mod));
  if (mods.length === 0 && pieces.length === 0 && grafts.length === 0) return null;
  return (
    <section
      aria-label={`Melhorias de ${weapon.name}`}
      className="mt-3 space-y-2 rounded-md border border-primary/30 bg-primary/5 p-2 text-sm"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
        <Wrench className="size-3.5" /> Melhorias {mods.length}/{MOD_SLOTS}
      </p>
      {mods.length > 0 && (
        <ul className="space-y-1">
          {mods.map((mod) => (
            <li key={mod.key} className="flex items-center gap-2">
              {mod.fungal && <Sprout className="size-4 shrink-0 text-primary" aria-hidden />}
              <span className="min-w-0 flex-1">
                <b>{mod.name}</b>{" "}
                <span className="text-xs text-muted-foreground">
                  {modFits(weapon, mod.key) ? mod.text : `sem efeito: só serve em ${mod.fits}`}
                </span>
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-11"
                disabled={busy || weapon.hand_slot === "ground"}
                aria-label={`Tirar ${mod.name} de ${weapon.name}`}
                onClick={() => {
                  const graft = isGraft(mod.key);
                  if (graft && !confirm(`Fora da arma, ${mod.name} morre. Arrancar?`)) return;
                  void run(async () => {
                    await removeMod(weapon.id, mod.key, isMaster);
                    return graft ? `${mod.name} secou.` : `${mod.name} voltou para a mochila.`;
                  });
                }}
              >
                <X className="size-3.5" /> Tirar
              </Button>
            </li>
          ))}
        </ul>
      )}
      {pieces.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {pieces.map(({ item, mod }) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant="outline"
              className="h-auto min-h-11 whitespace-normal py-1 text-left"
              disabled={busy}
              title={mod.text}
              onClick={() => {
                if (askFungal(mod, weapon))
                  void run(async () => installed(await installMod(item.id, weapon.id)));
              }}
            >
              Instalar {mod.name}
            </Button>
          ))}
        </div>
      )}
      {grafts.map((mod) => (
        <Button
          key={mod.key}
          type="button"
          variant="outline"
          className="h-auto min-h-11 w-full justify-start whitespace-normal py-2 text-left"
          disabled={busy}
          onClick={() => {
            if (askFungal(mod, weapon))
              void run(async () => installed(await graftMod(weapon.id, mod.key)));
          }}
        >
          <Sprout className="shrink-0 text-primary" />
          <span className="min-w-0">
            <b>Enxertar {mod.name}</b>
            <span className="block text-xs text-muted-foreground">{mod.text}</span>
          </span>
        </Button>
      ))}
    </section>
  );
}

/** Na mochila: escolher em qual arma a peça entra. */
export function InstallModDialog({
  item,
  sheet,
  onClose,
}: {
  item: BackpackItem | null;
  sheet: CharacterSheet;
  onClose: () => void;
}) {
  const { busy, run } = useModAction(sheet.character.id);
  const mod = modByKey(item?.mod_key);
  const weapons = sheet.weapons.filter((w) => !isCustomAttack(w));
  return (
    <Dialog open={!!item && !!mod} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display uppercase">Instalar {mod?.name}</DialogTitle>
          <DialogDescription>
            Efeito: {mod?.text}. Removível: a peça volta para a mochila.
            {mod?.fungal &&
              " É uma peça viva: instalar custa 1 de sanidade, e tirar duplo 1 com a arma custa mais 1."}
          </DialogDescription>
        </DialogHeader>
        {weapons.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma arma no inventário.</p>
        )}
        <div className="grid gap-2">
          {item &&
            mod &&
            weapons.map((weapon) => {
              const block =
                mod.fungal && isFungusFree(sheet.character)
                  ? "corpo sem fungo"
                  : installBlock(weapon, mod);
              return (
                <Button
                  key={weapon.id}
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 justify-between gap-3 whitespace-normal text-left"
                  disabled={busy || !!block}
                  onClick={() =>
                    void run(async () => installed(await installMod(item.id, weapon.id))).then(
                      (ok) => ok && onClose(),
                    )
                  }
                >
                  <b>{weapon.name}</b>
                  <span className="text-xs text-muted-foreground">
                    {block ?? `${modsOf(weapon).length}/${MOD_SLOTS} melhorias`}
                  </span>
                </Button>
              );
            })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Mestre: libera as peças de fungo quando a campanha chegar lá. */
export function MasterFungus() {
  const qc = useQueryClient();
  const { data } = useQuery(appSettingsQuery);
  const [busy, setBusy] = useState(false);
  if (!data || !("fungus_unlocked" in data)) return null;
  const on = fungusUnlocked(data);
  const toggle = async () => {
    setBusy(true);
    const { error } = await supabase
      .from("app_settings")
      .update({ fungus_unlocked: !on })
      .eq("id", 1);
    if (error) toast.error(`Não foi possível mudar o fungo: ${error.message}`);
    await qc.invalidateQueries({ queryKey: ["app_settings"] });
    setBusy(false);
  };
  return (
    <section
      aria-label="Melhorias de fungo"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-border bg-card px-3 py-2 text-sm"
    >
      <span className="flex items-center gap-2 font-semibold">
        <Sprout className="size-4 text-primary" /> Melhorias de fungo
      </span>
      <span className="min-w-0 flex-1 basis-48 text-muted-foreground">
        {on
          ? "Liberadas: árvore do fungo nas fichas, peças vivas e itens de micélio disponíveis para entrega. Trancar não recolhe o que já está com jogadores, em baús, no mapa ou em Dilemas."
          : "Trancadas: os jogadores não veem nada sobre elas."}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="ml-auto"
        disabled={busy}
        aria-pressed={on}
        onClick={() => void toggle()}
      >
        {on ? "Trancar" : "Liberar"}
      </Button>
      <NetworkLog />
    </section>
  );
}
