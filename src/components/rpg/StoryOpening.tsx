import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookOpen, Newspaper } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useBattleMap } from "@/hooks/use-battle-map";
import { supabase } from "@/integrations/supabase/client";
import { insertMonster } from "@/lib/insert-monster";
import { READY_SCENES, scenePatch } from "@/lib/map-scenes";
import {
  CAST_LINE,
  OPENING_BEATS,
  OPENING_NAME,
  OPENING_NEWS,
  OPENING_READ,
  OPENING_SCENE,
  OPENING_SITUATION,
  openingCast,
  openingDilemma,
} from "@/lib/opening";
import { announceScene } from "@/lib/scenes";

const failed = (what: string, error: { message: string } | null) => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

/** Começo de campanha pronto: roteiro para o mestre e um botão que monta mapa, elenco e dilema. */
export function StoryOpening() {
  const qc = useQueryClient();
  const saveMap = useBattleMap();
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** O que já existe fica como está: repetir não duplica nada. */
  const prepare = () => {
    const scene = READY_SCENES.find((s) => s.name === OPENING_SCENE);
    if (!scene) return;
    if (
      !confirm(
        `Montar "${OPENING_NAME}"? O bar entra no lugar do mapa atual: desenho, névoa, post-its e pontos de investigação de agora somem. Personagens, baús e itens ficam.`,
      )
    )
      return;
    void run(async () => {
      const [monsters, dilemmas] = await Promise.all([
        supabase.from("monsters").select("*"),
        supabase.from("dilemmas").select("situation"),
      ]);
      failed("Não foi possível ler o bestiário", monsters.error);
      failed("Não foi possível ler os dilemas", dilemmas.error);
      try {
        for (const row of openingCast()) {
          const old = monsters.data?.find((m) => m.name === row.name);
          if (!old) await insertMonster(row);
          // Elenco criado antes da migração 0040 nasceu sem lado.
          else if (row.side && old.side === "")
            failed(
              "O lado do elenco não foi gravado",
              (await supabase.from("monsters").update({ side: row.side }).eq("id", old.id)).error,
            );
        }
        if (!dilemmas.data?.some((d) => d.situation === OPENING_SITUATION))
          failed(
            "O dilema não foi guardado",
            (await supabase.from("dilemmas").insert(openingDilemma())).error,
          );
      } finally {
        void qc.invalidateQueries({ queryKey: ["monsters"] });
        void qc.invalidateQueries({ queryKey: ["dilemmas"] });
      }
      // O mapa por último: se algo falhar antes, o desenho atual continua lá.
      try {
        await saveMap.mutateAsync(scenePatch(scene));
      } catch {
        toast("Elenco e dilema prontos. Falta o mapa: o mesmo botão tenta de novo.");
        return;
      }
      await announceScene(scene.name, OPENING_READ.join("\n\n"), scenePatch(scene).background_url);
      toast.success("Bar montado. Elenco no Bestiário, dilema em Guardados.");
    });
  };

  const publish = () =>
    void run(async () => {
      const old = await supabase
        .from("phone_clues")
        .select("id")
        .eq("headline", OPENING_NEWS.headline);
      failed("Não foi possível ler o Kabar", old.error);
      if (old.data?.length) {
        toast("A notícia já está no Kabar.");
        return;
      }
      failed(
        "A notícia não foi publicada",
        (await supabase.from("phone_clues").insert(OPENING_NEWS)).error,
      );
      void qc.invalidateQueries({ queryKey: ["phone_clues"] });
      toast.success("Notícia publicada no Kabar.");
    });

  return (
    <details className="rounded-lg border border-border bg-card px-4 py-2">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2">
        <BookOpen className="size-5 text-primary" />
        <span className="font-display text-xl font-bold">Abertura: {OPENING_NAME}</span>
        <span className="text-sm text-muted-foreground">
          Um bar no porto, a última noite antes do portão fechar.
        </span>
      </summary>
      <div className="space-y-4 pb-3 pt-2">
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={prepare}>
            Montar bar, elenco e dilema
          </Button>
          <Button variant="outline" disabled={busy} onClick={publish}>
            <Newspaper /> Publicar a notícia
          </Button>
          <Button asChild variant="ghost">
            <Link to="/combate">Ver o mapa</Link>
          </Button>
        </div>
        <div className="max-w-prose space-y-2 border-l-2 border-primary/60 pl-3 italic">
          {OPENING_READ.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
        <ol className="max-w-prose list-decimal space-y-1.5 pl-5 text-sm">
          {OPENING_BEATS.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
        <p className="max-w-prose text-sm text-muted-foreground">Elenco: {CAST_LINE}.</p>
      </div>
    </details>
  );
}
