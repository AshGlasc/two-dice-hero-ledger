import { ItemArt } from "@/components/rpg/ItemArt";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Brush,
  CloudFog,
  Eraser,
  Eye,
  Image as ImageIcon,
  ImagePlus,
  LogOut,
  Move,
  House,
  Paintbrush,
  Pencil,
  Ruler,
  Search,
  Square,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import { useEyeLevel } from "@/components/rpg/Eye";
import { ClueEditor, InvestigateDialog, SearchDialog } from "@/components/rpg/ClueDialogs";
import { AttackFxLayer } from "@/components/rpg/AttackFxLayer";
import { Avatar } from "@/components/rpg/AvatarUpload";
import { ClimatePanel } from "@/components/rpg/ClimatePanel";
import { PieceArt } from "@/components/rpg/PieceArt";
import { PieceCatalog } from "@/components/rpg/PieceCatalog";
import { SceneDarkness } from "@/components/rpg/SceneDarkness";
import { SceneWeather } from "@/components/rpg/SceneWeather";
import { Stepper } from "@/components/rpg/Stepper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { useBattleMap, useSceneKey } from "@/hooks/use-battle-map";
import { baseCells, markBase } from "@/lib/base";
import { BAG_ICON } from "@/lib/loot";
import {
  canMoveTo,
  walkReach,
  walkSteps,
  cellKey,
  conditionEmoji,
  fillFog,
  gridDistance,
  MAP_LIMITS,
  MOVEMENT_RANGE,
  TERRAINS,
  tokenVisible,
  type Fog,
  type Terrain,
  type TerrainKey,
  type TileImages,
} from "@/lib/combat";
import {
  canReachClue,
  clearFinds,
  claimPush,
  clueId,
  clueResult,
  clueShown,
  findOf,
  newCluePoint,
  parseCluePoints,
  passiveNotices,
  recordFind,
  releasePush,
  rollFinds,
  type CluePoint,
  type CluePoints,
  type ClueReading,
  isMainFind,
} from "@/lib/clues";
import { canPush } from "@/lib/eye";
import { moveEye } from "@/lib/eye-actions";
import { isSilentRoll } from "@/lib/silent-roll";
import { fileToSmallImage } from "@/lib/image";
import {
  actionName,
  floorKey,
  LIGHT_KEY,
  lightSources,
  parsePiece,
  pieceOf,
  placePiece,
  placeRoom,
  SCENE_LIGHTS,
  sceneDarkness,
} from "@/lib/map-pieces";
import { setWeatherAmbience } from "@/lib/audio";
import { READY_SCENES, scenePatch } from "@/lib/map-scenes";
import { WEATHER_KEY, weatherOf, type SceneEvent } from "@/lib/scene-effects";
import { toggleMapObject } from "@/lib/map-toggle";
import { usePlayerCharacterId } from "@/lib/player-character";
import { logRolls } from "@/lib/roll-log";
import { ALL_SKILLS, resolveRoll, roll2d6 } from "@/lib/skills";
import { MapLayouts } from "@/components/rpg/MapLayouts";
import { clueFindsQuery, type BattleMap as MapRow, type BattleMapItem } from "@/lib/rpg-queries";
import { cn } from "@/lib/utils";

export type MapToken = {
  id: string;
  /** ID do combatant (para restrição de turno) */
  characterId?: string | null;
  /** Jogador que comanda este NPC, se o mestre entregou o controle. */
  controllerId?: string | null;
  name: string;
  avatar: string;
  tone: "player" | "monster";
  x: number | null;
  y: number | null;
  hpPct: number | null;
  out: boolean;
  current: boolean;
  conditions?: string[];
  /** Casas por turno (= Motor). */
  moveRange?: number;
  /** Casas que ainda pode andar nesta rodada; null = sem limite (fora de combate). */
  stepsLeft?: number | null;
};

type BrushKey = TerrainKey | "piece" | "room" | "erase" | "image" | "fog" | "reveal" | "clue" | "base";
type Draft = { terrain: Terrain; tile_images: TileImages; fog: Fog };

const CELL = 44;

const TERRAIN_CLASS: Record<TerrainKey, string> = {
  wall: "bg-foreground/60",
  cover: "bg-warning/35",
  water: "bg-intellect/45",
  grass: "bg-success/30",
  danger: "bg-destructive/40",
};

export function BattleMap({
  map,
  tokens,
  onMove,
  currentCombatantId,
  combatActive,
  items = [],
  onPickItem,
  onPushItem,
  onInspectItem,
  onOpenChest,
  placement = null,
  onSceneEvent,
  infected = [],
  people = [],
  skillValue = () => 0,
  request = null,
  onRequestDone,
}: {
  onOpenChest?: (itemId: string, tokenId: string | null) => void;
  map: MapRow;
  tokens: MapToken[];
  onMove: (id: string, x: number | null, y: number | null, steps?: number) => void;
  /** Personagens da mesa e o valor de cada perícia, para os pontos de investigação. */
  people?: { id: string; name: string }[];
  skillValue?: (characterId: string, skillKey: string) => number;
  /** Pedido da tela Agir: preparar um personagem para andar ou abrir "Ao alcance". */
  request?: { kind: "move" | "around"; tokenId: string } | null;
  onRequestDone?: () => void;
  currentCombatantId?: string | null;
  combatActive?: boolean;
  items?: BattleMapItem[];
  onPickItem?: (itemId: string, tokenId: string) => void;
  onPushItem?: (itemId: string, tokenId: string) => void;
  /** Toque num item: abre a descrição, com o que dá para fazer dali. */
  onInspectItem?: (
    itemId: string,
    actions: { pick: (() => void) | null; goNear: (() => void) | null },
  ) => void;
  /** Modo "clique numa casa para colocar" (personagem, monstro ou item). */
  placement?: {
    label: string;
    /** Vale em qualquer casa, mesmo ocupada ou com parede. */
    anywhere?: boolean;
    onPlace: (x: number, y: number) => void;
    onCancel: () => void;
  } | null;
  /** Só na tela de combate do mestre: acontecimentos do painel Clima. */
  onSceneEvent?: (event: SceneEvent) => void;
  infected?: { id: string; name: string }[];
}) {
  const saveMap = useBattleMap();
  const sceneKey = useSceneKey();
  const qc = useQueryClient();
  const { isMaster } = useMasterAuth();
  const myCharacterId = usePlayerCharacterId();
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [viewAsPlayers, setViewAsPlayers] = useState(false);
  const [previewCharacterId, setPreviewCharacterId] = useState("");
  const [measuring, setMeasuring] = useState(false);
  const [hoverCell, setHoverCell] = useState<{ x: number; y: number } | null>(null);
  const [brush, setBrush] = useState<BrushKey>("piece");
  const [pieceId, setPieceId] = useState("piso_madeira");
  const [angle, setAngle] = useState(0);
  // A sala usa a última parede e o último piso escolhidos no catálogo.
  const [roomWall, setRoomWall] = useState("parede");
  const [roomFloor, setRoomFloor] = useState("piso_madeira");
  const roomStart = useRef<{ x: number; y: number } | null>(null);
  const [history, setHistory] = useState<Partial<Draft>[]>([]);
  const [chalkOpen, setChalkOpen] = useState(false);
  const interacting = useRef(false);
  const [stamp, setStamp] = useState<string>("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [clearingScene, setClearingScene] = useState(false);
  // Giz e Post-its
  const [chalkTool, setChalkTool] = useState<"none" | "white" | "red" | "eraser">("none");
  const chalkCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingChalk = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const [postItModal, setPostItModal] = useState<{ key: string; text: string } | null>(null);
  const stampFile = useRef<HTMLInputElement>(null);
  const painting = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const saved: Draft = useMemo(
    () => ({
      terrain: (map.terrain ?? {}) as Terrain,
      tile_images: (map.tile_images ?? {}) as TileImages,
      fog: (map.fog ?? {}) as Fog,
    }),
    [map.terrain, map.tile_images, map.fog],
  );
  const cur = draft ?? saved;
  const { terrain, tile_images: images, fog } = cur;
  const marked = useMemo(() => baseCells(images), [images]);
  const viewerIsMaster = isMaster && !viewAsPlayers;
  const viewerCharacterId = viewAsPlayers ? previewCharacterId : myCharacterId;
  const inside = useMemo(
    () => tokens.filter((t) => t.x !== null && t.y !== null && t.x < map.cols && t.y! < map.rows),
    [tokens, map.cols, map.rows],
  );
  const placed = useMemo(
    () =>
      inside.filter((t) =>
        tokenVisible(
          fog,
          t.x!,
          t.y!,
          viewerIsMaster,
          !!viewerCharacterId &&
            (t.characterId === viewerCharacterId || t.controllerId === viewerCharacterId),
        ),
      ),
    [inside, fog, viewerIsMaster, viewerCharacterId],
  );
  const tray = useMemo(() => tokens.filter((t) => !inside.includes(t)), [tokens, inside]);
  const occupied = useMemo(() => {
    const cells = new Set(inside.filter((token) => !token.out).map((t) => cellKey(t.x!, t.y!)));
    // Bolsa caída não fecha porta nem corredor.
    for (const item of items) if (item.icon !== BAG_ICON) cells.add(cellKey(item.x, item.y));
    return cells;
  }, [inside, items]);
  /** Mestre move qualquer um; jogador, só quem ele comanda e, em combate, só na vez dele. */
  const canSelectToken = (t: MapToken) => {
    if (viewAsPlayers) return false;
    if (isMaster) return true;
    if (!myCharacterId) return false;
    if (t.characterId !== myCharacterId && t.controllerId !== myCharacterId) return false;
    if (t.out) return false; // no chão ninguém anda
    return !combatActive || currentCombatantId === t.id;
  };
  /** Escolhido com um toque no rosto. */
  const picked = tokens.find((t) => t.id === selected && canSelectToken(t)) ?? null;
  // O jogador não precisa escolher o próprio personagem: ele já está pronto para andar.
  const ready = isMaster
    ? []
    : tokens.filter((t) => canSelectToken(t) && !t.out && inside.includes(t));
  const sel = picked ?? ready.find((t) => t.characterId === myCharacterId) ?? ready[0] ?? null;
  const left = sel?.stepsLeft ?? null;
  const selRange = sel?.moveRange ?? MOVEMENT_RANGE;
  const itemDistances = useMemo(() => {
    if (sel?.x == null || sel.y == null) return new Map<string, number>();
    return new Map(items.map((item) => [item.id, gridDistance(sel.x!, sel.y!, item.x, item.y)]));
  }, [items, sel?.x, sel?.y]);

  const cellAt = (e: React.MouseEvent) => {
    const r = grid.current!.getBoundingClientRect();
    return {
      x: Math.floor((e.clientX - r.left) / CELL),
      y: Math.floor((e.clientY - r.top) / CELL),
    };
  };

  const pressed = useRef<string | null>(null);
  const onGridClick = (e: React.MouseEvent) => {
    const { x, y } = cellAt(e);
    const same = pressed.current === cellKey(x, y);
    pressed.current = null;
    // Só age ao soltar na mesma casa: arrastar para rolar a tela não anda nem abre porta.
    if (same) tapCell(x, y);
  };

  const lastPainted = useRef<string | null>(null);
  /** O traço que começa numa casa marcada desmarca; em casa livre, marca. */
  const baseAdding = useRef(true);
  const paint = (e: React.PointerEvent) => {
    const { x, y } = cellAt(e);
    if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) return;
    const k = cellKey(x, y);
    if (lastPainted.current === k) return;
    lastPainted.current = k;
    setDraft((d) => {
      const base = d ?? saved;
      const next: Draft = {
        terrain: { ...base.terrain },
        tile_images: { ...base.tile_images },
        fog: { ...base.fog },
      };
      if (brush === "room") {
        // Refaz a partir do começo do traço a cada movimento, para a sala acompanhar o arrasto.
        const start = strokeBase.current ?? saved;
        const room: Draft = {
          terrain: { ...start.terrain },
          tile_images: { ...start.tile_images },
          fog: start.fog,
        };
        placeRoom(room, roomStart.current ?? { x, y }, { x, y }, roomWall, roomFloor);
        return room;
      }
      if (brush === "piece") placePiece(next, k, pieceId, angle);
      else if (brush === "erase") {
        // Primeiro sai o objeto; passar de novo tira o piso.
        const floorRule = next.tile_images[k]
          ? parsePiece(next.tile_images[floorKey(k)])?.piece.terrain
          : undefined;
        if (next.tile_images[k]) delete next.tile_images[k];
        else delete next.tile_images[floorKey(k)];
        if (floorRule) next.terrain[k] = floorRule;
        else delete next.terrain[k];
      } else if (brush === "image") {
        if (stamp) next.tile_images[k] = stamp;
      } else if (brush === "base") markBase(next.tile_images, k, baseAdding.current);
      else if (brush === "fog") next.fog[k] = true;
      else if (brush === "reveal") delete next.fog[k];
      else if (brush !== "clue") next.terrain[k] = brush;
      return next;
    });
  };

  /**
   * Mostra a mudança na hora e grava. O rascunho só sai quando tudo foi salvo; assim uma ação
   * rápida sempre parte do que está na tela, nunca de um mapa antigo.
   */
  const pendingSaves = useRef(0);
  const strokeBase = useRef<Draft | null>(null);
  const settleSave = async () => {
    pendingSaves.current--;
    // Relê o mapa gravado antes de soltar o rascunho.
    if (pendingSaves.current === 0) await qc.invalidateQueries({ queryKey: ["battle_map"] });
    if (pendingSaves.current === 0 && !painting.current) setDraft(null);
  };
  const send = (patch: Partial<Draft>, base: Draft) => {
    setDraft({ ...base, ...patch });
    pendingSaves.current++;
    void saveMap
      .mutateAsync(patch)
      .catch(() => undefined) // o aviso de erro já aparece em useBattleMap
      .finally(settleSave);
  };
  /** Grava guardando o que havia antes, para "Desfazer". */
  const applyStep = (patch: Partial<Draft>, base: Draft = cur) => {
    const before: Partial<Draft> = {};
    if (patch.terrain) before.terrain = base.terrain;
    if (patch.tile_images) before.tile_images = base.tile_images;
    if (patch.fog) before.fog = base.fog;
    setHistory((h) => [...h.slice(-19), before]);
    send(patch, base);
  };

  /** Tempo e luz trocam só a própria chave: a porta que um jogador acabou de abrir fica aberta. */
  const changeClimate = (key: string, value: string) => {
    // "Desfazer" um desenho não mexe no clima escolhido depois dele.
    const remember = (v: string) =>
      setHistory((h) =>
        h.map((step) =>
          step.tile_images ? { ...step, tile_images: { ...step.tile_images, [key]: v } } : step,
        ),
      );
    // Sem a chave, a cena está limpa e clara.
    const before = cur.tile_images[key] ?? "";
    remember(value);
    setDraft({ ...cur, tile_images: { ...cur.tile_images, [key]: value } });
    pendingSaves.current++;
    void sceneKey
      .mutateAsync({ key, value })
      .catch(() => remember(before)) // o aviso de erro já aparece em useSceneKey
      .finally(settleSave);
  };

  const commit = () => {
    if (!painting.current) return;
    painting.current = false;
    lastPainted.current = null;
    roomStart.current = null;
    if (!draft) return;
    // Só grava (e só desfaz) o que o pincel mexe: névoa de um lado, desenho do outro.
    const done = draft;
    const base = strokeBase.current ?? saved;
    if (brush === "fog" || brush === "reveal") applyStep({ fog: done.fog }, base);
    else applyStep({ terrain: done.terrain, tile_images: done.tile_images }, base);
  };

  const undo = () => {
    const last = history.at(-1);
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    send(last, cur);
  };

  const choosePiece = (id: string) => {
    setPieceId(id);
    setAngle(0);
    setBrush("piece");
    const piece = pieceOf(id);
    if (piece?.group === "Piso") setRoomFloor(id);
    else if (piece?.group === "Estrutura" && piece.terrain === "wall" && !piece.next) setRoomWall(id);
  };

  const loadScene = (name: string) => {
    const scene = READY_SCENES.find((s) => s.name === name);
    if (!scene) return;
    if (
      !window.confirm(
        `Trocar o mapa atual por "${scene.name}"? O desenho, a névoa, os post-its e os pontos de investigação de agora somem. Baús, itens e personagens continuam nas mesmas casas.`,
      )
    )
      return;
    setHistory([]);
    setDraft(null);
    saveMap.mutate(
      scenePatch(scene),
      { onSuccess: () => toast.success(`Cenário "${scene.name}" montado.`) },
    );
  };

  /** Abre portas, acende luzes… O jogador precisa estar ao lado e, em combate, na vez dele. */
  const interact = async (x: number, y: number) => {
    if (interacting.current) return;
    const key = cellKey(x, y);
    const found = parsePiece(images[key]);
    if (!found?.piece.next) return;
    if (!isMaster) {
      const near = tokens.filter(
        (t) =>
          !!myCharacterId &&
          (t.characterId === myCharacterId || t.controllerId === myCharacterId) &&
          !t.out &&
          t.x !== null &&
          t.y !== null &&
          gridDistance(t.x, t.y, x, y) <= 1,
      );
      if (near.length === 0) {
        toast("Interação exige estar ao lado.");
        return;
      }
      if (combatActive && !near.some((t) => t.id === currentCombatantId)) {
        toast("Interação só no próprio turno.");
        return;
      }
    }
    if (occupied.has(key) && pieceOf(found.piece.next)?.terrain === "wall") {
      toast("Tem alguém ou alguma coisa no caminho.");
      return;
    }
    interacting.current = true;
    try {
      const result = await toggleMapObject(key, isMaster);
      if (result && "blocked" in result) toast(result.blocked);
      await qc.invalidateQueries({ queryKey: ["battle_map"] });
    } catch (error) {
      toast.error(`Não deu para mexer nisso: ${(error as Error).message}`);
    } finally {
      interacting.current = false;
    }
  };

  const clearScene = async () => {
    if (!window.confirm("Limpar todo o cenário, incluindo terreno, névoa, notas, pontos de investigação e itens?")) return;
    setClearingScene(true);
    try {
      const { error } = await supabase
        .from("battle_map_items")
        .delete()
        // Arma derrubada é da ficha de alguém: fica no chão.
        .is("weapon_id", null);
      if (error) throw error;
    } catch (error) {
      setClearingScene(false);
      toast.error(
        `Não foi possível remover os itens do mapa: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
      return;
    }

    setDraft(null);
    setHistory([]);
    saveMap.mutate(
      { terrain: {}, tile_images: {}, fog: {}, gm_tile_notes: {}, clue_points: {} },
      {
        onSuccess: async () => {
          setDraft(null);
          await qc.invalidateQueries({ queryKey: ["battle_map_items"] });
          toast.success("Cenário limpo.");
        },
        onError: () => {
          void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
        },
        onSettled: () => setClearingScene(false),
      },
    );
  };

  const onGridDown = (e: React.PointerEvent) => {
    pressed.current = null;
    if (e.button !== 0) return;
    if (placement) {
      const { x, y } = cellAt(e);
      if (!placement.anywhere && !canMoveTo(x, y, map.cols, map.rows, terrain, occupied)) {
        toast.error("Casa bloqueada ou ocupada.");
        return;
      }
      placement.onPlace(x, y);
      return;
    }
    if (editing && brush === "clue") {
      const { x, y } = cellAt(e);
      const cell = cellKey(x, y);
      setEditingClue({ cell, point: clues[cell] ?? newCluePoint(), isNew: !clues[cell] });
      return;
    }
    if (editing) {
      if (brush === "image" && !stamp) {
        toast("Nenhuma imagem selecionada.");
        return;
      }
      painting.current = true;
      strokeBase.current = cur;
      if (brush === "base") {
        const { x, y } = cellAt(e);
        baseAdding.current = !baseCells(cur.tile_images).has(cellKey(x, y));
      }
      if (brush === "room") roomStart.current = cellAt(e);
      (e.target as Element).setPointerCapture?.(e.pointerId);
      paint(e);
      return;
    }
    const { x, y } = cellAt(e);
    pressed.current = cellKey(x, y);
  };

  const tapCell = (x: number, y: number) => {
    const key = cellKey(x, y);
    if (measuring && !picked) {
      setHoverCell({ x, y });
      return;
    }
    const thing = parsePiece(images[key]);
    if (thing?.piece.next && !measuring && !viewAsPlayers && (viewerIsMaster || !fog[key])) {
      const closed = thing.piece.terrain === "wall";
      const openPassage = !closed && pieceOf(thing.piece.next)?.terrain === "wall";
      // Porta aberta é caminho. Quem tocou no rosto antes também pode pisar em cima das coisas.
      if (closed || !sel || (!picked && !openPassage)) {
        const near = (cx: number, cy: number) => gridDistance(cx, cy, x, y) <= 1;
        if (viewerIsMaster || sel?.x == null || sel.y == null || near(sel.x, sel.y))
          void interact(x, y);
        else approach(near);
        return;
      }
    }
    walkTo(x, y);
  };

  const others = () => {
    const cells = new Set(occupied);
    if (sel?.x != null && sel.y != null) cells.delete(cellKey(sel.x, sel.y));
    return cells;
  };

  /** Anda até a casa livre mais próxima que serve para o que o jogador tocou. */
  const approach = (goodCell: (x: number, y: number) => boolean) => {
    if (sel?.x == null || sel.y == null) return;
    const busy = others();
    const best = [...walkReach({ x: sel.x, y: sel.y }, map.cols, map.rows, terrain)]
      .map(([key, steps]) => {
        const [x = 0, y = 0] = key.split(",").map(Number);
        return { key, x, y, steps };
      })
      .find((c) => c.steps > 0 && !busy.has(c.key) && goodCell(c.x, c.y));
    if (!best) toast("Sem caminho até o alvo.");
    else if (left !== null && best.steps > left)
      toast(`Fica a ${best.steps} ${best.steps === 1 ? "casa" : "casas"}. Movimento restante: ${left}.`);
    else onMove(sel.id, best.x, best.y, best.steps);
  };

  const walkTo = (x: number, y: number) => {
    if (!sel) return;
    if (sel.x === x && sel.y === y) return;
    const steps =
      // Fora do mapa (ele encolheu): pode voltar para qualquer casa livre.
      sel.x === null || sel.y === null || sel.x >= map.cols || sel.y >= map.rows
        ? 0
        : walkSteps({ x: sel.x, y: sel.y }, { x, y }, map.cols, map.rows, terrain);
    // Na névoa a resposta é sempre a mesma, para não contar o que tem ali.
    if (!isMaster && fog[cellKey(x, y)] && steps === null) {
      toast("Sem caminho até a casa.");
      return;
    }
    if (steps === null && !isMaster) {
      toast("Tem parede ou porta fechada no caminho.");
      return;
    }
    if (!canMoveTo(x, y, map.cols, map.rows, terrain, others())) {
      toast("Sem caminho até a casa.");
      return;
    }
    // Em combate, os passos somam até `moveRange` (Motor). O mestre pode abrir exceção.
    const cost = steps ?? selRange;
    if (left !== null && cost > left) {
      if (!isMaster) {
        toast.error(
          left > 0
            ? `Distância ${cost}, movimento restante ${left}.`
            : "Movimento esgotado nesta rodada.",
        );
        return;
      }
      if (!confirm(`${sel.name} ainda anda ${left} casas nesta rodada. Mover mesmo assim?`)) return;
    }
    onMove(sel.id, x, y, cost);
    if (isMaster && !measuring) setSelected(null);
  };

  // ---------- Pontos de investigação ----------
  const { data: finds } = useQuery(clueFindsQuery);
  const eye = useEyeLevel();
  const clues = useMemo(() => parseCluePoints(map.clue_points), [map.clue_points]);
  const [editingClue, setEditingClue] = useState<{
    cell: string;
    point: CluePoint;
    isNew: boolean;
  } | null>(null);
  const [examining, setExamining] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [aroundOpen, setAroundOpen] = useState(false);
  useEffect(() => {
    if (!request) return;
    // No mapa, o personagem já fica pronto sozinho; fora dele, precisa ser escolhido.
    const token = tokens.find((t) => t.id === request.tokenId);
    setSelected(token?.x == null ? request.tokenId : null);
    setAroundOpen(request.kind === "around");
    onRequestDone?.();
  }, [request, onRequestDone, tokens]);
  const cluesOnMap = useMemo(
    () =>
      Object.entries(clues).flatMap(([cell, point]) => {
        const [x = 0, y = 0] = cell.split(",").map(Number);
        return x < map.cols && y < map.rows ? [{ cell, x, y, point }] : [];
      }),
    [clues, map.cols, map.rows],
  );
  const shownClues = cluesOnMap.filter(
    ({ cell, point }) =>
      viewerIsMaster || (!fog[cell] && clueShown(point, finds ?? [], viewerCharacterId)),
  );
  const inReach = (t: MapToken | null, c: { x: number; y: number; point: CluePoint }) =>
    t?.x != null &&
    t.y != null &&
    canReachClue({ x: t.x, y: t.y }, c, c.point.range, map.cols, map.rows, terrain);
  const explorer = sel?.characterId && !sel.out ? people.find((p) => p.id === sel.characterId) : null;

  // Sem quem investigue (a vez passou), as janelas fecham de vez e não reabrem sozinhas.
  const canExplore = !!explorer;
  useEffect(() => {
    if (canExplore) return;
    setAroundOpen(false);
    setSearching(false);
  }, [canExplore]);

  const saveClues = (next: CluePoints) =>
    saveMap.mutate({ clue_points: next as unknown as MapRow["clue_points"] });
  const refreshFinds = () => qc.invalidateQueries({ queryKey: clueFindsQuery.queryKey });

  // Percepção passiva: chegou perto e é bom o bastante, percebe sem rolar. O aparelho do jogador
  // e o do mestre conferem; o banco só aceita a primeira vez.
  const noticing = useRef(new Set<string>());
  useEffect(() => {
    if (!finds || editing || draft) return;
    for (const token of inside) {
      const who = token.characterId;
      if (!who || token.out || (!isMaster && who !== myCharacterId)) continue;
      for (const clue of cluesOnMap) {
        if (fog[clue.cell]) continue;
        const notices = passiveNotices(clue.point, who, finds, (key) => skillValue(who, key));
        if (!notices.length || !inReach(token, clue)) continue;
        for (const reading of notices) {
          const id = `${who}|${clueId(clue.point, reading)}`;
          if (noticing.current.has(id)) continue;
          noticing.current.add(id);
          recordFind(clue.point, reading, who, true, findOf(finds, who, clue.point, reading))
            .then(refreshFinds)
            .catch((error: unknown) => console.error("Falha na percepção passiva.", error))
            .finally(() => setTimeout(() => noticing.current.delete(id), 10_000));
        }
      }
    }
  });

  // O mestre fica sabendo quando alguém descobre algo.
  const knownFinds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!finds) return;
    const found = finds.filter((f) => f.found);
    const before = knownFinds.current;
    knownFinds.current = new Set(found.map((f) => f.id));
    if (!before || !isMaster) return;
    const told = new Set<string>();
    for (const f of found) {
      if (before.has(f.id) || !isMainFind(f)) continue;
      const name = people.find((p) => p.id === f.character_id)?.name ?? "Alguém";
      const point = Object.values(clues).find((p) => f.clue_id.startsWith(`${p.id}:`));
      if (!point || told.has(`${f.character_id}|${point.id}`)) continue;
      told.add(`${f.character_id}|${point.id}`);
      toast.success(`${name} descobriu algo em "${point.title}".`);
    }
  }, [finds, isMaster, people, clues]);

  const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.name ?? key;

  const examine = async (point: CluePoint, reading: ClueReading) => {
    if (!explorer) return;
    setExamining(null);
    const result = roll2d6(skillValue(explorer.id, reading.skill), reading.difficulty);
    const { passed, found, noticed } = clueResult(reading, result);
    // Pista importante continua ao alcance de quem falhou antes de ela ser importante.
    const earlier = reading.key ? findOf(finds ?? [], explorer.id, point, reading) : undefined;
    try {
      if (!(await recordFind(point, reading, explorer.id, found, earlier, passed))) {
        toast("Essa tentativa já foi feita.");
        return;
      }
      await logRolls([
        {
          characterId: explorer.id,
          characterName: explorer.name,
          // A mesa toda lê as rolagens: um lugar escondido não pode ser entregue ali.
          label: `${skillName(reading.skill)}: ${point.visible ? point.title : "procurando em volta"}`,
          result: point.visible ? result : resolveRoll(result.dice, result.modifier, null),
          skillKey: reading.skill,
        },
      ]);
      if (noticed) await drawAttention(point.visible);
      else if (!found)
        toast(
          canPush(eye)
            ? "Nada de útil. Resta outra perícia ou forçar a barra."
            : "Nada de útil. Outra perícia pode notar outra coisa.",
        );
    } catch (error) {
      toast.error(`Não deu para investigar: ${(error as Error).message}`);
    } finally {
      void refreshFinds();
    }
  };

  /** Achou a pista importante sem passar no teste: a ADB percebe. */
  const drawAttention = async (named: boolean) => {
    if (!explorer) return;
    if (canPush(eye)) toast("Pista encontrada, mas alguém percebeu.");
    // Achado escondido ou rolagem silenciosa: a mesa não fica sabendo de quem.
    const who = named && !isSilentRoll() ? explorer.name : "alguém";
    await moveEye(1, `${who} chamou atenção ao investigar`);
  };

  /** Segunda e última tentativa numa pista que falhou. */
  const pushClue = async (point: CluePoint, reading: ClueReading) => {
    if (!explorer) return;
    setExamining(null);
    const earlier = findOf(finds ?? [], explorer.id, point, reading);
    try {
      if (!(await claimPush(point, reading, explorer.id))) {
        toast("Limite forçado neste ponto.");
        return;
      }
      const result = roll2d6(skillValue(explorer.id, reading.skill), reading.difficulty);
      const found = rollFinds(result, reading.difficulty);
      let lost = false;
      if (found)
        lost = !(await recordFind(point, reading, explorer.id, true, earlier).catch(
          (error: unknown) => {
            console.error("A pista não foi guardada.", error);
            return false;
          },
        ));
      // Passou, mas a pista não chegou: devolve a segunda chance.
      if (lost) await releasePush(point, reading, explorer.id);
      await logRolls([
        {
          characterId: explorer.id,
          characterName: explorer.name,
          label: `${skillName(reading.skill)} (forçando a barra): ${point.visible ? point.title : "procurando em volta"}`,
          result: point.visible ? result : resolveRoll(result.dice, result.modifier, null),
          skillKey: reading.skill,
        },
      ]);
      if (lost) toast.error("A pista não foi registrada. Investigar o ponto outra vez.");
      if (!found)
        await moveEye(1, `${isSilentRoll() || !point.visible ? "alguém" : explorer.name} forçou a barra e falhou`);
    } catch (error) {
      toast.error(`Não deu para forçar a barra: ${(error as Error).message}`);
    } finally {
      void refreshFinds();
    }
  };

  /** Rola uma perícia no lugar onde está. Falhar e não haver nada dão a mesma resposta. */
  const searchAround = async (skillKey: string) => {
    if (!explorer || !sel) return;
    setSearching(false);
    const result = roll2d6(skillValue(explorer.id, skillKey), null);
    let discovered = false;
    let noticedNow = false;
    let problem: unknown;
    try {
      for (const clue of cluesOnMap) {
        if (fog[clue.cell] || !inReach(sel, clue)) continue;
        for (const reading of clue.point.readings) {
          const earlier = findOf(finds ?? [], explorer.id, clue.point, reading);
          // Pista importante aparece com qualquer perícia; as outras pedem a certa, uma vez só.
          if (reading.key ? earlier?.found : reading.skill !== skillKey || earlier) continue;
          const { passed, found, noticed } = clueResult(reading, result);
          try {
            if (await recordFind(clue.point, reading, explorer.id, found, earlier, passed)) {
              discovered ||= found;
              noticedNow ||= noticed;
            }
          } catch (error) {
            // Uma pista que não gravou não livra as outras do preço.
            problem = error;
          }
        }
      }
      await logRolls([
        {
          characterId: explorer.id,
          characterName: explorer.name,
          label: `${skillName(skillKey)}: procurando em volta`,
          result,
          skillKey,
        },
      ]);
      if (noticedNow) await drawAttention(false);
      if (problem) throw problem;
      if (!discovered) toast("Nada fora do comum.");
    } catch (error) {
      toast.error(`Não deu para procurar: ${(error as Error).message}`);
    } finally {
      void refreshFinds();
    }
  };

  const tapClue = (clue: (typeof cluesOnMap)[number]) => {
    if (viewerIsMaster) {
      setEditingClue({ cell: clue.cell, point: clue.point, isNew: false });
      return;
    }
    const knows = clue.point.readings.some((r) => findOf(finds ?? [], myCharacterId, clue.point, r)?.found);
    if (!sel || inReach(sel, clue) || knows) setExamining(clue.cell);
    else
      approach((x, y) =>
        canReachClue({ x, y }, clue, clue.point.range, map.cols, map.rows, terrain),
      );
  };

  /** Coisas ao alcance da mão: vira um botão para cada uma. */
  const nearby: { key: string; label: string; run: () => void }[] = [];
  if (sel?.x != null && sel.y != null && !editing && !placement && !sel.out) {
    const at = { x: sel.x, y: sel.y };
    for (const clue of shownClues)
      if (explorer && inReach(sel, clue))
        nearby.push({
          key: clue.cell,
          label: `Investigar: ${clue.point.title}`,
          run: () => setExamining(clue.cell),
        });
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cell = cellKey(at.x + dx, at.y + dy);
        const piece = parsePiece(images[cell])?.piece;
        if (!piece?.next || (!viewerIsMaster && fog[cell])) continue;
        const looks = viewerIsMaster ? piece : (pieceOf(piece.looksLike ?? "") ?? piece);
        nearby.push({
          key: `o${cell}`,
          label: actionName(looks),
          run: () => void interact(at.x + dx, at.y + dy),
        });
      }
    for (const item of items) {
      if (gridDistance(at.x, at.y, item.x, item.y) > 1) continue;
      if (!viewerIsMaster && fog[cellKey(item.x, item.y)]) continue;
      if (item.is_chest)
        nearby.push({ key: item.id, label: `Abrir ${item.name}`, run: () => onOpenChest?.(item.id, sel.id) });
      else if (item.collectible && (sel.characterId || viewerIsMaster))
        nearby.push({ key: item.id, label: `Pegar ${item.name}`, run: () => onPickItem?.(item.id, sel.id) });
      if (item.movable && sel.characterId)
        nearby.push({ key: `e${item.id}`, label: `Empurrar ${item.name}`, run: () => onPushItem?.(item.id, sel.id) });
    }
  }
  const examined = examining ? clues[examining] : undefined;
  const examinedAt = cluesOnMap.find((c) => c.cell === examining);
  const examiner = explorer ?? people.find((p) => p.id === myCharacterId);

  /** Casas que dá para alcançar nesta rodada. */
  const reachable =
    sel?.x != null && sel.y != null && left && !editing && !placement
      ? [...walkReach({ x: sel.x, y: sel.y }, map.cols, map.rows, terrain, left)].filter(
          ([key, steps]) => steps > 0 && !occupied.has(key) && (viewerIsMaster || !fog[key]),
        )
      : [];

  const gmTileNotes = useMemo(() => {
    return (map.gm_tile_notes ?? {}) as Record<string, string>;
  }, [map.gm_tile_notes]);

  useEffect(() => {
    const channel = supabase
      .channel("battle-map-chalk")
      .on("broadcast", { event: "CHALK_DRAW" }, (payload) => {
        const { dataUrl } = payload["payload"] as { dataUrl: string };
        const canvas = chalkCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
        };
        img.src = dataUrl;
      })
      .on("broadcast", { event: "CHALK_CLEAR" }, () => {
        const canvas = chalkCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const handleChalkDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (chalkTool === "none") return;
    e.stopPropagation(); // riscar não abre porta nem anda
    const canvas = chalkCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    isDrawingChalk.current = true;
    lastPoint.current = { x, y };
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(x, y, chalkTool === "eraser" ? 10 : 2, 0, Math.PI * 2);
    ctx.fillStyle = chalkTool === "red" ? "#ef4444" : chalkTool === "white" ? "#ffffff" : "rgba(0,0,0,1)";
    if (chalkTool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.fill();
    }
  };

  const handleChalkMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingChalk.current || chalkTool === "none") return;
    const canvas = chalkCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ctx = canvas.getContext("2d");
    if (!ctx || !lastPoint.current) return;

    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    ctx.lineTo(x, y);
    if (chalkTool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 20;
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = chalkTool === "red" ? "#ef4444" : "#ffffff";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
    }
    ctx.stroke();
    lastPoint.current = { x, y };
  };

  const handleChalkUp = () => {
    if (!isDrawingChalk.current) return;
    isDrawingChalk.current = false;
    lastPoint.current = null;
    const canvas = chalkCanvasRef.current;
    if (!canvas) return;
    const channel = supabase.channel("battle-map-chalk");
    void channel.send({
      type: "broadcast",
      event: "CHALK_DRAW",
      payload: { dataUrl: canvas.toDataURL() },
    });
  };

  const clearChalk = () => {
    const canvas = chalkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    const channel = supabase.channel("battle-map-chalk");
    void channel.send({
      type: "broadcast",
      event: "CHALK_CLEAR",
      payload: {},
    });
    toast.success("Desenhos de giz limpos!");
  };

  const savePostItNote = (key: string, text: string) => {
    const next = { ...gmTileNotes };
    if (text.trim()) {
      next[key] = text.trim();
    } else {
      delete next[key];
    }
    saveMap.mutate({ gm_tile_notes: next });
    toast.success("Post-it atualizado!");
    setPostItModal(null);
  };

  // Casas do mapa só re-renderizam quando terreno/névoa/imagens mudam (não a cada toque/hover).
  const cells = useMemo(
    () =>
      Array.from({ length: map.cols * map.rows }).map((_, i) => {
        const k = cellKey(i % map.cols, Math.floor(i / map.cols));
        const t = terrain[k];
        const img = images[k];
        const object = parsePiece(img);
        const floor = parsePiece(images[floorKey(k)]);
        const drawn = object ?? floor;
        const fogged = Boolean(fog[k]);
        const note = gmTileNotes[k];
        if (fogged && !viewerIsMaster) {
          return (
            <div
              key={k}
              className="fog-cell border border-background"
              aria-label="Casa escondida"
            />
          );
        }
        return (
          <div
            key={k}
            onContextMenu={(e) => {
              if (viewerIsMaster) {
                e.preventDefault();
                e.stopPropagation();
                setPostItModal({ key: k, text: note || "" });
              }
            }}
            title={
              object?.piece.next
                ? (viewerIsMaster ? object.piece : (pieceOf(object.piece.looksLike ?? object.id) ?? object.piece)).name
                : undefined
            }
            className={cn(
              "relative border",
              drawn ? "border-black/15" : "border-border/40",
              // A peça já mostra o que é; a cor da regra só aparece em casas sem desenho.
              t && !drawn && TERRAIN_CLASS[t],
              object?.piece.next && !editing && "cursor-pointer hover:ring-2 hover:ring-inset hover:ring-primary",
            )}
          >
            {floor && <PieceArt id={floor.id} angle={floor.angle} className="absolute -inset-px size-[calc(100%+2px)]" />}
            {object && (
              <PieceArt
                id={viewerIsMaster ? object.id : (object.piece.looksLike ?? object.id)}
                angle={object.angle}
                className="absolute -inset-px size-[calc(100%+2px)]"
              />
            )}
            {img && !img.startsWith("piece:") && (
              <img
                src={img}
                alt=""
                draggable={false}
                className="absolute inset-0 size-full object-cover"
              />
            )}
            {viewerIsMaster && t && drawn && t !== (object?.piece.terrain ?? floor?.piece.terrain) && (
              <span
                className={cn("absolute inset-0 opacity-50", TERRAIN_CLASS[t])}
                title="Regra marcada à mão nesta casa"
              />
            )}
            {viewerIsMaster && note && (
              <button
                type="button"
                title={`Post-it Secreto: ${note}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPostItModal({ key: k, text: note });
                }}
                className="absolute right-0.5 top-0.5 z-20 flex size-4 items-center justify-center rounded-sm bg-amber-400 text-[10px] font-bold text-zinc-950 shadow hover:scale-125 transition-transform"
              >
                📌
              </button>
            )}
            {marked.has(k) && (
              <span
                className="pointer-events-none absolute inset-0 z-10 flex items-end justify-start border-2 border-primary/80 bg-primary/10"
                title="Base do grupo"
              >
                <House className="size-3 text-primary" />
              </span>
            )}
            {fogged && (
              <div
                className="fog-cell absolute inset-0 opacity-60"
                title="Escondida dos jogadores"
              />
            )}
          </div>
        );
      }),
    [map.cols, map.rows, terrain, images, fog, marked, viewerIsMaster, gmTileNotes, editing],
  );

  const dark = sceneDarkness(images);
  const weather = weatherOf(images);
  useEffect(() => {
    setWeatherAmbience(weather.sound);
    return () => setWeatherAmbience("none");
  }, [weather.sound]);
  const lights = useMemo(
    () => [
      // Luz escondida na névoa não aparece para o jogador.
      ...lightSources(images).filter((l) => viewerIsMaster || !fog[cellKey(l.x, l.y)]),
      ...placed
        .filter((t) => !t.out && (t.tone === "player" || t.controllerId))
        .map((t) => ({ x: t.x!, y: t.y!, radius: 1.5 })),
    ],
    [images, fog, viewerIsMaster, placed],
  );
  const lightName = SCENE_LIGHTS.find((l) => l.key === images[LIGHT_KEY])?.key ?? "dia";

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={cn("text-sm", placement ? "font-semibold text-primary" : "text-muted-foreground")}>
            {placement
              ? placement.anywhere
                ? `${placement.label}: marcar a casa no mapa.`
                : `Posicionar ${placement.label}: casa livre do mapa.`
              : editing
              ? brush === "fog"
                ? "Névoa: casas pintadas somem para os jogadores."
                : brush === "reveal"
                  ? "Revelar: casas pintadas voltam à vista."
                  : brush === "base"
                    ? "Base do grupo: casas pintadas viram base; começar numa casa marcada desfaz."
                  : brush === "room"
                    ? `Sala, de canto a canto: ${pieceOf(roomWall)?.name.toLowerCase()}, piso de ${pieceOf(roomFloor)?.name.toLowerCase()}.`
                    : brush === "clue"
                      ? "Ponto de investigação: a próxima casa marcada recebe a pista."
                    : brush === "piece"
                      ? `Pincel: ${pieceOf(pieceId)?.name}.`
                  : brush === "image"
                    ? "Pincel: imagem."
                    : "Nenhum pincel ativo."
              : measuring && sel
                ? `Medição: ${hoverCell ? gridDistance(sel.x ?? 0, sel.y ?? 0, hoverCell.x, hoverCell.y) : "—"} quadrados (alcance ${selRange}).`
                : sel
                  ? left === 0
                    ? `${sel.name} sem movimento nesta rodada.`
                    : left !== null
                      ? `${sel.name}: movimento ${left} de ${selRange} casas.`
                      : `${sel.name}: movimento livre até casas, portas e objetos.`
                  : combatActive && !isMaster && currentCombatantId
                    ? (() => {
                        const currentToken = tokens.find((t) => t.id === currentCombatantId);
                        if (currentToken && myCharacterId) {
                          if (currentToken.out) return `${currentToken.name}: no chão, sem movimento.`;
                          if (currentToken.characterId === myCharacterId)
                            return "Turno ativo: selecionar o personagem e a casa de destino.";
                          if (currentToken.controllerId === myCharacterId)
                            return `Turno de ${currentToken.name}, aliado sob comando.`;
                        }
                        const inFog =
                          currentToken?.tone === "monster" &&
                          currentToken.x !== null &&
                          currentToken.y !== null &&
                          !!fog[cellKey(currentToken.x, currentToken.y)];
                        return `Turno de ${(!inFog && currentToken?.name) || "outro combatente"}.`;
                      })()
                    : isMaster
                      ? "Movimento: primeiro o personagem, depois a casa."
                      : "Personagem fora deste mapa."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {placement && (
            <Button variant="destructive" size="sm" onClick={placement.onCancel}>
              <X /> Cancelar
            </Button>
          )}
          <Button
            variant={measuring ? "secondary" : "outline"}
            size="sm"
            disabled={editing}
            onClick={() => {
              setMeasuring((value) => !value);
              setHoverCell(null);
            }}
          >
            <Ruler /> {measuring ? "Fechar régua" : "Medir movimento"}
          </Button>

          {/* Barra de Giz / Desenho Livre */}
          <Button
            type="button"
            size="sm"
            variant={chalkOpen ? "secondary" : "outline"}
            aria-expanded={chalkOpen}
            onClick={() => {
              setChalkOpen((v) => !v);
              setChalkTool(chalkOpen ? "none" : "white");
            }}
          >
            <Pencil /> {chalkOpen ? "Fechar giz" : "Desenhar com giz"}
          </Button>
          {chalkOpen && <div className="flex items-center gap-1 rounded-md border border-border bg-card p-0.5">
            <Button
              type="button"
              variant={chalkTool === "white" ? "secondary" : "ghost"}
              size="sm"
              className={cn("h-7 px-2 text-xs gap-1", chalkTool === "white" && "ring-1 ring-white")}
              onClick={() => setChalkTool((t) => (t === "white" ? "none" : "white"))}
              title="Giz Branco (desenho livre)"
            >
              <Pencil className="size-3 text-white" /> Branco
            </Button>
            <Button
              type="button"
              variant={chalkTool === "red" ? "secondary" : "ghost"}
              size="sm"
              className={cn("h-7 px-2 text-xs gap-1", chalkTool === "red" && "ring-1 ring-red-500")}
              onClick={() => setChalkTool((t) => (t === "red" ? "none" : "red"))}
              title="Giz Vermelho (desenho livre)"
            >
              <Pencil className="size-3 text-red-500" /> Vermelho
            </Button>
            <Button
              type="button"
              variant={chalkTool === "eraser" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setChalkTool((t) => (t === "eraser" ? "none" : "eraser"))}
              title="Apagar Giz"
            >
              <Eraser className="size-3" /> Borracha
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-1.5 text-xs text-muted-foreground hover:text-destructive"
              onClick={clearChalk}
              title="Limpar todos os desenhos de giz"
            >
              Limpar
            </Button>
          </div>}
          {isMaster && (
            <Button
              data-prep
              variant={viewAsPlayers ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setViewAsPlayers((value) => !value);
                setEditing(false);
                setSelected(null);
              }}
            >
              <Eye /> {viewAsPlayers ? "Voltar à visão do Mestre" : "Visão dos jogadores"}
            </Button>
          )}
          {viewAsPlayers && (
            <select
              className="h-9 rounded-md border border-border bg-card px-2 text-sm"
              value={previewCharacterId}
              onChange={(event) => setPreviewCharacterId(event.target.value)}
              aria-label="Personagem da prévia"
            >
              <option value="">Sem personagem selecionado</option>
              {tokens
                .filter((token) => token.characterId)
                .map((token) => (
                  <option key={token.characterId} value={token.characterId!}>
                    {token.name}
                  </option>
                ))}
            </select>
          )}
          {isMaster && onSceneEvent && !viewAsPlayers && (
            <ClimatePanel
              weather={weather.key}
              light={lightName}
              infected={infected}
              onWeather={(key) => changeClimate(WEATHER_KEY, key)}
              onLight={(key) => changeClimate(LIGHT_KEY, key)}
              onEvent={onSceneEvent}
            />
          )}
          {isMaster && (
            <Button
              data-prep
              variant={editing ? "paint" : "outline"}
              size="sm"
              disabled={viewAsPlayers}
              onClick={() => setEditing((v) => !v)}
            >
              <Paintbrush /> {editing ? "Pronto" : "Editar mapa"}
            </Button>
          )}
        </div>
      </div>

      {editing && (
        <div data-prep className="space-y-3 rounded-lg border border-border bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm sm:w-auto"
              value=""
              onChange={(e) => loadScene(e.target.value)}
              aria-label="Montar cenário pronto"
            >
              <option value="">Montar cenário pronto…</option>
              {READY_SCENES.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}: {s.about.toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <PieceCatalog
            selected={brush === "piece" ? pieceId : null}
            angle={angle}
            onSelect={choosePiece}
            onRotate={() => setAngle((a) => (a + 90) % 360)}
          />
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
            <Button
              size="sm"
              variant={brush === "room" ? "default" : "outline"}
              aria-pressed={brush === "room"}
              onClick={() => setBrush("room")}
            >
              <Square /> Desenhar sala
            </Button>
            <Button
              size="sm"
              variant={brush === "erase" ? "default" : "outline"}
              aria-pressed={brush === "erase"}
              onClick={() => setBrush("erase")}
            >
              <Eraser /> Borracha
            </Button>
            <Button
              size="sm"
              variant={brush === "clue" ? "default" : "outline"}
              aria-pressed={brush === "clue"}
              onClick={() => setBrush("clue")}
            >
              <Search /> Ponto de investigação
            </Button>
            <Button
              size="sm"
              variant={brush === "base" ? "default" : "outline"}
              aria-pressed={brush === "base"}
              onClick={() => setBrush("base")}
            >
              <House /> Base
            </Button>
            <Button size="sm" variant="outline" disabled={history.length === 0} onClick={undo}>
              <Undo2 /> Desfazer
            </Button>
            <Button
              size="sm"
              variant={brush === "fog" ? "default" : "outline"}
              aria-pressed={brush === "fog"}
              onClick={() => setBrush("fog")}
            >
              <CloudFog /> Névoa
            </Button>
            <Button
              size="sm"
              variant={brush === "reveal" ? "default" : "outline"}
              aria-pressed={brush === "reveal"}
              onClick={() => setBrush("reveal")}
            >
              <Eye /> Revelar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => applyStep({ fog: fillFog(map.cols, map.rows) })}
            >
              Cobrir tudo
            </Button>
            <Button size="sm" variant="ghost" onClick={() => applyStep({ fog: {} })}>
              Revelar tudo
            </Button>
          </div>
          <details className="border-t border-border pt-3">
            <summary className="cursor-pointer text-sm font-semibold">
              Tamanho, imagens, regras e mapas salvos
            </summary>
            <div className="space-y-3 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted-foreground">Só a regra da casa:</span>
            {TERRAINS.map((t) => (
              <Button
                key={t.key}
                size="sm"
                variant={brush === t.key ? "default" : "outline"}
                aria-pressed={brush === t.key}
                onClick={() => setBrush(t.key)}
              >
                <span
                  className={cn("size-4 rounded-sm border border-border", TERRAIN_CLASS[t.key])}
                />
                {t.name}
              </Button>
            ))}
            <Button
              size="sm"
              variant={brush === "image" ? "default" : "outline"}
              onClick={() => (stamp ? setBrush("image") : stampFile.current?.click())}
            >
              {stamp ? (
                <img src={stamp} alt="" className="size-5 rounded-sm object-cover" />
              ) : (
                <ImageIcon />
              )}
              Imagem própria na casa
            </Button>
            {stamp && (
              <Button size="sm" variant="ghost" onClick={() => stampFile.current?.click()}>
                Trocar imagem
              </Button>
            )}
            <input
              ref={stampFile}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setStamp(await fileToSmallImage(f, 128, 0.7));
                  setBrush("image");
                } catch {
                  toast.error("Não foi possível abrir a imagem.");
                }
              }}
            />
          </div>
          <MapLayouts map={map} onLoad={() => {
            setHistory([]);
            setDraft(null);
          }} />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <label className="flex items-center gap-2">
              <span className="label-caps text-muted-foreground">Largura</span>
              <Stepper
                label="colunas"
                value={map.cols}
                min={MAP_LIMITS.min}
                max={MAP_LIMITS.max}
                onChange={(v) => saveMap.mutate({ cols: v })}
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="label-caps text-muted-foreground">Altura</span>
              <Stepper
                label="linhas"
                value={map.rows}
                min={MAP_LIMITS.min}
                max={MAP_LIMITS.max}
                onChange={(v) => saveMap.mutate({ rows: v })}
              />
            </label>
            <Button size="sm" variant="outline" onClick={() => file.current?.click()}>
              <ImagePlus /> Imagem de fundo
            </Button>
            {map.background_url && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => saveMap.mutate({ background_url: "" })}
              >
                <X /> Tirar fundo
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={clearingScene || saveMap.isPending}
              onClick={() => void clearScene()}
            >
              <Brush /> Limpar cenário
            </Button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  saveMap.mutate({ background_url: await fileToSmallImage(f, 1280, 0.7) });
                } catch {
                  toast.error("Não foi possível abrir a imagem.");
                }
              }}
            />
          </div>
            </div>
          </details>
        </div>
      )}

      <div className="overflow-auto rounded-lg border border-border bg-muted/40 shadow-paint">
        <div
          ref={grid}
          role="grid"
          aria-label="Mapa de batalha"
          onPointerDown={onGridDown}
          onClick={onGridClick}
          onPointerMove={(e) => {
            if (editing && painting.current) paint(e);
            else if (!editing && measuring) {
              const c = cellAt(e);
              setHoverCell((h) => (h && h.x === c.x && h.y === c.y ? h : c));
            }
          }}
          onPointerLeave={() => setHoverCell(null)}
          onPointerUp={commit}
          onPointerCancel={() => {
            pressed.current = null;
            commit();
          }}
          className={cn(
            "relative select-none",
            editing || placement
              ? "cursor-crosshair touch-none"
              : sel && "cursor-pointer",
            placement && "ring-2 ring-primary",
          )}
          style={{
            width: map.cols * CELL,
            height: map.rows * CELL,
            backgroundImage: map.background_url ? `url(${map.background_url})` : undefined,
            backgroundSize: "100% 100%",
          }}
        >
          <div
            className="absolute inset-0 grid"
            style={{
              gridTemplateColumns: `repeat(${map.cols}, ${CELL}px)`,
              gridTemplateRows: `repeat(${map.rows}, ${CELL}px)`,
            }}
          >
            {cells}
          </div>
          <SceneWeather weather={weather.key} />
          {/* O mestre vê a cena menos escura, para conseguir trabalhar nela. */}
          <SceneDarkness
            dark={viewerIsMaster ? dark * 0.55 : dark}
            lights={lights}
            width={map.cols * CELL}
            height={map.rows * CELL}
            cell={CELL}
          />
          <AttackFxLayer width={map.cols * CELL} height={map.rows * CELL} cell={CELL} />

          {/* Camada Interativa de Giz / Desenho Livre */}
          <canvas
            ref={chalkCanvasRef}
            width={map.cols * CELL}
            height={map.rows * CELL}
            onPointerDown={handleChalkDown}
            onPointerMove={handleChalkMove}
            onPointerUp={handleChalkUp}
            className={cn(
              "absolute inset-0 z-30 touch-none",
              chalkTool === "none" ? "pointer-events-none" : "cursor-crosshair pointer-events-auto",
            )}
          />

          {items
            .filter(
              (item) =>
                item.x >= 0 &&
                item.y >= 0 &&
                item.x < map.cols &&
                item.y < map.rows &&
                (viewerIsMaster || !fog[cellKey(item.x, item.y)]),
            )
            .map((item) => {
              const distance = itemDistances.get(item.id) ?? null;
              const adjacent = distance !== null && distance <= 1;
              // Bolsa na casa de alguém fica no canto, para não tapar o rosto.
              const tucked =
                item.icon === BAG_ICON && inside.some((t) => t.x === item.x && t.y === item.y);
              return (
                <div
                  key={item.id}
                  className={cn("absolute left-0 top-0 z-10", tucked && "pointer-events-none z-20")}
                  style={{
                    width: CELL,
                    height: CELL,
                    transform: `translate(${item.x * CELL}px, ${item.y * CELL}px)`,
                  }}
                >
                  <button
                    type="button"
                    aria-label={
                      item.is_chest
                        ? `${item.icon === BAG_ICON ? "Bolsa" : "Baú"}: ${item.name}`
                        : `${adjacent && item.collectible ? "Pegar" : "Item"}: ${item.name}`
                    }
                    title={
                      item.is_chest
                        ? adjacent || viewerIsMaster
                          ? `Abrir ${item.name}`
                          : `${item.name} · abre só de perto`
                        : adjacent && item.collectible
                          ? `Pegar ${item.name}`
                          : `${item.name}${item.movable ? " · objeto movível" : ""}`
                    }
                    className={cn(
                      "grid size-9 place-items-center border-2 border-primary bg-card text-xl",
                      item.is_chest ? "size-10 rounded-md" : "rounded-full",
                      adjacent && item.collectible && "animate-pulse",
                      tucked && "pointer-events-auto absolute bottom-0 right-0 size-5 border text-xs",
                    )}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => {
                      if (item.is_chest) {
                        if (viewerIsMaster) onOpenChest?.(item.id, sel?.id ?? null);
                        else if (adjacent && sel) onOpenChest?.(item.id, sel.id);
                        else if (sel) approach((x, y) => gridDistance(x, y, item.x, item.y) <= 1);
                        else toast("Abrir exige estar ao lado, no próprio turno.");
                        return;
                      }
                      const pick =
                        adjacent && item.collectible && sel
                          ? () => onPickItem?.(item.id, sel.id)
                          : null;
                      const goNear =
                        !adjacent && sel && !isMaster
                          ? () => approach((x, y) => gridDistance(x, y, item.x, item.y) <= 1)
                          : null;
                      if (onInspectItem) onInspectItem(item.id, { pick, goNear });
                      else (pick ?? goNear)?.();
                    }}
                  >
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt=""
                        className={cn(
                          "size-full object-cover",
                          item.is_chest ? "rounded-[4px]" : "rounded-full",
                        )}
                      />
                    ) : item.is_chest ? (
                      item.icon === BAG_ICON ? BAG_ICON : "🧰"
                    ) : (
                      <ItemArt item={item} className="p-0.5" />
                    )}
                  </button>
                  {adjacent && item.movable && sel?.characterId && (
                    <button
                      type="button"
                      aria-label={`Empurrar ${item.name}`}
                      title={`Empurrar ${item.name} (1 energia)`}
                      className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full border border-amber-200 bg-background text-amber-300"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => onPushItem?.(item.id, sel.id)}
                    >
                      <Move className="size-3" />
                    </button>
                  )}
                </div>
              );
            })}

          {reachable.map(([key, steps]) => {
            const [x = 0, y = 0] = key.split(",").map(Number);
            return (
              <span
                key={key}
                title={`${steps} ${steps === 1 ? "casa" : "casas"}`}
                className="pointer-events-none absolute left-0 top-0 grid place-items-center"
                style={{ width: CELL, height: CELL, transform: `translate(${x * CELL}px, ${y * CELL}px)` }}
              >
                <span className="size-2.5 rounded-full border border-background bg-primary/80" />
              </span>
            );
          })}

          {shownClues.map((clue) => {
            const done = clue.point.readings.every((r) => findOf(finds ?? [], viewerCharacterId, clue.point, r));
            // Se a casa já tem alguém, um item ou algo que se mexe, o ponto vira uma marca no canto.
            const small =
              occupied.has(clue.cell) ||
              placed.some((t) => cellKey(t.x!, t.y!) === clue.cell) ||
              !!parsePiece(images[clue.cell])?.piece.next;
            return (
              <button
                key={clue.cell}
                type="button"
                aria-label={`Ponto de investigação: ${clue.point.title}`}
                title={clue.point.title}
                onPointerDown={(e) => {
                  if (!editing) e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!viewAsPlayers) tapClue(clue);
                }}
                className={cn(
                  "absolute left-0 top-0 grid place-items-center",
                  small ? "z-20" : "z-10",
                  (editing || placement) && "pointer-events-none",
                )}
                style={{
                  width: small ? 22 : CELL,
                  height: small ? 22 : CELL,
                  transform: `translate(${clue.x * CELL}px, ${clue.y * CELL}px)`,
                }}
              >
                <span
                  className={cn(
                    "grid place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-paint",
                    small ? "size-5" : "size-7",
                    !viewerIsMaster && done && "opacity-60",
                    viewerIsMaster && !clue.point.visible && "border-dashed border-primary bg-background text-primary",
                  )}
                >
                  <Search className={small ? "size-3" : "size-4"} />
                </span>
              </button>
            );
          })}

          {placed.map((t) => (
            <button
              key={t.id}
              type="button"
              onPointerDown={(e) => {
                if (editing) return;
                e.stopPropagation();
                if (!canSelectToken(t)) {
                  if (
                    combatActive &&
                    currentCombatantId &&
                    currentCombatantId !== t.id &&
                    t.characterId === myCharacterId
                  ) {
                    toast("Movimento só no próprio turno.");
                  }
                  return;
                }
                setSelected((s) => (s === t.id ? null : t.id));
              }}
              aria-label={`${t.name}${t.current ? " (vez dele)" : ""}`}
              title={t.name}
              className={cn(
                "absolute left-0 top-0 grid place-items-center transition-transform duration-300 ease-out",
                editing && "pointer-events-none",
              )}
              style={{
                width: CELL,
                height: CELL,
                transform: `translate(${t.x! * CELL}px, ${t.y! * CELL}px)`,
              }}
            >
              <span className="relative">
                {t.current && (
                  <span className="absolute -inset-1.5 animate-ping rounded-full bg-primary/50" />
                )}
                <Avatar
                  src={t.avatar}
                  name={t.name}
                  tone={t.tone}
                  className={cn(
                    "relative size-9 text-xs shadow-paint",
                    t.out && "opacity-50 grayscale",
                    t.current && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                    sel?.id === t.id && (picked ? "ring-4 ring-foreground" : "ring-2 ring-foreground"),
                  )}
                />
                {t.conditions && t.conditions.length > 0 && (
                  <span className="absolute -right-2 -top-2 flex max-w-14 flex-wrap justify-end gap-px text-[11px] leading-none drop-shadow">
                    {t.conditions.slice(0, 3).map((c) => (
                      <span key={c} title={c} className="rounded-full bg-background/90 p-px">
                        {conditionEmoji(c)}
                      </span>
                    ))}
                  </span>
                )}
                {t.hpPct !== null && (
                  <span className="absolute -bottom-1 left-0 h-1 w-full overflow-hidden rounded-full bg-background">
                    <span
                      className={cn(
                        "block h-full",
                        t.hpPct > 0.5
                          ? "bg-success"
                          : t.hpPct > 0.25
                            ? "bg-warning"
                            : "bg-destructive",
                      )}
                      style={{ width: `${Math.max(0, t.hpPct) * 100}%` }}
                    />
                  </span>
                )}
              </span>
            </button>
          ))}
          {measuring && sel && hoverCell && sel.x !== null && sel.y !== null && (
            <svg
              className="pointer-events-none absolute inset-0"
              width={map.cols * CELL}
              height={map.rows * CELL}
            >
              <line
                x1={(sel.x + 0.5) * CELL}
                y1={(sel.y + 0.5) * CELL}
                x2={(hoverCell.x + 0.5) * CELL}
                y2={(hoverCell.y + 0.5) * CELL}
                stroke={
                  gridDistance(sel.x, sel.y, hoverCell.x, hoverCell.y) > selRange
                    ? "#ef4444"
                    : "#facc15"
                }
                strokeWidth="3"
                strokeDasharray="6 4"
              />
            </svg>
          )}
        </div>
      </div>

      {!editing && !placement && (nearby.length > 0 || (explorer && sel?.x != null)) && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2",
            // Só acompanha a tela quando há mesmo algo ao alcance.
            nearby.length > 0 && "sticky bottom-28 z-20 shadow-paint md:bottom-14",
          )}
          role="group"
          aria-label="Ações por perto"
        >
          {nearby.map((action) => (
            <Button
              key={action.key}
              variant="secondary"
              className="h-10 max-w-full"
              onClick={action.run}
            >
              <span className="truncate">{action.label}</span>
            </Button>
          ))}
          {explorer && (
            <Button size="sm" variant="outline" onClick={() => setSearching(true)}>
              <Search /> Procurar em volta
            </Button>
          )}
        </div>
      )}

      {(tray.length > 0 || picked) && !editing && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border p-2">
          {tray.length > 0 && (
            <span className="label-caps px-1 text-muted-foreground">Fora do mapa:</span>
          )}
          {tray.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (!canSelectToken(t)) {
                  if (
                    combatActive &&
                    currentCombatantId &&
                    currentCombatantId !== t.id &&
                    t.characterId === myCharacterId
                  ) {
                    toast("Movimento só no próprio turno.");
                  }
                  return;
                }
                setSelected((s) => (s === t.id ? null : t.id));
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-full border border-border py-0.5 pl-0.5 pr-3 text-sm",
                selected === t.id && "ring-2 ring-foreground",
              )}
            >
              <Avatar src={t.avatar} name={t.name} tone={t.tone} className="size-7 text-[10px]" />
              {t.name}
            </button>
          ))}
          {picked && picked.x !== null && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => {
                onMove(picked.id, null, null);
                setSelected(null);
              }}
            >
              <LogOut /> Tirar {picked.name} do mapa
            </Button>
          )}
        </div>
      )}

      {editingClue && (
        <ClueEditor
          key={editingClue.point.id}
          point={editingClue.point}
          isNew={editingClue.isNew}
          people={people}
          finds={finds ?? []}
          skillValue={skillValue}
          onClose={() => setEditingClue(null)}
          onSave={(point) => {
            saveClues({ ...clues, [editingClue.cell]: point });
            setEditingClue(null);
          }}
          onDelete={() => {
            if (!window.confirm(`Apagar o ponto "${editingClue.point.title}"?`)) return;
            const { [editingClue.cell]: _gone, ...rest } = clues;
            saveClues(rest);
            setEditingClue(null);
          }}
          onReset={() => {
            clearFinds(editingClue.point)
              .then(() => toast.success("Ponto reaberto para todos."))
              .catch((error: Error) => toast.error(`Não deu para liberar: ${error.message}`))
              .finally(() => void refreshFinds());
          }}
        />
      )}
      {examined && examiner && (
        <InvestigateDialog
          point={examined}
          person={examiner}
          finds={finds ?? []}
          skillValue={skillValue}
          near={!!explorer && !!examinedAt && !!inReach(sel, examinedAt)}
          eye={eye}
          onRoll={(reading) => void examine(examined, reading)}
          onPush={(reading) => void pushClue(examined, reading)}
          onClose={() => setExamining(null)}
        />
      )}
      <Dialog open={aroundOpen && !!explorer} onOpenChange={setAroundOpen}>
        <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ao alcance</DialogTitle>
            <DialogDescription>
              {nearby.length > 0
                ? "O que está ao alcance, ou o que mais pode estar escondido."
                : "Nada à vista daqui. Resta procurar em volta ou mudar de posição."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {nearby.map((action) => (
              <Button
                key={action.key}
                variant="secondary"
                className="h-auto min-h-11 w-full justify-start whitespace-normal text-left"
                onClick={() => {
                  setAroundOpen(false);
                  action.run();
                }}
              >
                {action.label}
              </Button>
            ))}
            <Button
              variant="outline"
              className="h-11 w-full justify-start"
              onClick={() => {
                setAroundOpen(false);
                setSearching(true);
              }}
            >
              <Search /> Procurar em volta
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {searching && explorer && (
        <SearchDialog
          person={explorer}
          skillValue={skillValue}
          onRoll={(key) => void searchAround(key)}
          onClose={() => setSearching(false)}
        />
      )}

      {/* Modal Post-it Secreto nos Ladrilhos */}
      <Dialog open={!!postItModal} onOpenChange={(open) => !open && setPostItModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display uppercase tracking-wider text-amber-400">
              📌 Post-it Secreto do Mestre
            </DialogTitle>
            <DialogDescription>
              Casa: ({postItModal?.key.split(",")[0]}, {postItModal?.key.split(",")[1]}). Esta nota é invisível para os jogadores.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <Textarea
              rows={4}
              value={postItModal?.text ?? ""}
              onChange={(e) => postItModal && setPostItModal({ ...postItModal, text: e.target.value })}
              placeholder="Ex.: Armadilha oculta, armário revistável, pista sobre a vítima..."
              className="border-amber-500/40 bg-amber-950/20 text-sm"
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => postItModal && savePostItNote(postItModal.key, "")}
            >
              Excluir Nota
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setPostItModal(null)}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="paint"
                onClick={() => postItModal && savePostItNote(postItModal.key, postItModal.text)}
              >
                Salvar Post-it
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
