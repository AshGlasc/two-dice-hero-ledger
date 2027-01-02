import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { getPlayerCharacterId } from "@/lib/player-character";
import { unseenCloses } from "@/lib/xp";
import { sceneClosesQuery } from "@/lib/xp-actions";

const seenKey = (characterId: string) => `xp_scene_seen:${characterId}`;
/** O segundo toque de um toque duplo cai ainda na janela, e não no que está atrás. */
const CLOSE_DELAY_MS = 500;

const readSeen = (characterId: string) => {
  try {
    return localStorage.getItem(seenKey(characterId));
  } catch {
    return null;
  }
};

/** Fim de cena no celular do jogador: XP ganho e nível novo, de tudo o que ainda não foi visto. */
export function XpCelebration() {
  const { isMaster, isLoading } = useMasterAuth();
  const { data } = useQuery(sceneClosesQuery);
  const [closed, setClosed] = useState<string | null>(null);
  const closing = useRef(false);
  if (isLoading || isMaster) return null;
  const me = getPlayerCharacterId();
  if (!me || !data) return null;
  const news = unseenCloses(data.closes, me, readSeen(me));
  if (!news || closed === `${me}:${news.seenUntil}`) return null;
  const dismiss = () => {
    if (closing.current) return;
    closing.current = true;
    setTimeout(() => {
      closing.current = false;
      try {
        localStorage.setItem(seenKey(me), news.seenUntil);
      } catch {
        // Sem armazenamento, fica fechado só até recarregar.
      }
      setClosed(`${me}:${news.seenUntil}`);
    }, CLOSE_DELAY_MS);
  };
  const many = news.scenes.length > 1;
  return (
    <Dialog open onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto text-center [overflow-wrap:anywhere]">
        {news.level && <Sparkles className="mx-auto size-16 animate-pulse text-primary" />}
        <DialogTitle className="text-center font-display text-4xl font-bold uppercase leading-none">
          {news.level ? `Nível ${news.level}!` : many ? "Cenas encerradas" : "Fim da cena"}
        </DialogTitle>
        <DialogDescription className="text-center text-base">
          {news.points === 0
            ? "A experiência se acumula."
            : news.points === 1
              ? "1 ponto de perícia novo."
              : `${news.points} pontos de perícia novos.`}
        </DialogDescription>
        <p className="font-display text-3xl font-bold text-primary">+{news.xp} XP</p>
        {news.scenes.map((scene) => (
          <section key={scene.close.id} className="text-left text-sm text-muted-foreground">
            {many && (
              <p className="label-caps text-primary">
                Cena {scene.close.id} · +{scene.xp} XP
                {scene.level_to > scene.level_from && ` · nível ${scene.level_to}`}
              </p>
            )}
            <ul className="space-y-1">
              {scene.parts.map((p) => (
                <li key={p.label} className="flex justify-between gap-3">
                  <span>{p.label}</span>
                  <span className="shrink-0">
                    {p.xp > 0 ? "+" : ""}
                    {p.xp}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Button className="h-12 w-full" onClick={dismiss}>
          Seguir
        </Button>
      </DialogContent>
    </Dialog>
  );
}
