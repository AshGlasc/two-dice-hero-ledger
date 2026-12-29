import { useQuery } from "@tanstack/react-query";
import { Backpack, PackageOpen, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { appSettingsQuery } from "@/lib/difficulty";
import type { CatalogItemRow } from "@/lib/give-item";
import { newEntry } from "@/lib/loot";
import type { ChestEntry } from "@/lib/passives";
import { parseChestItems } from "@/lib/passives";
import { formatMoney } from "@/lib/phone";
import { catalogQuery } from "@/lib/rpg-queries";
import { canDeliver, fungusUnlocked } from "@/lib/weapon-mods";

export const entryName = (entry: ChestEntry) =>
  entry.money ? `${formatMoney(entry.money)} rupias` : entry.name;

/** Lista do que um NPC carrega, com o seletor para acrescentar. Só o mestre vê. */
function LootList({
  entries,
  deliverable,
  busy = false,
  onAdd,
  onRemove,
  actions,
}: {
  entries: ChestEntry[];
  deliverable: CatalogItemRow[];
  busy?: boolean;
  onAdd: (entry: ChestEntry) => void;
  onRemove: (entry: ChestEntry) => void;
  actions?: (entry: ChestEntry) => ReactNode;
}) {
  return (
    <div className="space-y-2">
      {entries.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
          Não carrega nada.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {entries.map((entry) => (
            <li
              key={entry.uid}
              className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5"
            >
              <span className="min-w-0 flex-1 text-sm font-medium [overflow-wrap:anywhere]">
                {entryName(entry)}
              </span>
              {actions?.(entry)}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busy}
                aria-label={`Tirar ${entryName(entry)}`}
                onClick={() => onRemove(entry)}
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
        disabled={busy}
        aria-label="Acrescentar item do catálogo"
        onChange={(e) => {
          const item = deliverable.find((x) => x.id === e.target.value);
          if (item) onAdd(newEntry(item));
        }}
      >
        <option value="">+ Acrescentar item do catálogo…</option>
        {deliverable.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Na ficha do NPC: o que todos com esta ficha levam para a cena. */
export function SheetLootSection({
  loot,
  money,
  onSave,
}: {
  loot: unknown;
  money: number;
  onSave: (next: ChestEntry[]) => void;
}) {
  const { data: catalog = [] } = useQuery(catalogQuery);
  const { data: settings } = useQuery(appSettingsQuery);
  const entries = parseChestItems(loot);
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
      <h2 className="flex items-center gap-2 text-2xl font-bold uppercase">
        <Backpack className="size-5 text-primary" /> Pertences
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Visível só para o mestre. Ao cair no mapa, os itens e as rupias viram uma bolsa no chão para os
        jogadores revistarem.
        {money > 0 && ` Além dos itens, leva ${formatMoney(money)} rupias (campo lá em cima).`}
      </p>
      <LootList
        entries={entries}
        deliverable={catalog.filter((item) => canDeliver(item, fungusUnlocked(settings)))}
        onAdd={(entry) => onSave([...entries, entry])}
        onRemove={(entry) => onSave(entries.filter((x) => x.uid !== entry.uid))}
      />
    </section>
  );
}

/** Em cena: ver, dar a alguém ou soltar no chão o que este NPC tem agora. */
export function NpcLootDialog({
  name,
  entries,
  deliverable,
  characters,
  onMap,
  keeps,
  change,
  onGive,
  onDrop,
}: {
  name: string;
  entries: ChestEntry[];
  deliverable: CatalogItemRow[];
  characters: { id: string; name: string }[];
  onMap: boolean;
  /** Companheiro de jogador não larga nada ao cair. */
  keeps: boolean;
  change: (fn: (list: ChestEntry[]) => ChestEntry[] | null) => Promise<unknown>;
  onGive: (entry: ChestEntry, characterId: string) => Promise<void>;
  onDrop: (entries: ChestEntry[]) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const run = (task: () => Promise<unknown>) => {
    setBusy(true);
    void task()
      .catch((error: Error) => toast.error(error.message))
      .finally(() => setBusy(false));
  };
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mt-1 h-8"
        aria-label={`Pertences de ${name}: ${entries.length}`}
        onClick={() => setOpen(true)}
      >
        <Backpack /> Pertences ({entries.length})
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pertences de {name}</DialogTitle>
            <DialogDescription>
              Visível só para o mestre.{" "}
              {keeps
                ? `${name} é companheiro de um jogador e não larga nada ao cair.`
                : `Se ${name} cair no mapa, tudo vira uma bolsa no chão.`}
            </DialogDescription>
          </DialogHeader>
          <LootList
            entries={entries}
            deliverable={deliverable}
            busy={busy}
            onAdd={(entry) => run(() => change((list) => [...list, entry]))}
            onRemove={(entry) =>
              run(() => change((list) => list.filter((x) => x.uid !== entry.uid)))
            }
            actions={(entry) => (
              <>
                <select
                  className="h-9 w-24 rounded-md border border-border bg-card px-1 text-sm"
                  value=""
                  disabled={busy}
                  aria-label={`Dar ${entryName(entry)} para`}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (id) run(() => onGive(entry, id));
                  }}
                >
                  <option value="">Dar para…</option>
                  {characters.map((who) => (
                    <option key={who.id} value={who.id}>
                      {who.name}
                    </option>
                  ))}
                </select>
                {onMap && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run(() => onDrop([entry]))}
                  >
                    Soltar
                  </Button>
                )}
              </>
            )}
          />
          {onMap && entries.length > 1 && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={() => run(() => onDrop(entries))}
            >
              <PackageOpen /> Soltar tudo no chão
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
