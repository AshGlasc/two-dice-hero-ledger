import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { appSettingsQuery } from "@/lib/difficulty";
import { battleMapQuery } from "@/lib/rpg-queries";
import { parseSceneCard, type SceneCardData } from "@/lib/scene-card";

const CLOSED_KEY = "scene_card_closed";

const readClosed = () => {
  try {
    return localStorage.getItem(CLOSED_KEY);
  } catch {
    return null;
  }
};

/** Tela cheia do lugar novo, só nos aparelhos dos jogadores. Fechada, não volta neste aparelho. */
export function SceneReveal() {
  const { isMaster, isLoading } = useMasterAuth();
  const { data: settings } = useQuery(appSettingsQuery);
  const [closed, setClosed] = useState<string | null>(null);
  const card = parseSceneCard(settings?.scene_card);
  if (isLoading || isMaster || !card || card.id === closed || card.id === readClosed()) return null;
  const close = () => {
    try {
      localStorage.setItem(CLOSED_KEY, card.id);
    } catch {
      // Sem armazenamento, fica fechado só até recarregar.
    }
    setClosed(card.id);
  };
  return <Reveal key={card.id} card={card} onClose={close} />;
}

function Reveal({ card, onClose }: { card: SceneCardData; onClose: () => void }) {
  const { data: map } = useQuery({ ...battleMapQuery, enabled: card.image === "map" });
  const image = card.image === "map" ? map?.background_url : "";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // O X pequeno do canto sai: o botão grande embaixo fecha.
        className="left-0 top-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 border-0 p-0 [overflow-wrap:anywhere] sm:rounded-none [&>button:last-child]:hidden"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex min-h-[35dvh] items-center justify-center bg-gradient-to-b from-primary/30 via-card to-background">
            {image && <img src={image} alt="" className="max-h-[55dvh] w-full object-contain" />}
          </div>
          <div className="mx-auto max-w-prose space-y-3 px-5 py-4">
            <DialogTitle className="font-display text-3xl font-bold uppercase leading-tight">
              {card.name}
            </DialogTitle>
            <DialogDescription className={card.text ? "sr-only" : undefined}>
              Novo lugar em cena.
            </DialogDescription>
            {card.text && (
              <p className="whitespace-pre-line text-lg italic leading-relaxed">{card.text}</p>
            )}
          </div>
        </div>
        <div className="border-t border-border p-4">
          <Button className="mx-auto flex h-12 w-full max-w-sm" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
