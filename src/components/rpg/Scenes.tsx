import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Clapperboard, Newspaper, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { StoryOpening } from "@/components/rpg/StoryOpening";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { mapSavedElsewhere } from "@/hooks/use-battle-map";
import { supabase } from "@/integrations/supabase/client";
import { masterDilemmasQuery } from "@/lib/dilemmas";
import { lootWarning } from "@/lib/loot";
import { READY_SCENES, scenePatch } from "@/lib/map-scenes";
import { combatQuery, mapLayoutsQuery, monstersQuery, type MapLayout } from "@/lib/rpg-queries";
import {
  EMPTY_SCENE,
  bareItems,
  captureTable,
  leavesScene,
  mountScene,
  npcsOnMap,
  parseScene,
  saveScene,
  scenesQuery,
  type Data,
  type Scene,
  type Table,
} from "@/lib/scenes";

const lines = (raw: string) => raw.split("\n").filter((line) => line.trim());

/** Mestre: a abertura pronta e as cenas próprias, montadas com um botão. */
export function Scenes() {
  const { data: scenes, error } = useQuery(scenesQuery);
  const [editing, setEditing] = useState<MapLayout | "new" | null>(null);

  return (
    <section className="space-y-3 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold uppercase">
            <Clapperboard className="size-5 text-primary" /> Cenas
          </h2>
          <p className="text-sm text-muted-foreground">
            Mapa, NPCs, itens, pistas e dilemas guardados juntos, prontos para montar de uma vez.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SceneBar />
          {scenes && (
            <Button className="h-11 sm:h-9" variant="outline" onClick={() => setEditing("new")}>
              <Plus /> Nova cena
            </Button>
          )}
        </div>
      </div>
      {scenes === null && (
        <p className="text-sm text-muted-foreground">
          Para criar cenas próprias, falta atualizar o banco de dados (arquivo 0043).
        </p>
      )}
      {error && <p className="text-sm text-destructive">Não foi possível ler as cenas.</p>}
      <StoryOpening />
      {scenes?.map((layout) => (
        <SceneCard key={layout.id} layout={layout} onEdit={() => setEditing(layout)} />
      ))}
      {editing && (
        <SceneEditor layout={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </section>
  );
}

const summary = (layout: MapLayout, scene: Scene) =>
  [
    `mapa ${layout.cols}×${layout.rows}`,
    scene.npcs.length && `${scene.npcs.length} ${scene.npcs.length === 1 ? "NPC" : "NPCs"}`,
    scene.dilemmas.length &&
      `${scene.dilemmas.length} ${scene.dilemmas.length === 1 ? "dilema" : "dilemas"}`,
  ]
    .filter(Boolean)
    .join(" · ");

/** Montar cena, com uma trava só para todos os botões da tela. */
function useMountScene(onMounted?: () => void) {
  const qc = useQueryClient();
  const busy = useIsMutating({ mutationKey: ["mount_scene"] }) > 0;
  const run = useMutation({
    mutationKey: ["mount_scene"],
    // Na mesma fila dos salvamentos do mapa: um desenho atrasado não cai por cima da cena.
    scope: { id: "battle_map" },
    mutationFn: mountScene,
    onSuccess: ({ map, missing, friends, outside, phone }, layout) => {
      mapSavedElsewhere(qc, map);
      toast.success(`Cena "${layout.name}" montada.`);
      if (missing.length) toast.warning(`Fora do Bestiário, sem entrar: ${missing.join(", ")}.`);
      if (friends.length) toast(`Já acompanha um personagem: ${friends.join(", ")}.`);
      if (outside.length) toast.warning(`Sem lugar livre no mapa: ${outside.join(", ")}.`);
      if (phone === "sent") toast.success("Mensagem entregue na Linha.");
      if (phone === "failed") toast.warning("A mensagem da cena não chegou na Linha.");
      if (phone === "repeated") toast("A mensagem já está na Linha: não foi repetida.");
      void qc.invalidateQueries({ queryKey: ["messages"] });
      void qc.invalidateQueries({ queryKey: ["phone_contacts"] });
      onMounted?.();
    },
    onError: (cause: Error) => toast.error(cause.message),
    onSettled: () => {
      for (const key of ["combat", "dilemmas", "battle_map_items", "battle_map"])
        void qc.invalidateQueries({ queryKey: [key] });
    },
  });
  const asking = useRef(false);
  const mount = async (layout: MapLayout) => {
    if (asking.current) return;
    asking.current = true;
    const { data, error } = await supabase.from("combatants").select("*");
    asking.current = false;
    if (error) {
      toast.error("Não foi possível ler a mesa.");
      return;
    }
    const scene = parseScene(layout.scene);
    const phone =
      scene.phone_from && scene.phone_text
        ? ` A mensagem de ${scene.phone_from} chega a todos na Linha.`
        : "";
    if (
      confirm(
        `Montar "${layout.name}"? Saem o mapa, os itens no chão, os post-its, os pontos de investigação e os NPCs de agora. Personagens, companheiros e armas caídas ficam.${phone}${lootWarning(data.filter(leavesScene))}`,
      )
    )
      run.mutate(layout);
  };
  return { busy, mount };
}

/** Os dois botões de cena, iguais no Painel do mestre e no Combate. */
export function SceneBar({ onMounted }: { onMounted?: () => void }) {
  const { data: scenes } = useQuery(scenesQuery);
  const { data: combat } = useQuery(combatQuery);
  const [open, setOpen] = useState<"save" | "mount" | null>(null);
  const { busy, mount } = useMountScene(() => {
    setOpen(null);
    onMounted?.();
  });
  if (!scenes) return null;
  const fighting = !!combat?.state.active;
  return (
    <>
      <Button className="h-11 sm:h-9" variant="outline" onClick={() => setOpen("save")}>
        <Save /> Salvar cena atual
      </Button>
      <Button
        className="h-11 sm:h-9"
        variant="outline"
        disabled={busy}
        onClick={() => setOpen("mount")}
      >
        <Clapperboard /> Montar cena
      </Button>
      {open === "save" && <SaveNow scenes={scenes} onClose={() => setOpen(null)} />}
      {open === "mount" && (
        <Dialog open onOpenChange={(next) => !next && setOpen(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto [overflow-wrap:anywhere]">
            <DialogHeader>
              <DialogTitle>Montar cena</DialogTitle>
              <DialogDescription>
                {fighting
                  ? "Há um combate em andamento. A cena espera o fim dele."
                  : "O mapa e os NPCs de agora dão lugar aos da cena."}
              </DialogDescription>
            </DialogHeader>
            {scenes.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhuma cena guardada. Salvar cena atual guarda a mesa como está.
              </p>
            )}
            <ul className="space-y-2">
              {scenes.map((layout) => (
                <li
                  key={layout.id}
                  className="flex items-center gap-3 rounded-md border border-border px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{layout.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {summary(layout, parseScene(layout.scene))}
                    </p>
                  </div>
                  <Button
                    className="h-11 sm:h-9"
                    disabled={busy || fighting}
                    onClick={() => void mount(layout)}
                  >
                    Montar
                  </Button>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** Guarda a mesa como está. Numa cena que já existe, textos e dilemas dela continuam. */
function SaveNow({ scenes, onClose }: { scenes: MapLayout[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [target, setTarget] = useState("");
  const [name, setName] = useState("");
  const old = scenes.find((s) => s.id === target);
  const save = useMutation({
    // Na fila do mapa: o último traço chega ao banco antes de a mesa ser lida.
    scope: { id: "battle_map" },
    mutationFn: async () => {
      const { tile_notes, npcs, ...columns } = await captureTable();
      const title = old?.name ?? name.trim();
      await saveScene(
        old?.id ?? null,
        title,
        { ...(old ? parseScene(old.scene) : EMPTY_SCENE), npcs, tile_notes },
        columns,
      );
      return title;
    },
    onSuccess: (title) => {
      toast.success(`Cena "${title}" guardada.`);
      onClose();
    },
    onError: (cause: Error) => toast.error(cause.message),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["map_layouts"] }),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="[overflow-wrap:anywhere]">
        <DialogHeader>
          <DialogTitle>Salvar cena atual</DialogTitle>
          <DialogDescription>
            Guarda o mapa, a névoa, os itens no chão, as pistas, os post-its e os NPCs de pé. Ao
            montar, os NPCs voltam com a vida cheia.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!save.isPending && (old || name.trim())) save.mutate();
          }}
        >
          {scenes.length > 0 && (
            <Field label="Guardar em">
              <select
                className="h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm sm:h-9"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">Cena nova</option>
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    Atualizar: {s.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {old ? (
            <p className="text-sm text-muted-foreground">
              O mapa e os NPCs guardados em "{old.name}" são trocados pelos de agora. Textos,
              notícia e dilemas continuam.
            </p>
          ) : (
            <Field label="Nome da cena">
              <Input
                autoFocus
                value={name}
                maxLength={80}
                placeholder="Ex.: Bar do Mang Asep"
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
          )}
          <DialogFooter>
            <Button
              type="submit"
              className="h-11 sm:h-9"
              disabled={save.isPending || (!old && !name.trim())}
            >
              {save.isPending ? "Guardando..." : old ? "Atualizar cena" : "Salvar cena"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SceneCard({ layout, onEdit }: { layout: MapLayout; onEdit: () => void }) {
  const qc = useQueryClient();
  const { busy: mounting, mount } = useMountScene();
  const [working, setBusy] = useState(false);
  const busy = working || mounting;
  const scene = parseScene(layout.scene);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      toast.error((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const publish = () =>
    void run(async () => {
      const old = await supabase.from("phone_clues").select("id").eq("headline", scene.headline);
      if (old.error) throw new Error("Não foi possível ler o Kabar.");
      if (old.data.length) {
        toast("A notícia já está no Kabar.");
        return;
      }
      const { error } = await supabase
        .from("phone_clues")
        .insert({ headline: scene.headline, body: scene.news, category: "🚨 Urgente" });
      if (error) throw new Error("A notícia não foi publicada.");
      void qc.invalidateQueries({ queryKey: ["phone_clues"] });
      toast.success("Notícia publicada no Kabar.");
    });

  const remove = () => {
    if (!confirm(`Apagar a cena "${layout.name}"? NPCs e dilemas continuam guardados.`)) return;
    void run(async () => {
      const { error } = await supabase.from("map_layouts").delete().eq("id", layout.id);
      if (error) throw new Error("Não foi possível apagar a cena.");
      void qc.invalidateQueries({ queryKey: ["map_layouts"] });
      toast.success(`Cena "${layout.name}" apagada.`);
    });
  };

  return (
    <details className="rounded-lg border border-border bg-card px-4 py-2">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2">
        <Clapperboard className="size-5 text-primary" />
        <span className="font-display text-xl font-bold">{layout.name}</span>
        <span className="text-sm text-muted-foreground">{summary(layout, scene)}</span>
      </summary>
      <div className="space-y-4 pb-3 pt-2">
        <div className="flex flex-wrap gap-2">
          <Button className="h-11 sm:h-9" disabled={busy} onClick={() => void mount(layout)}>
            Montar cena
          </Button>
          {scene.headline && (
            <Button className="h-11 sm:h-9" variant="outline" disabled={busy} onClick={publish}>
              <Newspaper /> Publicar a notícia
            </Button>
          )}
          <Button className="h-11 sm:h-9" variant="outline" disabled={busy} onClick={onEdit}>
            <Pencil /> Editar
          </Button>
          <Button className="h-11 sm:h-9" variant="ghost" disabled={busy} onClick={remove}>
            <Trash2 /> Apagar
          </Button>
          <Button asChild className="h-11 sm:h-9" variant="ghost">
            <Link to="/combate">Ver o mapa</Link>
          </Button>
        </div>
        {scene.read.trim() && (
          <p className="max-w-prose whitespace-pre-wrap border-l-2 border-primary/60 pl-3 italic">
            {scene.read}
          </p>
        )}
        {scene.notes.trim() && (
          <ol className="max-w-prose list-decimal space-y-1.5 pl-5 text-sm">
            {lines(scene.notes).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        )}
        {scene.phone_from && scene.phone_text && (
          <p className="max-w-prose text-sm text-muted-foreground">
            Linha, de {scene.phone_from}: {scene.phone_text}
          </p>
        )}
        {scene.npcs.length > 0 && (
          <p className="max-w-prose text-sm text-muted-foreground">
            Elenco: {scene.npcs.map((n) => n.name).join(", ")}.
          </p>
        )}
      </div>
    </details>
  );
}

const LAYOUT = "layout:";
const READY = "pronto:";

function SceneEditor({ layout, onClose }: { layout: MapLayout | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: combat } = useQuery(combatQuery);
  const { data: monsters = [] } = useQuery(monstersQuery);
  const { data: dilemmas = [] } = useQuery(masterDilemmasQuery);
  const { data: layouts = [] } = useQuery(mapLayoutsQuery);
  const old = layout ? parseScene(layout.scene) : EMPTY_SCENE;
  const [name, setName] = useState(layout?.name ?? "");
  const [source, setSource] = useState(layout ? "same" : READY + READY_SCENES[0]!.name);
  const [form, setForm] = useState(old);
  /** Escolhas à mão no elenco. Valem por cima dos NPCs que o mapa escolhido já traz. */
  const [added, setAdded] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [picked, setPicked] = useState(old.dilemmas.map((d) => d.id));
  const [busy, setBusy] = useState(false);

  /** NPCs que o mapa escolhido já traz, com as casas deles. */
  const placedOf = (from: string) => {
    if (from === "same") return old.npcs;
    if (from === "now") return npcsOnMap(combat?.combatants ?? []);
    const chosen = layouts.find((l) => LAYOUT + l.id === from);
    return chosen ? parseScene(chosen.scene).npcs : [];
  };
  const placed = placedOf(source);
  const castIds = [...new Set([...placed.map((n) => n.monster_id), ...added])].filter(
    (id) => !removed.includes(id),
  );
  const drafts = dilemmas.filter((d) => d.status === "draft");
  // O dilema da cena que já foi à mesa e voltou é o mesmo: vale um só na lista.
  const choices = [
    ...old.dilemmas,
    ...drafts.filter(
      (d) => !old.dilemmas.some((x) => x.id === d.id || x.situation === d.situation),
    ),
  ];
  const now = JSON.stringify([name, source, form, added, removed, picked]);
  const [first] = useState(now);
  const close = () => {
    if (busy || (now !== first && !confirm("Descartar o que mudou nesta cena?"))) return;
    onClose();
  };
  const gone = [...placed, ...old.npcs].filter((n) => !monsters.some((m) => m.id === n.monster_id));
  const people = [
    ...monsters.map((m) => ({ id: m.id, name: m.name, lost: false })),
    ...[...new Map(gone.map((n) => [n.monster_id, n.name]))].map(([id, title]) => ({
      id,
      name: title || "NPC sem nome",
      lost: true,
    })),
  ];

  const text = (key: "read" | "notes" | "headline" | "news" | "phone_from" | "phone_text") => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });
  const toggle = (all: string[], id: string) =>
    all.includes(id) ? all.filter((x) => x !== id) : [...all, id];

  // Na fila do mapa: o último traço chega ao banco antes de a mesa ser lida.
  const capture = useMutation({ scope: { id: "battle_map" }, mutationFn: captureTable });
  const mapPart = async (): Promise<Table | null> => {
    if (source === "same") return null;
    if (source === "now") return capture.mutateAsync();
    const saved = layouts.find((l) => LAYOUT + l.id === source);
    if (saved)
      return {
        cols: saved.cols,
        rows: saved.rows,
        background_url: saved.background_url,
        terrain: saved.terrain,
        tile_images: saved.tile_images,
        fog: saved.fog,
        clue_points: saved.clue_points ?? {},
        items: bareItems(saved.items) as unknown as Data,
        npcs: placed,
        tile_notes: parseScene(saved.scene).tile_notes,
      };
    const ready = READY_SCENES.find((s) => READY + s.name === source);
    if (!ready) throw new Error("Esse mapa não existe mais.");
    const { gm_tile_notes: _notes, ...patch } = scenePatch(ready);
    return {
      ...patch,
      clue_points: patch.clue_points as unknown as Data,
      items: [],
      npcs: [],
      tile_notes: {},
    };
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error("Falta o nome da cena.");
      return;
    }
    if (form.news.trim() && !form.headline.trim()) {
      toast.error("Falta a manchete da notícia.");
      return;
    }
    if (!form.phone_from.trim() !== !form.phone_text.trim()) {
      toast.error("A mensagem da Linha pede remetente e texto.");
      return;
    }
    setBusy(true);
    try {
      const part = await mapPart();
      const scene: Scene = {
        ...form,
        headline: form.headline.trim(),
        phone_from: form.phone_from.trim(),
        phone_text: form.phone_text.trim(),
        npcs: castIds.flatMap((id) => {
          const here = (part?.npcs ?? old.npcs).filter((n) => n.monster_id === id);
          if (here.length) return here;
          const m = monsters.find((x) => x.id === id);
          return m ? [{ monster_id: id, name: m.name, x: null, y: null }] : [];
        }),
        dilemmas: choices
          .filter((d) => picked.includes(d.id))
          .map(({ id, situation, character_id, options, outcomes }) => ({
            id,
            situation,
            character_id,
            options,
            outcomes,
          })),
        tile_notes: part ? part.tile_notes : old.tile_notes,
      };
      const {
        tile_notes: _notes,
        npcs: _npcs,
        ...columns
      } = part ?? {
        tile_notes: null,
        npcs: null,
      };
      await saveScene(
        layout?.id ?? null,
        name.trim(),
        scene,
        part && (columns as Omit<Table, "tile_notes" | "npcs">),
      );
      void qc.invalidateQueries({ queryKey: ["map_layouts"] });
      toast.success(`Cena "${name.trim()}" guardada.`);
      onClose();
    } catch (cause) {
      toast.error((cause as Error).message);
      void qc.invalidateQueries({ queryKey: ["map_layouts"] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto [overflow-wrap:anywhere]"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{layout ? "Editar cena" : "Nova cena"}</DialogTitle>
          <DialogDescription>
            Só o nome é obrigatório. Nada muda na mesa até a cena ser montada.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Nome da cena">
            <Input
              value={name}
              maxLength={80}
              placeholder="Ex.: Emboscada no cais 7"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field
            label="Mapa"
            hint={
              source === "now"
                ? "Copia o mapa do Combate como está: desenho, névoa, itens, pistas e NPCs nos lugares."
                : undefined
            }
          >
            <select
              className="h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm sm:h-9"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              {layout && <option value="same">O mapa já guardado nesta cena</option>}
              <option value="now">O mapa de agora, no Combate</option>
              {layouts.some((l) => l.id !== layout?.id) && (
                <optgroup label="Guardados">
                  {layouts
                    .filter((l) => l.id !== layout?.id)
                    .map((l) => (
                      <option key={l.id} value={LAYOUT + l.id}>
                        {l.name}
                      </option>
                    ))}
                </optgroup>
              )}
              <optgroup label="Cenários prontos">
                {READY_SCENES.map((s) => (
                  <option key={s.name} value={READY + s.name}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
          <Picker
            legend="NPCs em cena"
            hint="Entram no mapa ao montar. Sem lugar marcado, ficam perto do centro."
            empty="Nenhum NPC no Bestiário."
            rows={people.map((m) => {
              const count = placed.filter((n) => n.monster_id === m.id && n.x !== null).length;
              return {
                id: m.id,
                text: m.name,
                note: m.lost
                  ? "fora do Bestiário"
                  : count > 1
                    ? `${count} no mapa`
                    : count
                      ? "no mapa"
                      : "",
              };
            })}
            picked={castIds}
            onToggle={(id) => {
              const leaving = castIds.includes(id);
              setAdded((all) => (leaving ? all.filter((x) => x !== id) : [...all, id]));
              setRemoved((all) => (leaving ? [...all, id] : all.filter((x) => x !== id)));
            }}
          />
          <Picker
            legend="Dilemas"
            hint="Vão para Guardados, na seção Dilemas, ao montar. Só chegam à mesa quando enviados."
            empty="Nenhum dilema guardado. Um novo é criado na seção Dilemas, com Guardar."
            rows={choices.map((d) => ({ id: d.id, text: d.situation, note: "" }))}
            picked={picked}
            onToggle={(id) => setPicked((all) => toggle(all, id))}
          />
          <Field label="Texto para ler à mesa">
            <Textarea rows={4} {...text("read")} />
          </Field>
          <Field label="Roteiro do mestre" hint="Um passo por linha.">
            <Textarea rows={4} {...text("notes")} />
          </Field>
          <details open={!!old.phone_text}>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
              Mensagem na Linha (opcional)
            </summary>
            <div className="space-y-3 pt-1">
              <Field label="Remetente">
                <Input maxLength={60} placeholder="Ex.: Mang Asep" {...text("phone_from")} />
              </Field>
              <Field label="Mensagem" hint="Chega a todos quando a cena é montada.">
                <Textarea rows={3} maxLength={600} {...text("phone_text")} />
              </Field>
            </div>
          </details>
          <details open={!!old.headline}>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
              Notícia no Kabar (opcional)
            </summary>
            <div className="space-y-3 pt-1">
              <Field label="Manchete">
                <Input maxLength={140} {...text("headline")} />
              </Field>
              <Field label="Texto da notícia">
                <Textarea rows={3} {...text("news")} />
              </Field>
            </div>
          </details>
        </div>
        <DialogFooter className="gap-2">
          <Button className="h-11 sm:h-9" variant="ghost" disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <Button className="h-11 sm:h-9" disabled={busy || !combat} onClick={() => void save()}>
            Guardar cena
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-semibold">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Picker({
  legend,
  hint,
  empty,
  rows,
  picked,
  onToggle,
}: {
  legend: string;
  hint: string;
  empty: string;
  rows: { id: string; text: string; note: string }[];
  picked: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-1 text-sm">
      <legend className="font-semibold">{legend}</legend>
      <p className="text-xs text-muted-foreground">{rows.length ? hint : empty}</p>
      {rows.length > 0 && (
        <div className="max-h-48 overflow-y-auto rounded-md border border-border">
          {rows.map((row) => (
            <label
              key={row.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border px-3 py-1.5 last:border-b-0"
            >
              <Checkbox
                checked={picked.includes(row.id)}
                onCheckedChange={() => onToggle(row.id)}
              />
              <span className="line-clamp-2 min-w-0 flex-1">{row.text}</span>
              {row.note && <span className="text-xs text-muted-foreground">{row.note}</span>}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
