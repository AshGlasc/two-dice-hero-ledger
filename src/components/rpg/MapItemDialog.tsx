import { Hand, Footprints } from "lucide-react";

import { ItemArt } from "@/components/rpg/ItemArt";
import { ItemLore } from "@/components/rpg/ItemLore";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMasterAuth } from "@/context/MasterAuthContext";
import type { CatalogItemRow } from "@/lib/give-item";
import { loreState } from "@/lib/item-lore";

/** O que o item faz, em poucas palavras. */
function effects(item: CatalogItemRow) {
  return [
    item.damage ? `Dano ${item.damage}` : "",
    (item.range ?? 0) > 1 ? `Alcance ${item.range}` : "",
    (item.heal_hp ?? 0) > 0 ? `Cura ${item.heal_hp} PV` : "",
    (item.restore_energy ?? 0) > 0 ? `+${item.restore_energy} de energia` : "",
    (item.temp_shield ?? 0) > 0 ? `+${item.temp_shield} de escudo` : "",
    (item.armor_reduction ?? 0) > 0 ? `Reduz ${item.armor_reduction} de dano` : "",
    item.survival_tag ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Um item no chão visto de perto: imagem, descrição e o que dá para fazer com ele. */
export function MapItemDialog({
  item,
  catalog,
  character,
  onPick,
  onGoNear,
  onClose,
}: {
  item: { name: string; image_url?: string | null } | null;
  catalog: CatalogItemRow | undefined;
  /** Quem está olhando; o mestre não tem personagem aqui. */
  character: { id: string; known_items?: unknown } | null;
  onPick: (() => void) | null;
  onGoNear: (() => void) | null;
  onClose: () => void;
}) {
  const { isMaster } = useMasterAuth();
  const known = isMaster || loreState(character, catalog) === "known";
  const image = item?.image_url || catalog?.image_url;
  const summary = catalog && effects(catalog);
  const act = (run: () => void) => () => {
    onClose();
    run();
  };
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      {item && (
        <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-left">{item.name}</DialogTitle>
            <DialogDescription className="whitespace-pre-wrap text-left text-base">
              {catalog?.description || "Sem descrição."}
            </DialogDescription>
          </DialogHeader>
          <div className="mx-auto size-32 overflow-hidden rounded-md border border-border bg-muted">
            {image ? (
              <img src={image} alt="" className="size-full object-cover" />
            ) : (
              <ItemArt item={catalog ?? item} />
            )}
          </div>
          {known && summary && (
            <p className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-semibold">
              {summary}
            </p>
          )}
          <ItemLore item={catalog} characterId={character?.id} />
          {onPick && (
            <Button type="button" className="h-11" onClick={act(onPick)}>
              <Hand /> Pegar
            </Button>
          )}
          {onGoNear && (
            <Button type="button" variant="outline" className="h-11" onClick={act(onGoNear)}>
              <Footprints /> Chegar perto
            </Button>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
