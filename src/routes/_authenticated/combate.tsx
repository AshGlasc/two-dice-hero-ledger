import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dices,
  Film,
  Ghost,
  Grid,
  ImagePlus,
  Map,
  MessageSquareQuote,
  Minus,
  PackageOpen,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  X,
  Ellipsis,
  Eye,
  EyeOff,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ActPanel, type Actor, type Fallen } from "@/components/rpg/ActPanel";
import { MasterEye } from "@/components/rpg/Eye";
import { PlayerStrip } from "@/components/rpg/PlayerStrip";
import { AttackDialog, type AttackTarget } from "@/components/rpg/AttackDialog";
import { BodyMap } from "@/components/rpg/BodyMap";
import { rotateQueue } from "@/lib/progression";
import {
  mentalReduction,
  painReduction,
  parseChestItems,
  removeChestEntry,
  type ChestEntry,
} from "@/lib/passives";
import { playSound } from "@/lib/audio";
import { blastHits, type SceneEvent } from "@/lib/scene-effects";
import { fxKindFor, playAttackFx, readFx, type AttackFx } from "@/lib/attack-fx";
import { isSilentRoll } from "@/lib/silent-roll";
import { ChestDialog } from "@/components/rpg/ChestDialog";
import { NpcLootDialog } from "@/components/rpg/Loot";
import { SceneBar } from "@/components/rpg/Scenes";
import { DangerClock } from "@/components/rpg/DangerClock";
import { giveCatalogItem } from "@/lib/give-item";
import { assertRoom, warnOverLimit } from "@/lib/inventory";
import {
  afterTry,
  causeOf,
  DOWNED_ROUNDS,
  DOWNED_ROUNDS_CRIT,
  downedText,
  HELP_SKILL,
  isDead,
  itemAtRisk,
  parseDowned,
  RESIST_SKILL,
  SAVE_DIFFICULTY,
  sequelaFor,
  sequelasOf,
  type Downed,
} from "@/lib/downed";
import { COVER_BONUS, coverBonus, coverCounts } from "@/lib/cover";
import { isFungal, traitAttack, withTraits } from "@/lib/monster-nature";
import { raiseInfected } from "@/lib/raise-infected";
import {
  BREATH_HEAL,
  companionLevel,
  hasPerk,
  perkMove,
  shellReady,
} from "@/lib/fungus-tree";
import { ignoresCover, talentLevel } from "@/lib/talents";
import { BLOOD_HP, bloodReload, modEffects, reloadName } from "@/lib/weapon-mods";
import { drinkBlood } from "@/lib/weapon-mod-actions";
import { DOMINATED, dominateBlock, dominatePatch, isDominated, SHUT_MIND } from "@/lib/dominate";
import { NetworkButton } from "@/components/rpg/FungusTree";
import {
  fungalEffectOf,
  fungalWasteText,
  infectionOf,
  isFungusFree,
  itemReacts,
} from "@/lib/infection";
import { applyFungalItem, reviveHost } from "@/lib/infection-actions";
import { addSequela, changeSanity } from "@/lib/sanity-actions";
import { feedCharacter, refundUnit, spendUnit } from "@/lib/spend-item";
import { BAG_ICON, changeLoot, deliverEntry, entryName, hasLoot, lootOf, lootWarning, newEntry } from "@/lib/loot";
import { loreBlocksUse } from "@/lib/item-lore";
import { monsterWeaponOptions } from "@/lib/monster-weapons";
import { MapItemDialog } from "@/components/rpg/MapItemDialog";
import { Avatar } from "@/components/rpg/AvatarUpload";
import { BattleMap, type MapToken } from "@/components/rpg/BattleMap";
import { IntimidateDialog } from "@/components/rpg/IntimidateDialog";
import { SideTag } from "@/components/rpg/Sides";
import { ConvinceDialog } from "@/components/rpg/ConvinceDialog";
import { QuickRollPanel } from "@/components/rpg/QuickRollPanel";
import { RegionalMapViewer } from "@/components/rpg/RegionalMap";
import { ALL_SKILLS, type AttributeKey } from "@/lib/skills";
import { ATTRIBUTE_THEME } from "@/lib/attribute-theme";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { useCombat } from "@/hooks/use-combat";
import { useBattleMap } from "@/hooks/use-battle-map";
import { supabase } from "@/integrations/supabase/client";
import {
  ATTACK_SKILLS,
  awakeWeapon,
  BODY_TARGETS,
  armorPartForTarget,
  armorReductionForTarget,
  bodyTargetDefenseModifier,
  commandedBy,
  CONDITIONS,
  attackConditionPenalty,
  isShot,
  CONDITION_TEXT,
  conditionMove,
  conditionPenalty,
  defenseConditionPenalty,
  hpState,
  conditionEmoji,
  INITIATIVE_SKILL,
  attackOptionsForCharacter,
  attackOptionsForMonster,
  stepsLeft,
  canMoveTo,
  changeHp,
  cellKey,
  consumeUse,
  infectedPenalty,
  DEFEND_BONUS,
  DODGE_SKILL,
  dodgeOutcome,
  monsterMental,
  RESIST_BASE,
  gridDistance,
  groupEvents,
  intimidationRetreatCell,
  pushedCell,
  MOVEMENT_RANGE,
  moveRangeFor,
  monsterMoveRange,
  nextTurn,
  playerCombatStats,
  outOfTurn,
  previousTurn,
  rollDamage,
  rollHit,
  sameSide,
  skillValueFor,
  sortByInitiative,
  uniqueName,
  walkReach,
  type AttackOption,
  type BodyTarget,
  type Fog,
  type Terrain,
  tokenVisible,
  parseDurations,
  planNextTurn,
} from "@/lib/combat";
import {
  cellBeside,
  COMPANION_ARMOR_MAX,
  companionAttack,
  companionOf,
  companionOwner,
  companionStats,
} from "@/lib/companion";
import { EFFECT_TO_CONDITION_NAME, isCustomAttack } from "@/lib/custom-attacks";
import {
  appSettingsQuery,
  applyMasterDifficulty,
  calculateDifficultyBonus,
  parseDifficultyModifiers,
} from "@/lib/difficulty";
import { useBodyPart } from "@/hooks/use-body-part";
import { getPlayerCharacterId } from "@/lib/player-character";
import { postCombatStartToDiscord } from "@/lib/discord-webhook";
import { updateChest } from "@/lib/chest";
import { logRolls } from "@/lib/roll-log";
import { noteSceneAction } from "@/lib/xp-actions";
import {
  defaultMonsterBodyParts,
  monsterBodyTargetOptions,
  monsterBodyType,
} from "@/lib/monster-body";
import {
  canDeliver,
  fungusUnlocked,
  FUNGAL_SANITY,
  INFECTED_ROUNDS,
  keepsGrip,
} from "@/lib/weapon-mods";
import { maxEnergyFor, survivalEffectOf } from "@/lib/survival";
import { fileToSmallImage } from "@/lib/image";
import {
  battleMapQuery,
  battleMapItemsQuery,
  bodyPartsQuery,
  combatQuery,
  combatGroupQuery,
  combatEventsQuery,
  monstersQuery,
  type Combatant,
  type CombatGroupData,
  type Character,
  type BattleMapItem,
  type Weapon,
} from "@/lib/rpg-queries";
import { BODY_PARTS, DIFFICULTIES, roll2d6, rollD6 } from "@/lib/skills";
import { openSide, REGARD_BONUS, regardFor } from "@/lib/sides";
import { cn } from "@/lib/utils";
import {
  characterWounds,
  parseWounds,
  partOfTarget,
  severeCondition,
  WOUND_ROUNDS,
  woundAfterHit,
  woundName,
  woundPenalties,
  woundThreshold,
  worstWound,
  type Wounds,
} from "@/lib/wounds";
import { MANEUVER_ROUNDS } from "@/lib/maneuvers";

/** Último turno já avisado com som neste aparelho. */
let turnHeard: string | null = null;
const EVENT_NAMES = { explosao: "Explosão", ruido: "Ruído", infectado: "o infectado" } as const;

export const Route = createFileRoute("/_authenticated/combate")({
  head: () => ({
    meta: [
      { title: "Combate — Eco dos Caídos" },
      { name: "description", content: "Mapa de batalha, iniciativa e turnos ao vivo para a mesa." },
      { property: "og:title", content: "Combate — Eco dos Caídos" },
      {
        property: "og:description",
        content: "Mapa de batalha, iniciativa e turnos ao vivo para a mesa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(combatQuery),
      context.queryClient.ensureQueryData(combatGroupQuery),
      context.queryClient.ensureQueryData(monstersQuery),
      context.queryClient.ensureQueryData(battleMapQuery),
      context.queryClient.ensureQueryData(battleMapItemsQuery),
    ]),
  component: CombatPage,
});

/** Perda com sinal; negativo é bônus. */
const signedLoss = (n: number) => `${n > 0 ? "−" : "+"}${Math.abs(n)}`;

const withHp = (x: Combatant) => ({ ...x, hp_current: x.hp_current ?? 0, hp_max: x.hp_max ?? 0 });

function CombatPage() {
  const { data: raw } = useSuspenseQuery(combatQuery);
  const { data: combatEvents = [] } = useQuery(combatEventsQuery);
  const combat = {
    ...raw,
    combatants: raw.combatants.map(withHp),
  };
  const { data: group } = useSuspenseQuery(combatGroupQuery);
  const { data: monsterSheets } = useSuspenseQuery(monstersQuery);
  /** Fichas com os traços já somados: toda conta da cena sai daqui. */
  const monsters = useMemo(() => monsterSheets.map(withTraits), [monsterSheets]);
  const { data: map } = useSuspenseQuery(battleMapQuery);
  const { data: mapItems } = useSuspenseQuery(battleMapItemsQuery);
  /** Bolsa caída não fecha porta nem corredor: dá para pisar nela. */
  const solidItems = mapItems.filter((x) => x.icon !== BAG_ICON);
  const myId = getPlayerCharacterId();
  const { data: myBodyParts = [] } = useQuery({
    ...bodyPartsQuery(myId ?? ""),
    enabled: !!myId,
  });
  const { data: catalogItems = [] } = useQuery({
    queryKey: ["catalog_items"],
    queryFn: async () => {
      const { data, error } = await supabase.from("catalog_items").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
  const mapItemsWithIcons = useMemo(
    () =>
      mapItems.map((item) => {
        const catalogItem = catalogItems.find((candidate) => candidate.id === item.catalog_item_id);
        return item.image_url || !catalogItem?.image_url
          ? item
          : { ...item, image_url: catalogItem.image_url };
      }),
    [mapItems, catalogItems],
  );
  const { data: appSettings } = useQuery(appSettingsQuery);
  /** O que o mestre pode pôr no mapa e nos baús agora. */
  const deliverable = catalogItems
    .filter((item) => canDeliver(item, fungusUnlocked(appSettings)))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const { isMaster } = useMasterAuth();
  const c = useCombat();
  const saveMap = useBattleMap();
  const qc = useQueryClient();
  const [hpDelta, setHpDelta] = useState(1);
  /** Cartões abertos à mão; o de quem age e o do próprio personagem estão sempre abertos. */
  const [openCards, setOpenCards] = useState<string[]>([]);
  const [quickRollOpen, setQuickRollOpen] = useState(false);
  const mapArea = useRef<HTMLDivElement>(null);
  const [mapRequest, setMapRequest] = useState<{ kind: "move" | "around"; tokenId: string } | null>(
    null,
  );
  const clearMapRequest = useCallback(() => setMapRequest(null), []);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState("");
  const usingItem = useRef(false);
  /** Item do chão aberto para ler. */
  const [inspected, setInspected] = useState<{
    itemId: string;
    pick: (() => void) | null;
    goNear: (() => void) | null;
  } | null>(null);
  const [chestView, setChestView] = useState<{ itemId: string; tokenId: string | null } | null>(
    null,
  );
  /** Acontecimento do painel Clima à espera da casa. */
  const [marking, setMarking] = useState<SceneEvent | null>(null);
  const [placing, setPlacing] = useState<{
    kind: "character" | "monster" | "item" | "chest";
    id: string;
    label: string;
  } | null>(null);
  const [reaction, setReaction] = useState<{ defenderId: string; attackerId: string } | null>(
    null,
  );
  const [turnEffect, setTurnEffect] = useState<{
    combatantId: string;
    name: string;
    conditions: string[];
    damageRolls: number[];
  } | null>(null);

  // Módulo 3 & 4: Teatro da Mente, Condições Post-it, Presença Perturbadora
  /** Cena montada: o mapa recomeça, sem o rascunho do desenho anterior. */
  const [mounted, setMounted] = useState(0);
  const [viewMode, setViewMode] = useState<"grid" | "theater">("grid");
  const [combatMapTab, setCombatMapTab] = useState<"tactical" | "regional">("tactical");
  const [theaterBackgroundDialogOpen, setTheaterBackgroundDialogOpen] = useState(false);
  const [theaterBackgroundDraft, setTheaterBackgroundDraft] = useState("");
  const theaterBackgroundFileRef = useRef<HTMLInputElement>(null);
  const [customConditionModal, setCustomConditionModal] = useState<{ combatantId: string; name: string } | null>(null);
  const [newConditionText, setNewConditionText] = useState("");
  const [disturbingPresenceOpen, setDisturbingPresenceOpen] = useState(false);
  const [disturbingPresenceDc, setDisturbingPresenceDc] = useState(12);
  const [presencePrompt, setPresencePrompt] = useState<{ promptId: string; dc: number } | null>(
    null,
  );
  const [presenceSkill, setPresenceSkill] = useState<"vigor" | "compostura">("vigor");
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const activePresencePromptId = useRef<string | null>(null);
  const processedPresenceResults = useRef(new Set<string>());
  const seenPresencePrompts = useRef(new Set<string>());

  const order = sortByInitiative(combat.combatants);
  const slots = order.map((x) => ({ id: x.id, out: outOfTurn(x) }));
  const { state } = combat;
  /** Estado de quem está em 0 PV; null para quem está de pé, monstros e bancos sem a regra. */
  const clock = combat.state.active ? combat.state.round : null;
  const downedOf = (x: Combatant) =>
    x.kind === "character" && (x.hp_current ?? 0) <= 0 ? parseDowned(x.downed) : null;
  const terrain = (map.terrain ?? {}) as Terrain;
  const fog = (map.fog ?? {}) as Fog;
  /** Monstro sob a névoa não aparece em listas, alvos nem avisos dos jogadores. */
  const seenByPlayers = (x: Combatant) =>
    x.kind !== "monster" ||
    x.pos_x == null ||
    x.pos_y == null ||
    tokenVisible(fog, x.pos_x, x.pos_y, false, false);
  const visibleToMe = (x: Combatant) => isMaster || seenByPlayers(x) || commandedBy(x, myId);

  /** Nome para avisos e registros que a mesa toda lê. */
  const publicName = (x: Combatant) => (seenByPlayers(x) ? x.name : "Alguém na névoa");

  // Efeitos de ataque: quem ataca desenha na própria tela e avisa as outras.
  const fxChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  useEffect(() => {
    const channel = supabase
      .channel("combat-fx")
      .on("broadcast", { event: "ATTACK_FX" }, ({ payload }) => {
        const fx = readFx(payload);
        if (fx) playAttackFx(fx);
      })
      .subscribe();
    fxChannel.current = channel;
    return () => {
      fxChannel.current = null;
      void supabase.removeChannel(channel);
    };
  }, []);
  const showAttackFx = (
    attacker: Combatant,
    target: Combatant,
    fx: Pick<AttackFx, "kind" | "outcome" | "damage">,
  ) => {
    if (target.pos_x == null || target.pos_y == null) return;
    const from =
      attacker.pos_x == null || attacker.pos_y == null
        ? null
        : { x: attacker.pos_x, y: attacker.pos_y };
    const full: AttackFx = { ...fx, from, to: { x: target.pos_x, y: target.pos_y } };
    // Explosão que pega alguém na névoa não pode contar isso ao jogador.
    if (!visibleToMe(target)) return;
    playAttackFx(full);
    // Rolagem silenciosa e alvo na névoa ficam só com quem rolou; atacante na névoa não é revelado.
    if (isSilentRoll() || !seenByPlayers(target)) return;
    void fxChannel.current
      ?.send({
        type: "broadcast",
        event: "ATTACK_FX",
        payload: { ...full, from: seenByPlayers(attacker) ? from : null },
      })
      .catch((error: unknown) => console.error("Não foi possível mostrar o efeito na mesa.", error));
  };
  /** Efeito solto pelo mestre: toda a mesa vê e ouve, mesmo dentro da névoa. */
  const showSceneFx = (fx: Omit<AttackFx, "from">) => {
    const full: AttackFx = { ...fx, from: null, scene: true };
    playAttackFx(full);
    void fxChannel.current
      ?.send({ type: "broadcast", event: "ATTACK_FX", payload: full })
      .catch((error: unknown) => console.error("Não foi possível mostrar o efeito na mesa.", error));
  };

  // Aviso sonoro quando chega a vez de quem este aparelho comanda.
  const turnOf = combat.combatants.find((x) => x.id === state.current_combatant_id);
  const myTurnKey =
    state.active && !isMaster && turnOf && commandedBy(turnOf, myId)
      ? `${state.round}:${turnOf.id}`
      : null;
  const othersTurn = !!turnOf && !myTurnKey;
  useEffect(() => {
    // Sair do Combate e voltar no mesmo turno não avisa de novo.
    if (myTurnKey && myTurnKey !== turnHeard) playSound("turno");
    if (myTurnKey || othersTurn) turnHeard = myTurnKey;
  }, [myTurnKey, othersTurn]);

  const presenceContext = useRef({
    isMaster,
    myId,
    combatants: combat.combatants,
    characters: group.characters,
  });
  presenceContext.current = {
    isMaster,
    myId,
    combatants: combat.combatants,
    characters: group.characters,
  };

  useEffect(() => {
    const channel = supabase
      .channel("combat-presence")
      .on("broadcast", { event: "PRESENCE_PROMPT" }, ({ payload }) => {
        const event = payload as { promptId?: unknown; dc?: unknown };
        if (
          typeof event.promptId !== "string" ||
          typeof event.dc !== "number" ||
          !Number.isFinite(event.dc)
        )
          return;
        const { isMaster: master, myId: characterId, combatants } = presenceContext.current;
        if (
          master ||
          !characterId ||
          !combatants.some((combatant) => combatant.character_id === characterId) ||
          seenPresencePrompts.current.has(event.promptId)
        )
          return;
        seenPresencePrompts.current.add(event.promptId);
        setPresenceSkill("vigor");
        setPresencePrompt({ promptId: event.promptId, dc: event.dc });
      })
      .on("broadcast", { event: "PRESENCE_RESULT" }, async ({ payload }) => {
        const event = payload as {
          promptId?: unknown;
          characterId?: unknown;
          skill?: unknown;
          total?: unknown;
          dc?: unknown;
          success?: unknown;
        };
        if (
          typeof event.promptId !== "string" ||
          typeof event.characterId !== "string" ||
          (event.skill !== "vigor" && event.skill !== "compostura") ||
          typeof event.total !== "number" ||
          typeof event.dc !== "number" ||
          typeof event.success !== "boolean" ||
          !presenceContext.current.isMaster ||
          event.promptId !== activePresencePromptId.current
        )
          return;
        const resultKey = `${event.promptId}:${event.characterId}`;
        if (processedPresenceResults.current.has(resultKey)) return;
        const { combatants, characters } = presenceContext.current;
        const combatant = combatants.find((item) => item.character_id === event.characterId);
        const character = characters.find((item) => item.id === event.characterId);
        if (!combatant || !character) return;
        processedPresenceResults.current.add(resultKey);

        try {
          const description = event.success
            ? `${character.name} resistiu à Presença Perturbadora (${event.skill}, ${event.total} vs CD ${event.dc}).`
            : `${character.name} falhou na Presença Perturbadora (${event.skill}, ${event.total} vs CD ${event.dc}) e ficou Abalado (-1 atk 1ª rodada).`;
          if (!event.success) {
            const conditions = Array.isArray(combatant.custom_conditions)
              ? combatant.custom_conditions.filter(
                (condition): condition is string => typeof condition === "string",
              )
              : [];
            const shaken = "Abalado (-1 atk 1ª rodada)";
            if (!conditions.includes(shaken)) {
              const { error } = await supabase
                .from("combatants")
                .update({ custom_conditions: [...conditions, shaken] })
                .eq("id", combatant.id);
              if (error) throw error;
            }
          }
          if (!event.success) await changeSanity(character.id, -1, "Presença Perturbadora");
          const { error } = await supabase.from("combat_events").insert({
            character_id: character.id,
            character_name: character.name,
            description,
          });
          if (error) throw error;
          await Promise.all([
            qc.invalidateQueries({ queryKey: ["combat"] }),
            qc.invalidateQueries({ queryKey: ["combat_events"] }),
          ]);
          toast[event.success ? "success" : "warning"](description);
        } catch (error) {
          processedPresenceResults.current.delete(resultKey);
          toast.error(
            `Não foi possível registrar o teste: ${error instanceof Error ? error.message : "erro desconhecido"}`,
          );
        }
      })
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("O canal de Presença Perturbadora falhou.", error);
          toast.error("Não foi possível conectar ao canal de Presença Perturbadora.");
        }
      });
    presenceChannelRef.current = channel;
    return () => {
      presenceChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  /** Perícia que está sendo usada quando vale a melhor de duas. */
  const bestSkill = (characterId: string, a: string, b: string) =>
    skillValueFor(group, characterId, a) >= skillValueFor(group, characterId, b) ? a : b;
  const monsterOf = (x: Combatant) => monsters.find((m) => m.id === x.monster_id);
  /** Quanto o alvo resiste com a cabeça: perícia do personagem ou mental do monstro. */
  const mentalOf = (x: Combatant) =>
    x.character_id
      ? skillValueFor(group, x.character_id, bestSkill(x.character_id, "vontade", "compostura")) -
        infectedPenalty(x.conditions)
      : monsterMental(monsterOf(x)) - penaltiesOf(x).mental - infectedPenalty(x.conditions);
  /** Números abertos à mesa: personagem, aliado ou inimigo revelado. Antes da 0038, tudo aberto. */
  const openNumbers = (x: Combatant) =>
    // Dominado por um turno não entrega a ficha.
    x.kind === "character" || (!!x.controller_id && !isDominated(x)) || x.revealed !== false;
  /** A rolagem vai para a mesa e o Discord: a dificuldade entregaria a defesa escondida. */
  const tableRoll = <T extends { difficulty: number | null }>(roll: T, target: Combatant): T =>
    openNumbers(target) ? roll : { ...roll, difficulty: null };
  /** Intimidar e Convencer: 2d6 + perícia contra 7 + mental do alvo. */
  const mentalTest = (
    attacker: Combatant,
    characterId: string,
    target: Combatant,
    skillKey: string,
    extra = 0,
  ) => {
    const masterBonus = calculateDifficultyBonus(
      appSettings?.difficulty_modifiers
        ? parseDifficultyModifiers(appSettings.difficulty_modifiers)
        : null,
      characterId,
      skillKey,
    );
    const roll = roll2d6(
      skillValueFor(group, characterId, skillKey) - conditionPenalty(attacker.conditions) +
        // Só Convencer e Intimidar passam por aqui.
        talentLevel(
          group.characters.find((ch) => ch.id === characterId),
          "leitura",
        ) +
        extra,
      Math.max(
        2,
        RESIST_BASE +
          mentalOf(target) -
          // Condição enfraquece a resistência de personagem, não a de monstro.
          (target.character_id ? conditionPenalty(target.conditions) : 0) +
          masterBonus,
      ),
    );
    return {
      roll,
      success: roll.outcome === "success" || roll.outcome === "critical-success",
      log: { result: tableRoll(roll, target), skillKey, ...(masterBonus !== 0 ? { masterBonus } : {}) },
    };
  };
  const energyValue = (characterId: string, key: "vigor" | "vontade") => {
    const character = group.characters.find((item) => item.id === characterId);
    if (!character) return 0;
    return skillValueFor(group, characterId, key) + (character.energia_atual <= 0 ? 2 : 0);
  };
  const maxEnergy = (
    characterId: string,
    survivalOverrides?: { hunger_state?: string | null; thirst_state?: string | null },
  ) => {
    const character = group.characters.find((item) => item.id === characterId);
    if (!character) return 1;
    const vigorBonus =
      group.skills.find((skill) => skill.character_id === characterId && skill.skill_key === "vigor")
        ?.bonus ?? 0;
    const willBonus =
      group.skills.find((skill) => skill.character_id === characterId && skill.skill_key === "vontade")
        ?.bonus ?? 0;
    return maxEnergyFor({ ...character, ...survivalOverrides }, vigorBonus, willBonus);
  };
  const persistEnergy = async (characterId: string, value: number) => {
    const maximum = maxEnergy(characterId);
    const { error } = await supabase
      .from("characters")
      .update({ energia_atual: Math.max(0, Math.min(maximum, value)), energia_maxima: maximum })
      .eq("id", characterId);
    if (error) throw error;
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: ["sheet", characterId] });
  };
  const spendEnergy = async (attacker: Combatant, cost: number) => {
    if (!attacker.character_id || cost <= 0) return { accepted: true, hpCost: 0 };
    const character = group.characters.find((item) => item.id === attacker.character_id);
    if (!character) return { accepted: false, hpCost: 0 };
    const energy = Math.max(0, character.energia_atual);
    const hpCost = Math.max(0, cost - energy);
    if (
      hpCost > 0 &&
      !window.confirm(
        `Energia insuficiente. Esforço Desesperado gastará ${energy} energia e causará ${hpCost} de dano direto aos PV. Continuar?`,
      )
    ) {
      return { accepted: false, hpCost: 0 };
    }
    try {
      await persistEnergy(attacker.character_id, Math.max(0, energy - cost));
      return { accepted: true, hpCost };
    } catch (error) {
      toast.error(
        `Não foi possível atualizar a energia: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
      return { accepted: false, hpCost: 0 };
    }
  };
  const recoverPassiveEnergy = (combatantId: string) => {
    const combatant = combat.combatants.find((item) => item.id === combatantId);
    if (combatant?.kind !== "character" || !combatant.character_id) return;
    const character = group.characters.find((item) => item.id === combatant.character_id);
    if (!character) return;
    const vigor = energyValue(character.id, "vigor");
    const will = energyValue(character.id, "vontade");
    void persistEnergy(
      character.id,
      character.energia_atual + 1 + Math.floor((vigor + will) / 2),
    ).catch((error: unknown) => {
      console.error("Falha na regeneração passiva de energia.", error);
      toast.error("Não foi possível regenerar a energia.");
    });
  };
  const bodyPart = useBodyPart();
  /** Ferimentos de personagem ficam na ficha; os de inimigo, no próprio combatente. */
  const woundsOf = (x: Combatant): Wounds =>
    x.character_id ? characterWounds(group.body, x.character_id) : parseWounds(x.wounds);
  const penaltiesOf = (x: Combatant) => woundPenalties(woundsOf(x), x.kind === "monster");
  const conditionDurationsOf = (combatant: Combatant) =>
    parseDurations(combatant.condition_durations);
  /** Salva e espera o banco confirmar, para a troca de turno enxergar o resultado. */
  const saveCombatants = async (changes: Parameters<typeof c.update.mutateAsync>[0]) => {
    try {
      await c.update.mutateAsync(changes);
      return true;
    } catch {
      return false; // useCombat já avisou o erro na tela.
    }
  };
  const logCombatEvent = async (combatant: Combatant, description: string) => {
    const { error } = await supabase.from("combat_events").insert({
      character_id: combatant.character_id,
      character_name: combatant.name,
      description,
    });
    if (error) {
      console.error("Não foi possível registrar a ação no log de combate.", error);
      toast.error("A ação foi aplicada, mas não foi possível registrar no log.");
      return;
    }
    void qc.invalidateQueries({ queryKey: ["combat_events"] });
  };

  const occupied = () =>
    new Set(
      combat.combatants
        .filter(
          (x) => x.pos_x != null && x.pos_y != null && !(x.kind === "monster" && x.hp_current <= 0),
        )
        .map((x) => cellKey(x.pos_x!, x.pos_y!)),
    );

  const avatarOf = (x: Pick<Combatant, "kind" | "character_id" | "monster_id">) =>
    x.kind === "character"
      ? (group.characters.find((ch) => ch.id === x.character_id)?.avatar_url ?? "")
      : (monsters.find((m) => m.id === x.monster_id)?.avatar_url ?? "");

  const addCharacter = (id: string, cell: { x: number; y: number }) => {
    const ch = group.characters.find((x) => x.id === id);
    if (!ch) return;
    const s = playerCombatStats(ch.fisico, ch.motor, ch.fungus);
    c.add.mutate([
      {
        kind: "character",
        character_id: ch.id,
        name: ch.name,
        hp_current: s.hp,
        hp_max: s.hp,
        defense: s.defense,
        attack_bonus: Math.max(...ATTACK_SKILLS.map((a) => skillValueFor(group, ch.id, a.key))),
        initiative_bonus: skillValueFor(group, ch.id, INITIATIVE_SKILL),
        pos_x: cell.x,
        pos_y: cell.y,
      },
    ]);
  };

  const addMonster = (id: string, cell: { x: number; y: number }, onAdded?: () => void) => {
    const m = monsters.find((x) => x.id === id);
    if (!m) return;
    c.add.mutate([
      {
        kind: "monster",
        monster_id: m.id,
        name: uniqueName(
          m.name,
          combat.combatants.map((x) => x.name),
        ),
        hp_current: m.hp_max,
        hp_max: m.hp_max,
        defense: m.defense,
        attack_bonus: m.attack_bonus,
        initiative_bonus: m.initiative_bonus,
        pos_x: cell.x,
        pos_y: cell.y,
      },
    ], onAdded ? { onSuccess: onAdded } : undefined);
  };

  const fungalMonsters = monsters.filter(isFungal);
  const runSceneEvent = async (event: SceneEvent, cell: { x: number; y: number }) => {
    if (event.kind === "infectado") {
      addMonster(event.monsterId, cell, () =>
        showSceneFx({ kind: "infectado", to: cell, outcome: "area", damage: 0 }),
      );
      return;
    }
    if (event.kind === "ruido") {
      showSceneFx({ kind: "ruido", to: cell, outcome: "area", damage: 0 });
      return;
    }
    const damage = event.dice > 0 ? rollDamage({ count: event.dice, sides: 6, bonus: 0 }) : 0;
    let scene = combat.combatants;
    if (damage > 0) {
      // Relê do banco: um golpe de outro aparelho pode não ter chegado a esta tela.
      const { data, error: readError } = await supabase.from("combatants").select("*");
      if (readError) {
        toast.error("A explosão não aconteceu: sem conexão com a mesa. Repetir a ação.");
        return;
      }
      scene = data.map(withHp);
    }
    const hits = blastHits(scene, cell, damage, (x) =>
      shellReady(
        x,
        group.characters.find((ch) => ch.id === x.character_id),
        companionOwner(x, group.characters),
      ),
    );
    if (hits.length > 0) {
      const saved = await saveCombatants(
        hits.map(({ target, patch }) => ({
          id: target.id,
          patch: {
            ...patch,
            // Sem a migração 0037 a coluna não existe: nada de prazo.
            ...("hp_current" in patch &&
            patch.hp_current <= 0 &&
            target.kind === "character" &&
            "downed" in target
              ? {
                  downed: {
                    until: state.active ? state.round + DOWNED_ROUNDS : null,
                    part: "tronco" as const,
                    cause: "queimadura" as const,
                  },
                }
              : {}),
          },
        })),
      );
      if (!saved) return;
    }
    showSceneFx({ kind: "explosao", to: cell, outcome: "area", damage: 0 });
    for (const { target, damage: lost } of hits) {
      if (lost === 0) continue;
      const number = {
        kind: "numero" as const,
        to: { x: target.pos_x!, y: target.pos_y! },
        outcome: "hit" as const,
        damage: lost,
      };
      if (seenByPlayers(target)) showSceneFx(number);
      else playAttackFx({ ...number, from: null, scene: true });
    }
    if (damage === 0) return;
    const report = (list: typeof hits) =>
      list
        .map((h) => (h.damage > 0 ? `${h.target.name} −${h.damage}` : `${h.target.name} protegido`))
        .join(", ");
    toast.warning(`Explosão de ${damage}: ${report(hits) || "ninguém por perto"}.`);
    const seen = hits.filter((h) => seenByPlayers(h.target));
    const { error } = await supabase.from("combat_events").insert({
      character_id: null,
      character_name: "Explosão",
      description: seen.length > 0 ? `${report(seen)}.` : "Estrondo na cena.",
    });
    if (error) console.error("Explosão sem registro no log de combate.", error);
    void qc.invalidateQueries({ queryKey: ["combat_events"] });
  };

  /** Companheiro entra ao lado do dono, já com a força limitada pelo nível dele. */
  const callingRef = useRef(false);
  const [calling, setCalling] = useState(false);
  /** Um toque por vez: o segundo toque de um clique duplo não chama outro nem manda embora. */
  const companionTap = async (run: () => Promise<unknown>) => {
    if (callingRef.current) return;
    callingRef.current = true;
    setCalling(true);
    try {
      await run();
    } catch {
      // useCombat já avisou o erro na tela.
    } finally {
      setCalling(false);
      setTimeout(() => (callingRef.current = false), 700);
    }
  };
  const callCompanion = async (owner: Combatant) => {
    const character = group.characters.find((entry) => entry.id === owner.character_id);
    const m = companionOf(character, monsters);
    if (!character || !m || owner.pos_x == null || owner.pos_y == null) return;
    // Relê do banco: outro aparelho pode ter chamado agora há pouco.
    const { data: already, error: readError } = await supabase
      .from("combatants")
      .select("id, conditions, controller_id")
      .eq("monster_id", m.id)
      .eq("controller_id", character.id);
    if (readError) {
      toast.error(`Não foi possível chamar ${m.name}. Repetir a ação.`);
      return;
    }
    if (already.some((x) => !isDominated(x))) {
      void qc.invalidateQueries({ queryKey: ["combat"] });
      return;
    }
    const reach = walkReach({ x: owner.pos_x, y: owner.pos_y }, map.cols, map.rows, terrain, 3);
    const taken = occupied();
    for (const mapItem of solidItems) taken.add(cellKey(mapItem.x, mapItem.y));
    const cell = cellBeside({ x: owner.pos_x, y: owner.pos_y }, (x, y) =>
      reach.has(cellKey(x, y)) && !taken.has(cellKey(x, y)),
    );
    if (!cell) {
      toast.error(`Sem espaço livre ao redor para ${m.name}.`);
      return;
    }
    const stats = companionStats(m, companionLevel(character));
    try {
      await c.add.mutateAsync([
        {
          kind: "monster",
          monster_id: m.id,
          controller_id: character.id,
          name: uniqueName(
            m.name,
            combat.combatants.map((x) => x.name),
          ),
          hp_current: stats.hp,
          hp_max: stats.hp,
          defense: stats.defense,
          attack_bonus: stats.attack,
          initiative_bonus: owner.initiative_bonus,
          initiative: state.active ? owner.initiative : null,
          pos_x: cell.x,
          pos_y: cell.y,
        },
      ]);
    } catch {
      return; // useCombat já avisou o erro na tela.
    }
    await logCombatEvent(owner, `${owner.name} chamou ${m.name}.`);
    if (state.active && state.current_combatant_id === owner.id) advanceTurn();
  };

  const rollInitiative = async () => {
    const rolled = combat.combatants.map((x) => ({ x, r: roll2d6(x.initiative_bonus, null) }));
    // Companheiro não rola: usa a iniciativa do dono e age logo depois dele.
    const results = rolled.map((entry) => {
      const owner = companionOwner(entry.x, group.characters);
      const lead = owner && rolled.find(({ x }) => x.character_id === owner.id);
      return lead ? { x: entry.x, r: lead.r, follows: true } : { ...entry, follows: false };
    });
    c.update.mutate(
      results.map(({ x, r }) => {
        const fallen = downedOf(x);
        return {
          id: x.id,
          patch: {
            initiative: r.total,
            moved_round: null,
            // Luta nova: nenhum domínio sobra da anterior.
            ...(isDominated(x)
              ? { controller_id: null, conditions: x.conditions.filter((k) => k !== DOMINATED) }
              : {}),
            // Casca Viva volta inteira a cada combate.
            ...("shell_used" in x ? { shell_used: false } : {}),
            // Já estava no chão quando a luta começou: o prazo conta a partir da rodada 1.
            ...(fallen && !fallen.dead
              ? { downed: { until: 1 + DOWNED_ROUNDS, part: fallen.part, cause: fallen.cause } }
              : {}),
          },
        };
      }),
    );
    await logRolls(
      results.filter(({ x, follows }) => !follows && seenByPlayers(x)).map(({ x, r }) => ({
        characterId: x.character_id,
        characterName: x.name,
        label: "Iniciativa",
        result: r,
      })),
    );
    const sorted = sortByInitiative(
      combat.combatants.map((x) => ({
        ...x,
        initiative: results.find((y) => y.x.id === x.id)!.r.total,
      })),
    );
    const first = sorted.find((x) => !outOfTurn(x)) ?? sorted[0];
    c.setState.mutate({ active: true, round: 1, current_combatant_id: first?.id ?? null });
    if (first) {
      prepareTurnEffect(first.id);
      recoverPassiveEnergy(first.id);
    }
    if (isMaster && sorted.length > 0) {
      void postCombatStartToDiscord(sorted.filter(seenByPlayers)).catch((error: unknown) => {
        console.error("Não foi possível publicar o início do combate no Discord.", error);
        toast.error("Não foi possível avisar o Discord sobre o início do combate.");
      });
    }
  };

  const prepareTurnEffect = (combatantId: string, combatants = combat.combatants) => {
    const combatant = combatants.find((item) => item.id === combatantId);
    if (!combatant) return;
    const activeConditions = combatant.conditions.filter(
      (condition) => condition === "Sangrando" || condition === "Em chamas",
    );
    if (activeConditions.length === 0) {
      setTurnEffect(null);
      return;
    }
    const damageRolls = activeConditions.map(() => rollD6());
    if (!visibleToMe(combatant)) {
      // Quem passou a vez não pode saber quem está na névoa: o dano entra sem abrir a janela.
      setTurnEffect(null);
      const damage = damageRolls.reduce((sum, roll) => sum + roll, 0);
      c.update.mutate([
        {
          id: combatant.id,
          patch: { hp_current: changeHp(combatant.hp_current, -damage, combatant.hp_max) },
        },
      ]);
      return;
    }
    setTurnEffect({
      combatantId,
      name: combatant.name,
      conditions: activeConditions,
      damageRolls,
    });
  };

  const advanceTurn = () => {
    // Lê o estado mais novo: o ataque que acabou de ser salvo ainda não está nesta renderização.
    const latest = qc.getQueryData(combatQuery.queryKey) ?? combat;
    if (latest.state.current_combatant_id !== state.current_combatant_id) return; // já passou
    const combatants = latest.combatants.map(withHp);
    const next = planNextTurn(combatants, latest.state.current_combatant_id, latest.state.round);
    // A morte tem gravação própria, que só vale se ninguém socorreu nesse meio-tempo.
    const patches = next.patches.flatMap(({ id, patch: { downed, ...patch } }) => {
      const x = downed?.dead && combatants.find((entry) => entry.id === id);
      if (x) void settleDeath(x, downed);
      return Object.keys(patch).length > 0 ? [{ id, patch }] : [];
    });
    if (patches.length > 0) c.update.mutate(patches);
    c.setState.mutate({ active: true, current_combatant_id: next.currentId, round: next.round });
    if (next.currentId) {
      const patch = next.patches.find((p) => p.id === next.currentId)?.patch;
      prepareTurnEffect(
        next.currentId,
        combatants.map((x) =>
          x.id === next.currentId ? { ...x, conditions: patch?.conditions ?? x.conditions } : x,
        ),
      );
      recoverPassiveEnergy(next.currentId);
    }
  };

  /** Casas entre dois combatentes no mapa (null se algum deles está fora do mapa). */
  const distanceBetween = (a: Combatant, b: Combatant) =>
    a.pos_x == null || a.pos_y == null || b.pos_x == null || b.pos_y == null
      ? null
      : gridDistance(a.pos_x, a.pos_y, b.pos_x, b.pos_y);

  /** Defesa a mais do alvo contra tiro, pelo que há entre os dois no mapa. */
  const sheetOf = (x: Combatant) =>
    x.character_id ? group.characters.find((ch) => ch.id === x.character_id) : undefined;
  const coverOf = (attacker: Combatant, target: Combatant) =>
    attacker.pos_x == null ||
    attacker.pos_y == null ||
    target.pos_x == null ||
    target.pos_y == null ||
    ignoresCover(sheetOf(attacker))
      ? 0
      : coverBonus(
          terrain,
          { x: attacker.pos_x, y: attacker.pos_y },
          { x: target.pos_x, y: target.pos_y },
        );

  /** Quanto condições e ferimentos tiram deste ataque: a mesma conta na janela e na rolagem. */
  const attackPenaltyOf = (x: Combatant, option: AttackOption, distance: number | null) =>
    option.resistanceType === "Vontade"
      ? conditionPenalty(x.conditions) +
        infectedPenalty(x.conditions) +
        // A perícia do personagem já vem com o −1 da cabeça ferida.
        (x.character_id ? 0 : penaltiesOf(x).mental)
      : attackConditionPenalty(x.conditions, isShot(option, distance)) + penaltiesOf(x).attack;

  const attackOptionsOf = (x: Combatant): AttackOption[] => {
    const owner = companionOwner(x, group.characters);
    const options = fullAttackOptionsOf(x);
    return owner ? options.map((option) => companionAttack(option, companionLevel(owner))) : options;
  };
  const fullAttackOptionsOf = (x: Combatant): AttackOption[] => {
    if (x.kind === "character" && x.character_id)
      return attackOptionsForCharacter(group, x.character_id);
    const armed = monsterWeaponOptions(lootOf(x, monsterOf(x)), catalogItems, x.attack_bonus);
    const natural = attackOptionsForMonster(
      x.monster_id,
      monsterOf(x)?.attacks,
      x.attack_bonus,
      monsterMental(monsterOf(x)),
    );
    // Quem tem arma não precisa do golpe genérico.
    return [...armed, ...natural.filter((o) => armed.length === 0 || o.id !== "ataque")].map(
      (option) => traitAttack(option, monsterOf(x)),
    );
  };

  /** Partes que dá para acertar num monstro; undefined = corpo humano completo. */
  const monsterTargetsOf = (x: Combatant) => {
    if (x.kind !== "monster") return undefined;
    const monster = monsters.find((entry) => entry.id === x.monster_id);
    const type = monsterBodyType(monster?.body_type ?? "human");
    return monsterBodyTargetOptions(monster?.body_parts ?? defaultMonsterBodyParts(type), type);
  };

  /** Alvos possíveis: quem está do outro lado e ainda de pé, com a distância no mapa. */
  const attackTargetsOf = (x: Combatant): AttackTarget[] =>
    order
      .filter((t) => t.id !== x.id && !sameSide(t, x) && t.hp_current > 0 && visibleToMe(t))
      .map((t) => {
        const monster = monsters.find((entry) => entry.id === t.monster_id);
        const bodyType = monsterBodyType(monster?.body_type ?? "human");
        const bodyTargets = monsterTargetsOf(t);
        return {
          id: t.id,
          name: t.name,
          avatar: avatarOf(t),
          tone: t.kind === "monster" ? "monster" : "player",
          distance: distanceBetween(x, t),
          cover: coverOf(x, t),
          noDominate: dominateBlock(x, t, combat.combatants, state.active),
          wounds: woundsOf(t),
          shape: t.kind !== "monster" ? "human" : bodyType === "custom" ? null : bodyType,
          ...(bodyTargets ? { bodyTargets } : {}),
        };
      });

  const intimidationTargetsOf = (x: Combatant): AttackTarget[] =>
    order
      .filter((target) => {
        if (target.id === x.id || sameSide(target, x) || target.hp_current <= 0) {
          return false;
        }
        if (!visibleToMe(target)) return false;
        const distance = distanceBetween(x, target);
        return distance === null || distance <= MOVEMENT_RANGE;
      })
      .map((target) => ({
        id: target.id,
        name: target.name,
        avatar: avatarOf(target),
        tone: target.kind === "monster" ? "monster" : "player",
        distance: distanceBetween(x, target),
        side: openSide(monsterOf(target)),
      }));

  // Condições em post-it
  const addCustomCondition = async (combatantId: string, text: string) => {
    if (!text.trim()) return;
    const target = combat.combatants.find((item) => item.id === combatantId);
    if (!target) return;
    const current = Array.isArray(target.custom_conditions)
      ? target.custom_conditions.filter((condition): condition is string => typeof condition === "string")
      : [];
    const next = [...current, text.trim()];
    try {
      const { error } = await supabase
        .from("combatants")
        .update({ custom_conditions: next })
        .eq("id", combatantId);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["combat"] });
      toast.success(`Condição "${text.trim()}" adicionada a ${target.name}!`);
      setCustomConditionModal(null);
      setNewConditionText("");
    } catch (error) {
      toast.error(
        `Não foi possível adicionar a condição: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    }
  };

  const removeCustomCondition = async (combatantId: string, index: number) => {
    const target = combat.combatants.find((item) => item.id === combatantId);
    if (!target) return;
    const current = Array.isArray(target.custom_conditions)
      ? target.custom_conditions.filter((condition): condition is string => typeof condition === "string")
      : [];
    const next = current.filter((_, i) => i !== index);
    try {
      const { error } = await supabase
        .from("combatants")
        .update({ custom_conditions: next })
        .eq("id", combatantId);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["combat"] });
      toast.success(`Condição removida de ${target.name}.`);
    } catch (error) {
      toast.error(
        `Não foi possível remover a condição: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    }
  };

  // Presença Perturbadora (Opcional do Mestre)
  const fireDisturbingPresence = async (dc: number) => {
    try {
      const channel = presenceChannelRef.current;
      if (!channel) throw new Error("Canal de Presença Perturbadora indisponível.");
      const promptId = crypto.randomUUID();
      activePresencePromptId.current = promptId;
      processedPresenceResults.current.clear();
      const response = await channel.send({
        type: "broadcast",
        event: "PRESENCE_PROMPT",
        payload: { promptId, dc },
      });
      if (response !== "ok") {
        activePresencePromptId.current = null;
        throw new Error(`O canal realtime respondeu: ${response}.`);
      }
      toast.success(`Teste de Presença Perturbadora enviado aos jogadores (CD ${dc}).`);
      setDisturbingPresenceOpen(false);
    } catch (error) {
      toast.error(
        `Não foi possível enviar Presença Perturbadora: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    }
  };

  const respondToPresencePrompt = async () => {
    if (!presencePrompt || !myId) return;
    const character = group.characters.find((item) => item.id === myId);
    const channel = presenceChannelRef.current;
    if (!character || !channel) {
      toast.error("Não foi possível iniciar o teste de Presença Perturbadora.");
      return;
    }

    const test = applyMasterDifficulty(
      presencePrompt.dc,
      appSettings?.difficulty_modifiers,
      character.id,
      presenceSkill,
    );
    const dc = presencePrompt.dc + test.masterBonus;
    const roll = roll2d6(skillValueFor(group, character.id, presenceSkill), dc);
    const success = roll.outcome === "success" || roll.outcome === "critical-success";
    try {
      const response = await channel.send({
        type: "broadcast",
        event: "PRESENCE_RESULT",
        payload: {
          promptId: presencePrompt.promptId,
          characterId: character.id,
          skill: presenceSkill,
          total: roll.total,
          dc,
          success,
        },
      });
      if (response !== "ok") throw new Error(`O canal realtime respondeu: ${response}.`);
      void logRolls([
        {
          characterId: character.id,
          characterName: character.name,
          label: `Presença Perturbadora: ${presenceSkill === "vigor" ? "Vigor" : "Compostura"} (CD ${dc})`,
          usedSkill: presenceSkill,
          result: roll,
        },
      ]);
      toast[success ? "success" : "warning"](
        `Presença Perturbadora: ${roll.total} vs CD ${dc}.`,
      );
      setPresencePrompt(null);
    } catch (error) {
      toast.error(
        `Não foi possível enviar o resultado: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    }
  };

  /** Por que o ⚔️ está bloqueado agora (null = liberado). O mestre age a qualquer hora. */
  const attackBlockedReason = (x: Combatant) => {
    if (x.kind === "monster" && (x.hp_current ?? 0) <= 0) return `${x.name} está fora de combate.`;
    const fallen = downedOf(x);
    if (fallen) return `${x.name}: ${downedText(fallen, clock).toLowerCase()}.`;
    if (x.conditions.includes("Hostilidade Quebrada"))
      return isMaster
        ? "O alvo perdeu a intenção hostil até ser atingido por um ataque."
        : `${x.name} perdeu a vontade de lutar até ser atingido por um ataque.`;
    if (state.active && !isMaster && state.current_combatant_id !== x.id) {
      return "Fora do turno.";
    }
    return null;
  };

  /** Atacar entrega a posição: quem estava Invisível deixa de estar. */
  const revealAttacker = async (attacker: Combatant, sameAttack = false) => {
    if (sameAttack || !attacker.conditions.includes("Invisível")) return;
    await saveCombatants([
      {
        id: attacker.id,
        patch: { conditions: attacker.conditions.filter((name) => name !== "Invisível") },
      },
    ]);
  };

  /**
   * Resolve um ataque: gasta o uso da arma, rola para acertar e, se acertou sem crítico, o alvo
   * (com Velocidade de Reação) rola a esquiva: passar do ataque corta o dano pela metade.
   */
  const resolveAttack = async (
    attacker: Combatant,
    option: AttackOption,
    targetId: string,
    aimedAt: BodyTarget = "general",
    areaSubattack = false,
    skipRange = false,
    consumeAction = true,
    /** Em área há uma rolagem por alvo; só a do alvo escolhido pode custar sanidade a quem ataca. */
    risksSanity = true,
  ) => {
    const target = combat.combatants.find((t) => t.id === targetId);
    if (!target || target.hp_current <= 0) return;
    const mindBlock =
      option.dominates && dominateBlock(attacker, target, combat.combatants, state.active);
    if (mindBlock) {
      toast.error(`${target.name}: ${mindBlock}.`);
      return;
    }

    // Explosão mirada num braço também pega quem não tem braço: aí conta como tronco.
    const monsterTargets = monsterTargetsOf(target);
    const hasPart = (part: BodyTarget) =>
      !monsterTargets || monsterTargets.some(({ target: key }) => key === part);
    // Contra Vontade é mental contra mental: mirar, braço ferido, escudo e guarda não contam.
    const versusWill = option.resistanceType === "Vontade";
    const versusDodge = option.kind === "custom" && option.resistanceType === "Esquiva";
    const bodyTarget: BodyTarget =
      !versusWill && aimedAt !== "general" && hasPart(aimedAt) ? aimedAt : hasPart("torso") ? "torso" : "general";
    const partLabel =
      monsterTargets?.find((part) => part.target === bodyTarget)?.label ??
      (monsterTargets ? "Corpo" : BODY_TARGETS.find((part) => part.key === bodyTarget)!.label);

    const dist = distanceBetween(attacker, target);
    if (!skipRange && !isMaster && dist !== null && dist > option.range) {
      toast.error(
        `Alvo fora de alcance! Alcance máximo: ${option.range} casa(s), distância atual: ${dist}.`,
      );
      return;
    }

    // Confere a munição antes de cobrar a energia.
    const usesCost = option.usesCost ?? 1;
    const weaponUse =
      option.weaponId && (option.usesMax ?? 0) > 0
        ? consumeUse(option.usesCurrent ?? 0, option.usesMax ?? 0, usesCost)
        : null;
    if (weaponUse && !weaponUse.ok) {
      toast.error(
        usesCost > 1 && (option.usesCurrent ?? 0) > 0
          ? `${option.name} precisa de ${usesCost} munições; restam ${option.usesCurrent}.`
          : `${option.name} está sem munição/durabilidade.`,
      );
      return;
    }

    if (option.reach === "area" && !areaSubattack) {
      const payment = await spendEnergy(attacker, option.energyCost ?? 0);
      if (!payment.accepted) return;
      await revealAttacker(attacker);
      if (payment.hpCost > 0) {
        c.update.mutate([
          {
            id: attacker.id,
            patch: {
              hp_current: changeHp(attacker.hp_current ?? 0, -payment.hpCost, attacker.hp_max ?? 0),
            },
          },
        ]);
      }
      if (option.weaponId && weaponUse)
        c.spendWeaponUse.mutate({ id: option.weaponId, usesCurrent: weaponUse.next });
      const affected = combat.combatants.filter((candidate) => {
        if (candidate.hp_current <= 0 || candidate.id === attacker.id) return false;
        if (sameSide(candidate, attacker)) return false;
        if (candidate.id === target.id) return true;
        const areaDistance = distanceBetween(target, candidate);
        return areaDistance !== null && areaDistance <= 1;
      });
      showAttackFx(attacker, target, { kind: fxKindFor(option), outcome: "area", damage: 0 });
      for (const candidate of affected) {
        await resolveAttack(
          attacker,
          // Energia e munição já foram pagas uma vez, acima.
          { ...option, energyCost: 0, usesMax: 0 },
          candidate.id,
          aimedAt,
          true,
          true,
          false,
          candidate.id === target.id,
        );
      }
      if (consumeAction && state.active && state.current_combatant_id === attacker.id)
        advanceTurn();
      return;
    }

    const energyPayment = await spendEnergy(attacker, option.energyCost ?? 0);
    if (!energyPayment.accepted) return;
    await revealAttacker(attacker, areaSubattack);
    if (energyPayment.hpCost > 0) {
      c.update.mutate([
        {
          id: attacker.id,
          patch: {
            hp_current: changeHp(
              attacker.hp_current ?? 0,
              -energyPayment.hpCost,
              attacker.hp_max ?? 0,
            ),
          },
        },
      ]);
    }

    if (option.weaponId && weaponUse)
      c.spendWeaponUse.mutate({ id: option.weaponId, usesCurrent: weaponUse.next });

    const mods = appSettings?.difficulty_modifiers
      ? parseDifficultyModifiers(appSettings.difficulty_modifiers)
      : null;
    // O ajuste do mestre endurece testes dos jogadores; ataques de monstro não são afetados.
    const masterBonus =
      attacker.kind === "character"
        ? calculateDifficultyBonus(mods, attacker.character_id, option.skillKey)
        : 0;

    const attackerPenalty = attackPenaltyOf(attacker, option, dist);
    const targetPenalty = versusWill
      ? conditionPenalty(target.conditions)
      : defenseConditionPenalty(target.conditions);
    const cover = coverCounts(option, dist) ? coverOf(attacker, target) : 0;
    const defendBonus = target.defending ? DEFEND_BONUS : 0;
    const resistanceValue = versusWill
      ? RESIST_BASE +
        (target.character_id
          ? skillValueFor(group, target.character_id, "vontade") - infectedPenalty(target.conditions)
          : mentalOf(target))
      : versusDodge && target.character_id
        ? RESIST_BASE + skillValueFor(group, target.character_id, DODGE_SKILL)
        : target.defense;
    const seesHead =
      !!option.findsInfected &&
      bodyTarget === "head" &&
      (target.conditions.includes("Infectado") ||
        isFungal(monsterOf(target)) ||
        infectionOf(sheetOf(target) ?? {}) > 0);
    // Tronco ferido baixa a defesa do corpo, não a resistência por perícia.
    const woundDefense =
      versusWill || (versusDodge && target.character_id) ? 0 : penaltiesOf(target).defense;
    const defense =
      resistanceValue == null
        ? null
        : Math.max(
          2,
          resistanceValue +
          (versusWill ? 0 : target.temporary_shield + defendBonus + cover) -
          targetPenalty -
          woundDefense +
          masterBonus +
          (versusWill || seesHead ? 0 : bodyTargetDefenseModifier(bodyTarget)),
        );
    // Explosão que pega alguém escondido na névoa não avisa nem registra nada para os jogadores.
    const tell = visibleToMe(target);
    if (tell && (attackerPenalty || targetPenalty || woundDefense || cover)) {
      toast(
        `Ajustes: ${[
          attackerPenalty ? `ataque ${signedLoss(attackerPenalty)}` : "",
          targetPenalty + woundDefense
            ? `defesa do alvo ${signedLoss(targetPenalty + woundDefense)}`
            : "",
          cover ? `cobertura +${COVER_BONUS}` : "",
        ]
          .filter(Boolean)
          .join(", ")}.`,
      );
    }

    const r = rollHit(
      option.hitDice,
      option.hitBonus - attackerPenalty,
      defense,
      option.critFrom,
    );
    if (option.living && risksSanity && attacker.character_id && r.dice.every((d) => d === 1))
      void changeSanity(attacker.character_id, -FUNGAL_SANITY, "a arma viva cobrou o erro");
    const crit = r.outcome === "critical-success";
    const hit = r.outcome === "success" || crit;
    const armorPart = armorPartForTarget(bodyTarget);
    const monsterArmor = target.monster_id
      ? monsters.find((monster) => monster.id === target.monster_id)
      : undefined;
    const armorReduction =
      option.damageType === "Mental" || option.damageType === "Social/Moral"
        ? 0
        : target.character_id
          ? armorReductionForTarget(
            group.backpack.filter(
              (item) =>
                item.character_id === target.character_id &&
                itemReacts(item, group.characters.find((ch) => ch.id === target.character_id) ?? {}),
            ),
            bodyTarget,
          )
          : monsterArmor
            ? Math.min(
              companionOwner(target, group.characters) ? COMPANION_ARMOR_MAX : Infinity,
              Math.max(
                0,
                monsterArmor[
                `armor_${armorPart}` as "armor_head" | "armor_torso" | "armor_arms" | "armor_legs"
                ],
              ),
            )
            : 0;
    const rolledDamage = hit && !option.noDamage
      ? rollDamage(option.damage) + (crit ? 3 + (option.critBonus ?? 0) + (bodyTarget === "head" ? 3 : 0) : 0)
      : 0;
    const mentalHit = option.damageType === "Mental" || option.damageType === "Social/Moral";
    const passiveReduction =
      hit && !option.noDamage && target.character_id
        ? mentalHit
          ? mentalReduction(
            skillValueFor(group, target.character_id, "vontade"),
            skillValueFor(group, target.character_id, "compostura"),
          )
          : option.damageType === "Mágico"
            ? 0
            : painReduction(skillValueFor(group, target.character_id, "limiar_dor"))
        : 0;
    const passiveText =
      passiveReduction > 0
        ? ` (−${passiveReduction} absorvido por ${mentalHit ? "defesa mental" : "Limiar da Dor"})`
        : "";
    const fullDamage = hit
      ? Math.max(0, rolledDamage - armorReduction - passiveReduction)
      : 0;

    // Esquiva: só em acerto comum (crítico nunca é esquivado) e só quem tem a skill (personagens).
    // Ataque contra Vontade ou Esquiva já foi resistido pela perícia.
    let dodgeRoll: ReturnType<typeof roll2d6> | null = null;
    if (
      hit &&
      !crit &&
      !versusWill &&
      !versusDodge &&
      target.kind === "character" &&
      target.character_id
    ) {
      dodgeRoll = roll2d6(
        skillValueFor(group, target.character_id, DODGE_SKILL) + defendBonus - targetPenalty,
        null,
      );
    }
    const dodge = dodgeRoll ? dodgeOutcome(r.total, dodgeRoll) : "none";
    const dodged = dodge !== "none";
    const dealt =
      dodge === "full" ? 0 : dodge === "half" ? Math.floor(fullDamage / 2) : fullDamage;
    const hasEffect =
      (!!option.effectCondition && option.effectCondition !== "none") ||
      !!option.infects ||
      !!option.push ||
      !!option.defenseDebuff;
    /** A casca recebeu o golpe: nem dano, nem efeito. */
    const shelled =
      hit &&
      (dealt > 0 || (!dodged && hasEffect && !option.noDamage)) &&
      !mentalHit &&
      option.damageType !== "Mágico" &&
      shellReady(
        target,
        group.characters.find((ch) => ch.id === target.character_id),
        companionOwner(target, group.characters),
      );
    const damage = shelled ? 0 : dealt;
    /** O golpe pegou de verdade: só assim os efeitos dele valem. */
    const lands = hit && !dodged && !shelled;
    /** Desviou, mas o golpe ainda pegou de raspão: metade do dano e nenhum efeito. */
    const grazed = dodged && damage > 0;

    let conditionAdded: string | null = null;
    const durationMap = conditionDurationsOf(target);
    let conditionRenewed: string | null = null;
    const nextConditions = [...target.conditions];
    if (lands && option.effectCondition && option.effectCondition !== "none") {
      const mapped = EFFECT_TO_CONDITION_NAME[option.effectCondition];
      if (mapped && !nextConditions.includes(mapped)) {
        nextConditions.push(mapped);
        conditionAdded = mapped;
        if (option.durationRounds) durationMap[mapped] = option.durationRounds;
      } else if (mapped && (durationMap[mapped] ?? Infinity) < (option.durationRounds ?? 0)) {
        // Já tinha a condição, perto de acabar: o golpe renova o prazo.
        conditionRenewed = mapped;
        durationMap[mapped] = option.durationRounds!;
      }
    }

    let infected = false;
    if (lands && option.infects && !option.noDamage) {
      const had = nextConditions.includes("Infectado");
      infected = !had;
      if (!had) nextConditions.push("Infectado");
      // Sem prazo guardado, a condição dura até o mestre tirar: não encurta.
      if (!had || durationMap["Infectado"] !== undefined)
        durationMap["Infectado"] = Math.max(durationMap["Infectado"] ?? 0, INFECTED_ROUNDS);
    }

    // Ferimento: conta só o que passou da armadura e do escudo; dano mental não fere o corpo.
    const shieldAbsorbed = Math.min(target.temporary_shield, damage);
    const struckPart = partOfTarget(bodyTarget);
    const oldLevel = woundsOf(target)[struckPart] ?? 0;
    // Sem a migração 0030 o inimigo não tem onde guardar o ferimento: não anuncia o que não grava.
    const woundLevel =
      (target.character_id || "wounds" in target) && lands && !option.noDamage && !mentalHit
        ? woundAfterHit(oldLevel, damage - shieldAbsorbed, target.hp_max ?? 0)
        : null;
    let woundCondition: string | null = null;
    if (woundLevel === 2) {
      const severe = severeCondition(struckPart);
      if (severe) {
        const had = nextConditions.includes(severe);
        // Sem prazo guardado, a condição dura até o mestre tirar: não encurta.
        if (!had || durationMap[severe] !== undefined)
          durationMap[severe] = Math.max(durationMap[severe] ?? 0, WOUND_ROUNDS);
        if (!had) {
          nextConditions.push(severe);
          woundCondition = severe;
        }
      }
    }

    let defenseDebuffed = 0;
    let nextDefense = target.defense;
    if (
      lands &&
      option.defenseDebuff &&
      option.defenseDebuff > 0 &&
      target.defense != null
    ) {
      defenseDebuffed = option.defenseDebuff;
      nextDefense = Math.max(0, target.defense - defenseDebuffed);
    }

    let pushed: ReturnType<typeof pushedCell> = null;
    if (
      lands &&
      option.push &&
      attacker.pos_x != null &&
      attacker.pos_y != null &&
      target.pos_x != null &&
      target.pos_y != null
    ) {
      const blocked = occupied();
      for (const mapItem of solidItems) blocked.add(cellKey(mapItem.x, mapItem.y));
      pushed = pushedCell(
        { x: attacker.pos_x, y: attacker.pos_y },
        { x: target.pos_x, y: target.pos_y },
        option.push,
        map.cols,
        map.rows,
        terrain,
        blocked,
      );
    }

    const dominated = lands && !!option.dominates && !!attacker.character_id;
    const effectsSummary: string[] = [];
    if (dominated) effectsSummary.push("dominou a mente por um turno");
    if (pushed)
      effectsSummary.push(`empurrou ${pushed.moved} casa${pushed.moved > 1 ? "s" : ""}`);
    else if (option.push && lands) effectsSummary.push("não havia espaço para empurrar");
    if (woundLevel !== null && woundLevel > oldLevel)
      effectsSummary.push(`${woundName(woundLevel)}: ${partLabel}`);
    if (woundCondition) effectsSummary.push(`deixou o alvo ${woundCondition}`);
    if (conditionAdded) effectsSummary.push(`causou ${conditionAdded}`);
    if (infected) effectsSummary.push("causou Infectado");
    if (conditionRenewed) effectsSummary.push(`prolongou ${conditionRenewed}`);
    if (defenseDebuffed > 0) effectsSummary.push(`reduziu a defesa do alvo em ${defenseDebuffed}`);
    const effectsText = effectsSummary.length > 0 ? ` (${effectsSummary.join(" e ")}!)` : "";

    if (!areaSubattack || seenByPlayers(target)) void logRolls([
      {
        characterId: attacker.character_id,
        characterName: publicName(attacker),
        label: `${option.name} em ${publicName(target)}${!hit
          ? " — errou"
          : shelled
            ? " — a casca aguentou o golpe"
          : grazed
            ? ` — de raspão, ${damage} de dano${passiveText}`
          : dodged
            ? " — esquivado"
            : ` — ${option.noDamage ? "sem dano" : `${damage} de dano`}${passiveText}${effectsText}`
          }`,
        result: tableRoll(r, target),
        ...(risksSanity && option.skillKey ? { skillKey: option.skillKey } : {}),
        ...(masterBonus !== 0 ? { masterBonus } : {}),
      },
      ...(dodgeRoll
        ? [
          {
            characterId: target.character_id,
            characterName: publicName(target),
            label: grazed
              ? `${publicName(target)} esquivou em parte: metade do dano`
              : dodged
              ? `${publicName(target)} esquivou do ataque!`
              : `Esquiva de ${publicName(target)} — não conseguiu desviar`,
            result: dodgeRoll,
          },
        ]
        : []),
    ]);

    showAttackFx(attacker, target, {
      kind: areaSubattack ? "numero" : fxKindFor(option),
      outcome: !hit ? "miss" : dodged && !grazed ? "dodge" : crit ? "crit" : "hit",
      damage: damage - shieldAbsorbed,
    });

    if (!hit) {
      if (consumeAction && state.active && state.current_combatant_id === attacker.id)
        advanceTurn();
      if (tell) toast(`${attacker.name} errou; a ação foi consumida.`);
      return;
    }
    const react = () => {
      if (dodged && target.kind === "character" && consumeAction && !areaSubattack)
        setReaction({ defenderId: target.id, attackerId: attacker.id });
    };
    if (dodged && !grazed && !shelled) {
      if (tell) toast(`${target.name} esquivou do ataque!`);
      react();
      if (consumeAction && state.active && state.current_combatant_id === attacker.id)
        advanceTurn();
      return;
    }

    const hpAfter = changeHp(target.hp_current, -(damage - shieldAbsorbed), target.hp_max);
    // Sem a migração 0037 a coluna não existe: nada de prazo, como antes.
    const falls = target.kind === "character" && "downed" in target && hpAfter <= 0;
    const saved = await saveCombatants([
      {
        id: target.id,
        patch: {
          hp_current: hpAfter,
          ...(falls
            ? {
                downed: {
                  until: state.active
                    ? state.round + (crit ? DOWNED_ROUNDS_CRIT : DOWNED_ROUNDS)
                    : null,
                  part: struckPart,
                  cause: causeOf(
                    fxKindFor(option),
                    mentalHit,
                    // O golpe veio do fungo e encontrou o fungo já dentro do corpo.
                    (isFungal(monsterOf(attacker)) ||
                      !!option.infects ||
                      option.effectCondition === "infected") &&
                      (nextConditions.includes("Infectado") ||
                        group.characters.some(
                          (ch) => ch.id === target.character_id && infectionOf(ch) > 0,
                        )),
                  ),
                },
              }
            : {}),
          temporary_shield: Math.max(0, target.temporary_shield - shieldAbsorbed),
          ...(shelled ? { shell_used: true } : {}),
          conditions: nextConditions.filter((condition) => condition !== "Hostilidade Quebrada"),
          // Vai junto com as condições: uma tela atrasada desfaz o domínio inteiro, nunca metade.
          controller_id: target.controller_id ?? null,
          ...(dominated
            ? dominatePatch(
                attacker.character_id!,
                nextConditions.filter((condition) => condition !== "Hostilidade Quebrada"),
              )
            : {}),
          condition_durations: durationMap,
          ...(defenseDebuffed > 0 ? { defense: nextDefense } : {}),
          ...(pushed ? { pos_x: pushed.x, pos_y: pushed.y } : {}),
          ...(woundLevel !== null && !target.character_id
            ? { wounds: { ...woundsOf(target), [struckPart]: woundLevel } }
            : {}),
        },
      },
    ]);
    if (!saved) return;
    if (woundLevel !== null && woundLevel !== oldLevel && target.character_id)
      bodyPart.mutate([
        { characterId: target.character_id, partKey: struckPart, state: woundLevel },
      ]);
    if (target.character_id) {
      // O primeiro ferimento grave abala; os outros, enquanto ele durar, não. Golpe mental forte abala.
      const alreadySevere = Object.values(woundsOf(target)).includes(2);
      if (woundLevel === 2 && !alreadySevere)
        void changeSanity(target.character_id, -1, "ferimento grave");
      else if (mentalHit && !dodged && damage - shieldAbsorbed >= woundThreshold(target.hp_max ?? 0))
        void changeSanity(target.character_id, -1, "golpe mental forte");
    }

    const struckHand =
      bodyTarget === "right_arm" ? "right" : bodyTarget === "left_arm" ? "left" : null;
    const disarmedWeapon =
      lands &&
        (woundLevel === 2 ||
          conditionAdded === "Atordoado" ||
          conditionAdded === "Caído") &&
        struckHand &&
        target.character_id &&
        target.pos_x != null &&
        target.pos_y != null
        ? group.weapons.find(
          (weapon) =>
            weapon.character_id === target.character_id &&
            !isCustomAttack(weapon) &&
            // Raiz Viva não segura a mão de quem não tem fungo.
            (!keepsGrip(weapon) ||
              group.characters.some((ch) => ch.id === target.character_id && isFungusFree(ch))) &&
            (weapon.hand_slot === struckHand || weapon.hand_slot === "two_hands"),
        )
        : undefined;
    if (disarmedWeapon) {
      const { data: droppedItem, error: dropError } = await supabase
        .from("battle_map_items")
        .insert({
          weapon_id: disarmedWeapon.id,
          name: disarmedWeapon.name,
          icon: "⚔️",
          image_url: disarmedWeapon.image_url,
          hand_slot: disarmedWeapon.hand_slot,
          x: target.pos_x!,
          y: target.pos_y!,
          movable: false,
          collectible: true,
        })
        .select("id")
        .single();
      if (dropError) {
        toast.error(`Não foi possível derrubar ${disarmedWeapon.name}: ${dropError.message}`);
      } else {
        const { data: heldWeapon, error: handError } = await supabase
          .from("weapons")
          .update({ hand_slot: "ground" })
          .eq("id", disarmedWeapon.id)
          .neq("hand_slot", "ground")
          .select("id")
          .maybeSingle();
        if (handError || !heldWeapon) {
          const { error: rollbackError } = await supabase
            .from("battle_map_items")
            .delete()
            .eq("id", droppedItem.id);
          if (rollbackError) {
            console.error(
              "Não foi possível remover arma do mapa após falha ao desarmar.",
              rollbackError,
            );
            toast.error(`Arma duplicada no mapa: ${rollbackError.message}`);
          }
          toast.error(
            handError
              ? `Não foi possível desarmar ${target.name}: ${handError.message}`
              : `${disarmedWeapon.name} já não estava na mão do alvo.`,
          );
        } else {
          void qc.invalidateQueries({ queryKey: ["group"] });
          void qc.invalidateQueries({ queryKey: ["sheet", disarmedWeapon.character_id] });
          void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
          toast(`${target.name} derrubou ${disarmedWeapon.name} no próprio quadrado.`);
        }
      }
    }

    // Quem caiu com o golpe de raspão não reage.
    if (target.hp_current - (damage - shieldAbsorbed) > 0) react();
    if (tell) toast.success(
      shelled ? `${target.name}: a casca aguentou o golpe de ${attacker.name}.` : grazed ? `${target.name} desviou em parte do golpe de ${attacker.name}: −${damage - shieldAbsorbed} PV${shieldAbsorbed ? ` (${shieldAbsorbed} absorvido pelo escudo)` : ""}.` : dominated ? `${attacker.name} dominou ${target.name}: o próximo turno do monstro obedece.` : option.noDamage && option.effectCondition !== "fear" ? `${attacker.name} acertou ${target.name}, sem dano${effectsText}.` : option.noDamage ? `${attacker.name} assustou ${target.name}, sem dano${effectsText}.` : `${attacker.name} acertou ${target.name}${versusWill ? "" : ` (${partLabel})`}: −${damage - shieldAbsorbed} PV${armorReduction && (isMaster || openNumbers(target)) ? ` (${armorReduction} RD)` : ""}${shieldAbsorbed ? ` (${shieldAbsorbed} absorvido pelo escudo)` : ""}${effectsText}.`,
    );
    if (consumeAction && state.active && state.current_combatant_id === attacker.id) advanceTurn();
  };

  const resolveIntimidation = async (attacker: Combatant, targetId: string) => {
    const target = combat.combatants.find((item) => item.id === targetId);
    if (
      !target ||
      attacker.kind !== "character" ||
      !attacker.character_id ||
      sameSide(target, attacker)
    ) {
      return;
    }
    const payment = await spendEnergy(attacker, 1);
    if (!payment.accepted) return;
    if (payment.hpCost > 0) {
      c.update.mutate([
        {
          id: attacker.id,
          patch: {
            hp_current: changeHp(attacker.hp_current ?? 0, -payment.hpCost, attacker.hp_max ?? 0),
          },
        },
      ]);
    }

    const { success, log } = mentalTest(attacker, attacker.character_id, target, "autoridade");
    const targetName = publicName(target);

    if (!success) {
      void logCombatEvent(attacker, `${attacker.name} tentou intimidar ${targetName}; falhou.`);
      void logRolls([
        {
          characterId: attacker.character_id,
          characterName: attacker.name,
          label: `${attacker.name} tentou intimidar ${targetName}, mas o alvo resistiu.`,
          ...log,
        },
      ]);
      if (state.active && state.current_combatant_id === attacker.id) advanceTurn();
      toast(`${targetName} resistiu à intimidação. A ação foi consumida.`);
      return;
    }

    const durations = conditionDurationsOf(target);
    // Medo sem prazo foi posto pelo mestre e dura até ele tirar.
    if (!target.conditions.includes("Amedrontado") || durations["Amedrontado"] !== undefined)
      durations["Amedrontado"] = Math.max(durations["Amedrontado"] ?? 0, MANEUVER_ROUNDS);
    const nextConditions = target.conditions.includes("Amedrontado")
      ? target.conditions
      : [...target.conditions, "Amedrontado"];
    let retreat: { x: number; y: number } | null = null;
    if (
      attacker.pos_x != null &&
      attacker.pos_y != null &&
      target.pos_x != null &&
      target.pos_y != null
    ) {
      const occupiedWithoutTarget = occupied();
      occupiedWithoutTarget.delete(cellKey(target.pos_x, target.pos_y));
      retreat = intimidationRetreatCell(
        { x: attacker.pos_x, y: attacker.pos_y },
        { x: target.pos_x, y: target.pos_y },
        map.cols,
        map.rows,
        terrain,
        occupiedWithoutTarget,
      );
    }
    const message = retreat
      ? `${attacker.name} intimidou ${targetName}, aplicando Amedrontado e forçando recuo!`
      : `${attacker.name} intimidou ${targetName}, aplicando Amedrontado; recuo bloqueado.`;
    void logCombatEvent(attacker, message);
    void logRolls([
      {
        characterId: attacker.character_id,
        characterName: attacker.name,
        label: message,
        ...log,
      },
    ]);
    const saved = await saveCombatants([
      {
        id: target.id,
        patch: {
          conditions: nextConditions,
          controller_id: target.controller_id ?? null,
          condition_durations: durations,
          ...(retreat ? { pos_x: retreat.x, pos_y: retreat.y } : {}),
        },
      },
    ]);
    if (!saved) return;
    if (state.active && state.current_combatant_id === attacker.id) advanceTurn();
    toast.success(message);
  };

  const resolveConvince = async (attacker: Combatant, targetId: string) => {
    const target = combat.combatants.find((item) => item.id === targetId);
    if (
      !target ||
      attacker.kind !== "character" ||
      !attacker.character_id ||
      sameSide(target, attacker) ||
      target.hp_current <= 0
    )
      return;
    const payment = await spendEnergy(attacker, 2);
    if (!payment.accepted) return;
    if (payment.hpCost > 0) {
      c.update.mutate([
        {
          id: attacker.id,
          patch: {
            hp_current: changeHp(attacker.hp_current ?? 0, -payment.hpCost, attacker.hp_max ?? 0),
          },
        },
      ]);
    }
    // O lado de quem fala pesa: o jogador só descobre a simpatia do alvo ao tentar.
    const { feels, whose } = regardFor(
      monsterOf(target)?.side,
      group.characters.find((item) => item.id === attacker.character_id),
      group.characters,
    );
    const { roll, success, log } = mentalTest(
      attacker,
      attacker.character_id,
      target,
      bestSkill(attacker.character_id, "empatia", "sugestao"),
      feels * REGARD_BONUS,
    );
    const critical = roll.outcome === "critical-success";
    const targetName = publicName(target);
    const feeling =
      feels > 0
        ? ` ${targetName} simpatiza com o lado ${whose} (+${REGARD_BONUS}).`
        : feels < 0
          ? ` ${targetName} despreza o lado ${whose} (−${REGARD_BONUS}).`
          : "";
    const resultText = success
      ? critical
        ? `${attacker.name} convenceu ${targetName}; o alvo perdeu a intenção hostil até ser atingido por um ataque.`
        : `${attacker.name} deixou ${targetName} Hesitante por uma rodada.`
      : `${targetName} resistiu à tentativa de convencimento.`;
    const resultLabel = resultText + feeling;
    void logRolls([
      {
        characterId: attacker.character_id,
        characterName: attacker.name,
        label: resultLabel,
        ...log,
      },
    ]);
    if (success) {
      const appliedCondition = critical ? "Hostilidade Quebrada" : "Hesitante";
      if (!target.conditions.includes(appliedCondition)) {
        const saved = await saveCombatants([
          {
            id: target.id,
            patch: {
              conditions: [...target.conditions, appliedCondition],
              controller_id: target.controller_id ?? null,
            },
          },
        ]);
        if (!saved) return;
      }
      toast.success(resultLabel);
      noteSceneAction(attacker.character_id, `convencer:${target.id}`, `Convencer ${targetName}`);
    } else {
      toast(`${resultLabel} Ação e energia consumidas.`);
    }
    void logCombatEvent(attacker, resultLabel);
    if (state.active && state.current_combatant_id === attacker.id) advanceTurn();
  };

  /** Prazo esgotado. Só a primeira tela que gravar a morte conta a história e levanta o infectado. */
  const settleDeath = async (x: Combatant, downed: Downed) => {
    if (!x.character_id || downed.until === null) return;
    const { data: killed, error: killError } = await supabase
      .from("combatants")
      .update({ downed })
      .eq("id", x.id)
      .eq("hp_current", 0)
      .eq("downed->>until", String(downed.until))
      .is("downed->>dead", null)
      .select("id");
    void qc.invalidateQueries({ queryKey: ["combat"] });
    if (killError) {
      console.error("A morte não foi gravada.", killError);
      toast.error(`Não foi possível gravar a morte de ${x.name}: ${killError.message}`);
      return;
    }
    if (killed.length === 0) return;
    const { data, error } = await supabase
      .from("characters")
      .update({ died_at: new Date().toISOString() })
      .eq("id", x.character_id)
      .is("died_at", null)
      .select("id");
    if (error) {
      console.error("A morte não foi registrada na ficha.", error);
      toast.error(`A morte de ${x.name} não foi registrada na ficha: ${error.message}`);
      return;
    }
    if (data.length === 0) return;
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: ["characters"] });
    void qc.invalidateQueries({ queryKey: ["sheet", x.character_id] });
    toast.error(`${x.name} morreu.`);
    void logCombatEvent(x, `${x.name} morreu.`);
    // Só levanta quem morreu infectado nas mãos de um inimigo também infectado.
    if (downed.cause !== "fungo") return;
    await raiseInfected({ characterId: x.character_id, name: x.name, avatarUrl: avatarOf(x) });
    void qc.invalidateQueries({ queryKey: ["monsters"] });
    void qc.invalidateQueries({ queryKey: ["combat"] });
  };

  /** Muda quem está no chão só se ainda está lá, vivo. `false` se outra tela resolveu antes. */
  const changeFallen = async (id: string, patch: { hp_current?: number; downed: Downed | null }) => {
    const { data, error } = await supabase
      .from("combatants")
      .update(patch)
      .eq("id", id)
      .eq("hp_current", 0)
      .is("downed->>dead", null)
      .select("id");
    if (error) throw new Error(error.message);
    await qc.invalidateQueries({ queryKey: ["combat"] });
    if (data.length === 0) toast.error("Tarde demais: a situação já mudou.");
    return data.length > 0;
  };

  /** Volta do chão com sequela; fogo e explosão também levam um item da mochila. */
  const raiseFallen = async (fallen: Combatant, downed: Downed, hp: number) => {
    const max = Math.max(1, fallen.hp_max ?? 1);
    const patch = { hp_current: Math.min(max, Math.max(1, hp)), downed: null };
    if (!(await changeFallen(fallen.id, patch))) return false;
    const character = group.characters.find((entry) => entry.id === fallen.character_id);
    const notes: string[] = [];
    if (character) {
      const sequela = sequelaFor(downed, character.scars ?? []);
      try {
        if (sequela) {
          await addSequela(character.id, sequela.key);
          const skill = ALL_SKILLS.find((s) => s.key === sequela.down)!.name;
          notes.push(`Sequela: ${sequela.name} (−1 ${skill}).`);
        } else void changeSanity(character.id, -1, "volta do chão");
        const lost = itemAtRisk(
          group.backpack.filter((item) => item.character_id === character.id),
          downed.cause,
        );
        if (lost && (await spendUnit(lost))) notes.push(`${lost.name} se perdeu.`);
      } catch (error) {
        toast.error(`A sequela não foi gravada: ${(error as Error).message}`);
      }
      void qc.invalidateQueries({ queryKey: ["group"] });
      void qc.invalidateQueries({ queryKey: ["sheet", character.id] });
    }
    const text = [`${fallen.name} volta do chão.`, ...notes].join(" ");
    toast.success(text);
    void logCombatEvent(fallen, text);
    return true;
  };

  /** Tirar de cena apaga o prazo: quem está no chão sobrevive sem sequela. */
  const fallenWarning = (list: Combatant[]) => {
    const names = list.filter((x) => {
      const downed = downedOf(x);
      return downed && !downed.dead;
    });
    return names.length === 0
      ? ""
      : `\n\nAinda no chão: ${names.map((x) => x.name).join(", ")}. Fora da cena, o prazo acaba sem morte e sem sequela.`;
  };

  /** Levantar outra pessoa é ação marcante; resistir sozinho no chão não. */
  const noteRescue = (helper: Combatant, fallen: Combatant) => {
    if (helper.character_id && helper.id !== fallen.id)
      noteSceneAction(helper.character_id, `socorro:${fallen.id}`, `Socorrer ${fallen.name}`);
  };

  /** Um socorro por vez: toque duplo não gasta dois itens nem rola duas vezes. */
  const rescuing = useRef(false);
  const rescue = async (
    helper: Combatant,
    fallen: Combatant,
    item: (typeof group.backpack)[number] | null,
  ) => {
    const downed = downedOf(fallen);
    if (rescuing.current || !downed || downed.dead || !helper.character_id) return;
    rescuing.current = true;
    try {
      if (item) {
        const host = group.characters.find((ch) => ch.id === fallen.character_id);
        if (host && !itemReacts(item, host)) {
          toast(`Corpo sem fungo: ${item.name} não reage em ${fallen.name}.`);
          return;
        }
        if (!(await spendUnit(item))) {
          toast.error("O item já foi usado ou alterado.");
          void qc.invalidateQueries({ queryKey: ["group"] });
          return;
        }
        let raised = false;
        try {
          raised = await raiseFallen(fallen, downed, item.heal_hp ?? 1);
        } finally {
          if (!raised) await refundUnit(item);
        }
        if (!raised) return;
        noteRescue(helper, fallen);
        if (fallen.character_id) {
          const text = await applyFungalItem(
            item,
            fallen.character_id,
            helper.id === fallen.id ? undefined : fallen.name,
          );
          if (text) void logCombatEvent(fallen, text.trim());
          if (fungalEffectOf(item) || item.tainted)
            await qc.invalidateQueries({ queryKey: combatQuery.queryKey });
          void qc.invalidateQueries({ queryKey: ["group"] });
        }
      } else {
        const alone = helper.id === fallen.id;
        const skillKey = alone ? RESIST_SKILL : HELP_SKILL;
        const { difficulty, masterBonus } = applyMasterDifficulty(
          SAVE_DIFFICULTY,
          appSettings?.difficulty_modifiers,
          helper.character_id,
          skillKey,
        );
        const r = roll2d6(skillValueFor(group, helper.character_id, skillKey), difficulty);
        await logRolls([
          {
            characterId: helper.character_id,
            characterName: helper.name,
            label: alone ? "Resistir no chão" : `Primeiros socorros em ${fallen.name}`,
            result: r,
            skillKey,
            ...(masterBonus !== 0 ? { masterBonus } : {}),
          },
        ]);
        if (r.outcome === "success" || r.outcome === "critical-success") {
          if (!(await raiseFallen(fallen, downed, 1))) return;
          noteRescue(helper, fallen);
        } else {
          const next = afterTry(downed, state.round, r.outcome === "critical-failure");
          if (!(await changeFallen(fallen.id, { downed: next }))) return;
          toast.error(`${fallen.name} continua no chão. ${downedText(next, clock)}.`);
        }
      }
      if (state.active && state.current_combatant_id === helper.id) advanceTurn();
    } catch (error) {
      toast.error(`O socorro falhou: ${(error as Error).message}`);
    } finally {
      rescuing.current = false;
    }
  };

  /** Só o mestre: desfaz a morte permanente. */
  const bringBack = async (x: Combatant) => {
    if (!x.character_id || !confirm(`Trazer ${x.name} de volta à vida, com 1 PV?`)) return;
    try {
      await reviveHost(x.character_id);
    } catch (error) {
      toast.error(`Não foi possível desfazer a morte: ${(error as Error).message}`);
      return;
    }
    await saveCombatants([{ id: x.id, patch: { hp_current: 1, downed: null } }]);
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: ["characters"] });
  };

  const defend = async (x: Combatant) => {
    if (!(await saveCombatants([{ id: x.id, patch: { defending: true } }]))) return;
    toast(`${x.name} se defende: +${DEFEND_BONUS} em defesa e esquiva até o próximo turno.`);
    if (state.active && state.current_combatant_id === x.id) advanceTurn();
  };

  /** Casas por turno: Motor do personagem; monstro sem Motor definido anda 3. */
  const moveRangeOf = (x: Combatant) => {
    if (x.kind !== "character")
      return conditionMove(
        Math.max(
          1,
          monsterMoveRange(monsters.find((m) => m.id === x.monster_id)?.motor) - penaltiesOf(x).move,
        ),
        x.conditions,
      );
    const character = group.characters.find((ch) => ch.id === x.character_id);
    return conditionMove(
      Math.max(
        1,
        moveRangeFor(character?.motor) -
          (character?.energia_atual === 0 ? 1 : 0) -
          penaltiesOf(x).move +
          perkMove(character),
      ),
      x.conditions,
    );
  };

  /** Toques repetidos enquanto grava não contam de novo. */
  const breathing = useRef(false);
  const recoverBreath = async (combatant: Combatant) => {
    if (breathing.current || combatant.kind !== "character" || !combatant.character_id) return;
    const character = group.characters.find((item) => item.id === combatant.character_id);
    if (!character) return;
    breathing.current = true;
    try {
      const hp = combatant.hp_current ?? 0;
      const mends =
        hasPerk(character, "carne") &&
        hp > 0 &&
        hp < (combatant.hp_max ?? 0) &&
        (await saveCombatants([
          {
            id: combatant.id,
            patch: { hp_current: changeHp(hp, BREATH_HEAL, combatant.hp_max ?? 0) },
          },
        ]));
      await persistEnergy(
        character.id,
        character.energia_atual + 3 + energyValue(character.id, "vigor"),
      );
      const breathText = `${character.name} recuperou o fôlego${mends ? " e a carne se fechou" : ""}.`;
      toast.success(breathText);
      void logCombatEvent(combatant, breathText);
      if (state.active && state.current_combatant_id === combatant.id) advanceTurn();
    } catch (error) {
      toast.error(
        `Não foi possível recuperar energia: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    } finally {
      breathing.current = false;
    }
  };

  /** Em combate, recarregar ou consertar gasta o turno. */
  const reloadWeapon = async (combatant: Combatant, weapon: Weapon) => {
    if (breathing.current) return;
    breathing.current = true;
    try {
      await c.spendWeaponUse.mutateAsync({
        id: weapon.id,
        usesCurrent: modEffects(weapon).usesMax,
      });
      const text = `${combatant.name}: ${reloadName(weapon).toLowerCase()} ${weapon.name}.`;
      toast.success(text);
      void logCombatEvent(combatant, text);
      if (state.active && state.current_combatant_id === combatant.id) advanceTurn();
    } catch {
      // useCombat já avisou o erro na tela.
    } finally {
      breathing.current = false;
    }
  };

  /** Carregador de Sangue: PV vira munição, sem gastar o turno. */
  const feedWeapon = async (combatant: Combatant, weapon: Weapon) => {
    const hp = combatant.hp_current ?? 0;
    const next = bloodReload(weapon, hp);
    if (breathing.current || next === null) return;
    breathing.current = true;
    try {
      await drinkBlood(combatant.id, hp, weapon, next);
      const text = `${weapon.name} bebeu ${BLOOD_HP} PV de ${combatant.name}: +${next - weapon.uses_current} de munição.`;
      toast.success(text);
      void logCombatEvent(combatant, text);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível dar sangue à arma.");
    } finally {
      await Promise.all(
        [["combat"], ["group"], ["combat_group"]].map((queryKey) => qc.invalidateQueries({ queryKey })),
      );
      // O botão continua na tela: o toque duplo não pode custar sangue duas vezes.
      setTimeout(() => (breathing.current = false), 400);
    }
  };

  /** Sem combatente (personagem fora da cena), só valem comida, água e energia. */
  /** Item difícil que o dono ainda não reconheceu. */
  const unknownHardItem = (item: (typeof group.backpack)[number]) =>
    loreBlocksUse(
      group.characters.find((c) => c.id === item.character_id),
      catalogItems.find((c) => c.id === item.catalog_item_id),
    );

  const consumeItemInCombat = async (
    combatant: Combatant | null,
    item: (typeof group.backpack)[number],
    /** Aliado ao lado que recebe o efeito; sem ele, quem usa é quem recebe. */
    ally: Combatant | null = null,
  ) => {
    if ((combatant && combatant.character_id !== item.character_id) || item.quantity <= 0) return;
    if (!isMaster && ((item.catalog_item_id && catalogItems.length === 0) || unknownHardItem(item))) {
      toast(`${item.name} ainda não foi reconhecido: rolar Enciclopédia na Mochila.`);
      return;
    }
    const receiver = ally ?? combatant;
    if (combatant && downedOf(combatant)) {
      if ((item.heal_hp ?? 0) > 0) await rescue(combatant, combatant, item);
      else toast(`${combatant.name} está no chão: só item que cura PV serve agora.`);
      return;
    }
    const user = group.characters.find((entry) => entry.id === item.character_id);
    const character = ally
      ? group.characters.find((entry) => entry.id === ally.character_id)
      : user;
    if (!user || !character) return;
    const effect = survivalEffectOf(item);
    const waste = fungalWasteText(item, character, receiver?.conditions);
    if (waste) {
      toast(waste);
      return;
    }
    if (
      (item.heal_hp ?? 0) > 0 &&
      !effect &&
      !item.restore_energy &&
      !item.temp_shield &&
      (!receiver || (receiver.hp_current ?? 0) >= (receiver.hp_max ?? 0)) &&
      !worstWound(characterWounds(group.body, character.id))
    ) {
      toast(`${character.name} não tem PV nem ferimento para tratar. ${item.name} continua na mochila.`);
      return;
    }
    try {
      if (!(await spendUnit(item))) {
        toast.error("O item já foi usado ou alterado.");
        void qc.invalidateQueries({ queryKey: ["group"] });
        return;
      }
    } catch (error) {
      toast.error(`Não foi possível consumir o item: ${(error as Error).message}`);
      return;
    }
    const bonusOf = (key: string) =>
      group.skills.find((skill) => skill.character_id === character.id && skill.skill_key === key)
        ?.bonus ?? 0;
    try {
      await feedCharacter(
        character.id,
        {
          ...(effect === "Ração" ? { hunger_state: "satisfeito" } : {}),
          ...(effect === "Hidratação" ? { thirst_state: "satisfeito" } : {}),
        },
        item.restore_energy ?? 0,
        { vigor: bonusOf("vigor"), will: bonusOf("vontade") },
      );
    } catch (characterError) {
      const restoreInventory =
        item.quantity > 1
          ? await supabase
            .from("backpack_items")
            .update({ quantity: item.quantity })
            .eq("id", item.id)
          : await supabase.from("backpack_items").insert({ ...item, quantity: item.quantity });
      if (restoreInventory.error) {
        console.error(
          "Falha ao restaurar item após erro na aplicação do efeito.",
          restoreInventory.error,
        );
      }
      toast.error(`O efeito do consumível falhou: ${(characterError as Error).message}`);
      return;
    }
    const fungalText = await applyFungalItem(item, character.id, ally ? character.name : undefined);
    // O turno seguinte copia as condições do cache: sem reler, "Infectado" voltaria.
    // Contaminação que toma o corpo troca o personagem pelo monstro na cena.
    if (fungalEffectOf(item) || item.tainted) {
      await qc.invalidateQueries({ queryKey: combatQuery.queryKey });
      void qc.invalidateQueries({ queryKey: ["monsters"] });
    }
    if (fungalText === null && fungalEffectOf(item) && !item.restore_energy) {
      await refundUnit(item);
      void qc.invalidateQueries({ queryKey: ["group"] });
      return;
    }
    const shield = Math.max(0, item.temp_shield ?? 0);
    const saved =
      !receiver ||
      (await saveCombatants([
        {
          id: receiver.id,
          patch: {
            hp_current: changeHp(receiver.hp_current ?? 0, item.heal_hp ?? 0, receiver.hp_max ?? 0),
            temporary_shield: receiver.temporary_shield + shield,
          },
        },
      ]));
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: ["sheet", character.id] });
    if (!saved) return;
    const wounds = characterWounds(group.body, character.id);
    let treated = (item.heal_hp ?? 0) > 0 ? worstWound(wounds) : null;
    if (treated)
      try {
        await bodyPart.mutateAsync([
          { characterId: character.id, partKey: treated, state: (wounds[treated] ?? 1) - 1 },
        ]);
      } catch {
        treated = null; // useBodyPart já avisou o erro na tela.
      }
    const treatedText = treated
      ? ` Tratou: ${BODY_PARTS.find((p) => p.key === treated)!.name} (${woundName((wounds[treated] ?? 1) - 1)}).`
      : "";
    const used = ally ? `${user.name} usou ${item.name} em ${character.name}.` : `${user.name} usou ${item.name}.`;
    toast.success(`${used}${treatedText}`);
    if (!combatant) return;
    const survivalEffect =
      effect === "Ração"
        ? " Fome saciada."
        : effect === "Hidratação"
          ? " Sede saciada."
          : "";
    void logCombatEvent(combatant, `${used}${survivalEffect}${fungalText ?? ""}${treatedText}`);
    if (state.active && state.current_combatant_id === combatant.id) advanceTurn();
  };

  const placeCatalogItem = async (itemId: string, cell: { x: number; y: number }) => {
    const item = catalogItems.find((entry) => entry.id === itemId);
    if (!item) return;
    const { error } = await supabase.from("battle_map_items").insert({
      catalog_item_id: item.id,
      name: item.name,
      icon: item.category === "weapon" ? "⚔️" : "🔹",
      image_url: item.image_url,
      x: cell.x,
      y: cell.y,
      movable: item.is_movable,
      collectible: item.category !== "scenery",
      collection_difficulty: item.requires_roll_to_interact ? item.interaction_difficulty : null,
      collection_skill_key: item.requires_roll_to_interact ? item.interaction_skill_key : null,
    });
    if (error) {
      toast.error(`Não foi possível colocar o item: ${error.message}`);
      return;
    }
    void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
    toast.success(`${item.name} colocado no mapa.`);
  };

  const npcSheetOf = (x: Combatant) => monsters.find((m) => m.id === x.monster_id);

  /** NPC guarda um item do chão entre os pertences dele. */
  const npcPickup = async (item: (typeof mapItems)[number], npc: Combatant) => {
    if (item.is_chest) return;
    if (!hasLoot(npc)) {
      toast("NPCs ainda não podem guardar itens: falta atualizar o banco.");
      return;
    }
    if (!item.catalog_item_id) {
      toast("Só personagens podem pegar essa arma do chão.");
      return;
    }
    const entry = newEntry({ id: item.catalog_item_id, name: item.name });
    const { data: gone, error } = await supabase
      .from("battle_map_items")
      .delete()
      .eq("id", item.id)
      .select("id");
    if (error || !gone.length) {
      toast.error(error ? `Não foi possível pegar o item: ${error.message}` : "O item já foi coletado.");
      return;
    }
    try {
      await changeLoot(npc.id, npcSheetOf(npc), (list) => [...list, entry]);
      toast.success(`${npc.name} pegou ${item.name}.`);
    } catch (failure) {
      const { error: restoreError } = await supabase.from("battle_map_items").insert(item);
      if (restoreError) console.error("O item não voltou ao mapa.", restoreError);
      toast.error((failure as Error).message);
    } finally {
      void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
      void qc.invalidateQueries({ queryKey: ["combat"] });
    }
  };

  /** Tira do NPC e só então entrega; se a entrega falhar, volta para ele. */
  const moveLoot = async (npc: Combatant, entries: ChestEntry[], deliver: () => Promise<void>) => {
    const uids = new Set(entries.map((x) => x.uid));
    const sheet = npcSheetOf(npc);
    const taken = await changeLoot(npc.id, sheet, (list) => {
      const rest = list.filter((x) => !uids.has(x.uid));
      return rest.length === list.length - entries.length ? rest : null;
    });
    try {
      if (!taken) throw new Error("Os pertences mudaram em outra tela. Repetir a ação.");
      await deliver().catch(async (error: unknown) => {
        await changeLoot(npc.id, sheet, (list) => [...list, ...entries]);
        throw error;
      });
    } finally {
      for (const key of ["combat", "battle_map_items", "group"])
        void qc.invalidateQueries({ queryKey: [key] });
    }
  };

  const giveLoot = (npc: Combatant, entry: ChestEntry, characterId: string) =>
    moveLoot(npc, [entry], async () => {
      await deliverEntry(entry, characterId, catalogItems);
      void warnOverLimit(characterId);
      const who = group.characters.find((x) => x.id === characterId)?.name ?? "Personagem";
      void qc.invalidateQueries({ queryKey: ["sheet", characterId] });
      toast.success(`${npc.name} deu ${entryName(entry)} para ${who}.`);
      void logCombatEvent(npc, `${npc.name} deu ${entryName(entry)} para ${who}.`);
    });

  const dropLoot = (npc: Combatant, entries: ChestEntry[]) =>
    moveLoot(npc, entries, async () => {
      // Já tem bolsa nesta casa: junta nela em vez de empilhar várias iguais.
      const bag = mapItems.find(
        (x) => x.icon === BAG_ICON && x.x === npc.pos_x && x.y === npc.pos_y,
      );
      if (bag) {
        // uid novo: dois NPCs da mesma ficha trazem itens com o mesmo uid.
        const added = entries.map((e) => ({ ...e, uid: crypto.randomUUID() }));
        const { data: still, error: readError } = await supabase
          .from("battle_map_items")
          .select("id")
          .eq("id", bag.id)
          .maybeSingle();
        if (readError) throw readError;
        if (still) {
          await updateChest(bag.id, (list) => [...list, ...added]);
          return;
        }
      }
      const { error } = await supabase.from("battle_map_items").insert({
        name: `Pertences de ${npc.name}`,
        icon: BAG_ICON,
        x: npc.pos_x!,
        y: npc.pos_y!,
        is_chest: true,
        collectible: true,
        movable: false,
        chest_items: entries,
      });
      if (error) throw error;
    });

  const pickupMapItem = async (itemId: string, tokenId: string) => {
    const item = mapItems.find((entry) => entry.id === itemId);
    const combatant = combat.combatants.find((entry) => entry.id === tokenId);
    if (!item || !combatant) return;
    if (
      combatant.pos_x == null ||
      combatant.pos_y == null ||
      gridDistance(combatant.pos_x, combatant.pos_y, item.x, item.y) > 1
    ) {
      toast.error("É preciso estar adjacente ao item para pegá-lo.");
      return;
    }
    if (!mine(combatant)) {
      toast.error("Este personagem não pode pegar itens.");
      return;
    }
    if (combatant.kind !== "character" || !combatant.character_id) {
      if (isMaster) await npcPickup(item, combatant);
      return;
    }
    if (item.is_chest) {
      setChestView({ itemId: item.id, tokenId: combatant.id });
      return;
    }
    if (state.active && !isMaster && state.current_combatant_id !== combatant.id) {
      toast.error("Pegar itens só no próprio turno.");
      return;
    }
    let catalogItem = catalogItems.find((entry) => entry.id === item.catalog_item_id);
    if (item.catalog_item_id && !catalogItem) {
      const { data, error } = await supabase
        .from("catalog_items")
        .select("*")
        .eq("id", item.catalog_item_id)
        .maybeSingle();
      if (error) {
        toast.error(`Não foi possível carregar o item: ${error.message}`);
        return;
      }
      catalogItem = data ?? undefined;
    }
    // Sem espaço o item fica no chão, antes de qualquer teste. A própria arma caída sempre volta.
    const ownWeapon = group.weapons.some(
      (w) => w.id === item.weapon_id && w.character_id === combatant.character_id,
    );
    if (!isMaster && !ownWeapon) {
      try {
        await assertRoom(combatant.character_id, {
          name: catalogItem?.name ?? item.name,
          weapon: !!item.weapon_id || catalogItem?.category === "weapon",
        });
      } catch (error) {
        toast.error((error as Error).message);
        return;
      }
    }
    if (item.collection_difficulty != null) {
      const skill = skillValueFor(
        group,
        combatant.character_id,
        item.collection_skill_key ?? "instinto",
      );
      const test = applyMasterDifficulty(
        item.collection_difficulty,
        appSettings?.difficulty_modifiers,
        combatant.character_id,
        item.collection_skill_key ?? "instinto",
      );
      const roll = roll2d6(skill, test.difficulty);
      await logRolls([
        {
          characterId: combatant.character_id,
          characterName: combatant.name,
          label: `Coleta de ${item.name}`,
          result: roll,
          skillKey: item.collection_skill_key ?? "instinto",
          ...(test.masterBonus !== 0 ? { masterBonus: test.masterBonus } : {}),
        },
      ]);
      if (roll.outcome !== "success" && roll.outcome !== "critical-success") {
        toast("O teste de coleta falhou; o item continua no mapa.");
        return;
      }
    }
    const { data: removedItem, error: removeError } = await supabase
      .from("battle_map_items")
      .delete()
      .eq("id", item.id)
      .select("id")
      .maybeSingle();
    if (removeError || !removedItem) {
      toast.error(
        removeError
          ? `Não foi possível pegar o item: ${removeError.message}`
          : "O item já foi coletado.",
      );
      return;
    }
    if (item.weapon_id) {
      const previousOwnerId = group.weapons.find(
        (weapon) => weapon.id === item.weapon_id,
      )?.character_id;
      const { data: reclaimedWeapon, error: weaponError } = await supabase
        .from("weapons")
        .update({
          character_id: combatant.character_id,
          hand_slot: item.hand_slot === "none" ? "right" : item.hand_slot,
        })
        .eq("id", item.weapon_id)
        .eq("hand_slot", "ground")
        .select("id")
        .maybeSingle();
      if (weaponError || !reclaimedWeapon) {
        const { error: restoreError } = await supabase.from("battle_map_items").insert(item);
        if (restoreError)
          console.error("Não foi possível restaurar arma no mapa após falha.", restoreError);
        toast.error(
          weaponError
            ? `Não foi possível pegar a arma: ${weaponError.message}`
            : "Essa arma já não está mais disponível no chão.",
        );
        void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
        return;
      }
      void qc.invalidateQueries({ queryKey: ["group"] });
      void qc.invalidateQueries({ queryKey: ["sheet", combatant.character_id] });
      if (previousOwnerId) void qc.invalidateQueries({ queryKey: ["sheet", previousOwnerId] });
      void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
      if (isMaster) void warnOverLimit(combatant.character_id);
      toast.success(`${item.name} voltou para a mão principal de ${combatant.name}.`);
      void logCombatEvent(combatant, `${combatant.name} pegou ${item.name} do chão.`);
      return;
    }
    const { where, error: insertError } = catalogItem
      ? await giveCatalogItem(catalogItem, combatant.character_id).then(
          (place) => ({ where: place, error: null }),
          (error: Error) => ({ where: "backpack" as const, error }),
        )
      : {
          where: "backpack" as const,
          error: (
            await supabase.from("backpack_items").insert({
              character_id: combatant.character_id,
              name: item.name,
              image_url: item.image_url,
            })
          ).error,
        };
    if (insertError) {
      const { error: restoreError } = await supabase.from("battle_map_items").insert(item);
      if (restoreError)
        console.error("Não foi possível restaurar item no mapa após falha.", restoreError);
      toast.error(`Não foi possível guardar o item: ${insertError.message}`);
      void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
      return;
    }
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
    void qc.invalidateQueries({ queryKey: ["sheet", combatant.character_id] });
    if (isMaster) void warnOverLimit(combatant.character_id);
    toast.success(`${item.name} foi para ${where === "weapon" ? "as armas" : "a mochila"}.`, {
      ...(catalogItem?.description ? { description: catalogItem.description } : {}),
    });
    void logCombatEvent(combatant, `${combatant.name} pegou ${item.name}.`);
  };

  // ---------- Baús ----------
  const placeChest = async (cell: { x: number; y: number }) => {
    const { data, error } = await supabase
      .from("battle_map_items")
      .insert({
        name: "Baú",
        icon: "🧰",
        x: cell.x,
        y: cell.y,
        is_chest: true,
        collectible: true,
        movable: false,
        chest_items: [],
      })
      .select("id")
      .single();
    if (error) {
      toast.error(`Não foi possível colocar o baú: ${error.message}`);
      return;
    }
    void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
    setChestView({ itemId: data.id, tokenId: null });
  };

  const openChest = (itemId: string, tokenId: string | null) => {
    const item = mapItems.find((entry) => entry.id === itemId);
    if (!item) return;
    if (isMaster) {
      setChestView({ itemId, tokenId });
      return;
    }
    const combatant = combat.combatants.find((entry) => entry.id === tokenId);
    if (!combatant || combatant.kind !== "character" || !mine(combatant)) {
      toast.error("Abrir o baú exige um personagem selecionado no mapa.");
      return;
    }
    if (
      combatant.pos_x == null ||
      combatant.pos_y == null ||
      gridDistance(combatant.pos_x, combatant.pos_y, item.x, item.y) > 1
    ) {
      toast.error("Abrir o baú exige estar ao lado.");
      return;
    }
    setChestView({ itemId, tokenId });
  };

  const changeChest = async (
    chestId: string,
    change: (list: ChestEntry[]) => ChestEntry[] | null,
  ) => {
    try {
      return await updateChest(chestId, change);
    } finally {
      void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
    }
  };

  const addToChest = async (chestId: string, catalogItemId: string) => {
    const chest = mapItems.find((entry) => entry.id === chestId);
    const catalogItem = catalogItems.find((entry) => entry.id === catalogItemId);
    if (!chest || !catalogItem) return;
    const entry = newEntry(catalogItem);
    try {
      await changeChest(chestId, (list) => [...list, entry]);
    } catch (error) {
      toast.error(`Não foi possível guardar o item: ${(error as Error).message}`);
    }
  };

  /** Devolve o que o personagem conseguiu levar. */
  const takeFromChest = async (chestId: string, entries: ChestEntry[], characterId: string) => {
    const tokenId = chestView?.tokenId ?? null;
    const combatant = combat.combatants.find((x) => x.id === tokenId);
    if (
      !isMaster &&
      state.active &&
      (!combatant || state.current_combatant_id !== combatant.id)
    ) {
      toast.error("Pegar itens do baú só no próprio turno.");
      return;
    }
    const bag = mapItems.find((x) => x.id === chestId);
    if (
      !isMaster &&
      bag &&
      (combatant?.pos_x == null ||
        combatant.pos_y == null ||
        gridDistance(combatant.pos_x, combatant.pos_y, bag.x, bag.y) > 1)
    ) {
      toast.error("Longe demais. Pegar exige estar ao lado.");
      return;
    }
    const who = group.characters.find((x) => x.id === characterId)?.name ?? "Personagem";
    const got: string[] = [];
    let where: Awaited<ReturnType<typeof deliverEntry>> = "backpack";
    try {
      for (const entry of entries) {
        if (!isMaster && !entry.money) {
          const known = catalogItems.find((x) => x.id === entry.catalog_item_id);
          try {
            await assertRoom(characterId, {
              name: known?.name ?? entry.name,
              weapon: known?.category === "weapon",
            });
          } catch (error) {
            toast.error(`${entryName(entry)} ficou. ${(error as Error).message}`);
            continue;
          }
        }
        // Primeiro tira do baú (só um jogador consegue), depois entrega.
        const taken = await changeChest(chestId, (list) =>
          list.some((x) => x.uid === entry.uid) ? removeChestEntry(list, entry.uid) : null,
        );
        if (!taken) {
          toast(`Alguém já pegou ${entryName(entry)}.`);
          continue;
        }
        where = await deliverEntry(entry, characterId, catalogItems).catch(async (error: unknown) => {
          // A entrega falhou: devolve ao baú para o item não sumir.
          await changeChest(chestId, (list) => [...list, entry]).catch(async (gone: unknown) => {
            // Outro jogador esvaziou e a bolsa sumiu nesse meio tempo: ela volta com o item.
            if (!bag) throw gone;
            const { error: failed } = await supabase
              .from("battle_map_items")
              .insert({ ...bag, chest_items: [entry] });
            if (failed) throw gone;
          });
          throw error;
        });
        got.push(entryName(entry));
      }
    } catch (error) {
      toast.error(`Não foi possível pegar o item: ${(error as Error).message}`);
    }
    if (got.length === 0) return;
    if (isMaster) void warnOverLimit(characterId);
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: ["sheet", characterId] });
    const place = { money: "a carteira", weapon: "as armas", backpack: "a mochila" }[where];
    toast.success(
      got.length === 1 ? `${got[0]} foi para ${place} de ${who}.` : `${who} pegou ${got.join(", ")}.`,
    );
    const from = bag?.icon === BAG_ICON ? `(${bag.name})` : "do baú";
    if (combatant) void logCombatEvent(combatant, `${who} pegou ${got.join(", ")} ${from}.`);
    if (bag?.icon === BAG_ICON) {
      // Bolsa vazia sai do mapa; se alguém pôs algo nela agora, ela fica.
      const { data: gone } = await supabase
        .from("battle_map_items")
        .delete()
        .eq("id", chestId)
        .eq("chest_items", "[]")
        .select("id");
      if (gone?.length) {
        setChestView(null);
        void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
      }
    }
  };

  /** Avisa a mesa quando alguém cai e deixa os pertences, se a casa não estiver na névoa. */
  const knownBags = useRef<Set<string> | null>(null);
  useEffect(() => {
    const bags = mapItems.filter((x) => x.icon === BAG_ICON);
    const before = knownBags.current;
    knownBags.current = new Set(bags.map((x) => x.id));
    if (!before) return;
    for (const x of bags)
      if (!before.has(x.id) && (isMaster || !(map.fog as Record<string, unknown>)[cellKey(x.x, x.y)]))
        toast(`${x.name} no chão. Os pertences ficaram no local.`);
  }, [mapItems, isMaster, map.fog]);

  const pushMapItem = async (itemId: string, tokenId: string) => {
    const item = mapItems.find((entry) => entry.id === itemId);
    const combatant = combat.combatants.find((entry) => entry.id === tokenId);
    if (!item || !item.movable || !combatant?.character_id) return;
    if (!mine(combatant) || combatant.pos_x == null || combatant.pos_y == null) return;
    if (state.active && !isMaster && state.current_combatant_id !== combatant.id) {
      toast.error("Empurrar objetos só no próprio turno.");
      return;
    }
    if (gridDistance(combatant.pos_x, combatant.pos_y, item.x, item.y) > 1) {
      toast.error("É preciso estar adjacente ao objeto para empurrá-lo.");
      return;
    }
    const dx = Math.sign(item.x - combatant.pos_x);
    const dy = Math.sign(item.y - combatant.pos_y);
    if (dx === 0 && dy === 0) {
      toast.error("Afaste-se do objeto antes de empurrá-lo.");
      return;
    }
    const x = item.x + dx;
    const y = item.y + dy;
    const occupiedCells = occupied();
    for (const other of mapItems)
      if (other.id !== item.id) occupiedCells.add(cellKey(other.x, other.y));
    if (!canMoveTo(x, y, map.cols, map.rows, terrain, occupiedCells)) {
      toast.error("Não há espaço livre para empurrar o objeto.");
      return;
    }
    const payment = await spendEnergy(combatant, 1);
    if (!payment.accepted) return;
    if (payment.hpCost > 0) {
      c.update.mutate([
        {
          id: combatant.id,
          patch: {
            hp_current: changeHp(combatant.hp_current ?? 0, -payment.hpCost, combatant.hp_max ?? 0),
          },
        },
      ]);
    }
    const { error } = await supabase.from("battle_map_items").update({ x, y }).eq("id", item.id);
    if (error) {
      toast.error(`Não foi possível empurrar o objeto: ${error.message}`);
      return;
    }
    void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
    toast.success(`${item.name} foi empurrado.`);
    void logCombatEvent(combatant, `${combatant.name} empurrou ${item.name}.`);
  };

  /** Os passos somam no limite da rodada; colocar no mapa (ou tirar dele) não conta. */
  const moveCombatant = (id: string, x: number | null, y: number | null, steps = 0) => {
    const who = combat.combatants.find((item) => item.id === id);
    if (x !== null && y !== null) {
      const occupiedCells = occupied();
      if (who?.pos_x != null && who.pos_y != null)
        occupiedCells.delete(cellKey(who.pos_x, who.pos_y));
      for (const mapItem of solidItems) occupiedCells.add(cellKey(mapItem.x, mapItem.y));
      if (!canMoveTo(x, y, map.cols, map.rows, terrain, occupiedCells)) {
        toast.error("Essa casa está fora do mapa, bloqueada ou ocupada.");
        return;
      }
    }
    const stepped = state.active && x !== null && y !== null && who?.pos_x != null;
    c.update.mutate([
      {
        id,
        patch: {
          pos_x: x,
          pos_y: y,
          ...(stepped
            ? {
                moved_round: state.round,
                moved_steps: (who.moved_round === state.round ? who.moved_steps : 0) + steps,
              }
            : {}),
        },
      },
    ]);
  };

  /** Números do inimigo: só o mestre, até liberar a ficha. Aliado é livro aberto. */
  const knowsNumbers = (x: Combatant) => isMaster || openNumbers(x);

  /** A mesa não vê a mente fechada: antes de o fungo ser liberado, seria uma pista dele. */
  const shownConditions = (x: Combatant) =>
    isMaster ? x.conditions : x.conditions.filter((name) => name !== SHUT_MIND);

  const tokens: MapToken[] = order.map((x) => ({
    id: x.id,
    characterId: x.kind === "character" ? x.character_id : null,
    controllerId: x.controller_id,
    name: x.name,
    avatar: avatarOf(x),
    tone: x.kind === "monster" ? "monster" : "player",
    x: x.pos_x,
    y: x.pos_y,
    hpPct: x.hp_max && knowsNumbers(x) ? x.hp_current / x.hp_max : null,
    out: x.hp_current <= 0,
    current: x.id === state.current_combatant_id,
    conditions: shownConditions(x),
    moveRange: moveRangeOf(x),
    stepsLeft: stepsLeft(x, state.round, state.active, moveRangeOf(x)),
  }));

  /** Mestre controla todos; jogador, o próprio personagem e os NPCs que recebeu. */
  const mine = (x: Combatant) => isMaster || commandedBy(x, myId);
  const nameOf = (characterId: string | null) =>
    group.characters.find((entry) => entry.id === characterId)?.name;
  const customConditionsOf = (x: Combatant) =>
    Array.isArray(x.custom_conditions)
      ? x.custom_conditions.filter((condition): condition is string => typeof condition === "string")
      : [];
  /** Partes feridas; o mestre toca para melhorar um nível. */
  const renderWounds = (x: Combatant) => {
    const wounds = woundsOf(x);
    const targets = monsterTargetsOf(x);
    const hurt = BODY_PARTS.filter((p) => (wounds[p.key] ?? 0) > 0);
    if (hurt.length === 0) return null;
    return (
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {hurt.map((p) => {
          const level = wounds[p.key]!;
          const name =
            targets
              ?.filter((t) => partOfTarget(t.target) === p.key)
              .map((t) => t.label)
              .join(" / ") || p.name;
          const text = `${name}: ${woundName(level)}`;
          const style = cn(
            "rounded-sm border px-1.5 text-xs",
            level === 2 ? "border-destructive text-destructive" : "border-warning text-warning",
          );
          return isMaster ? (
            <button
              key={p.key}
              type="button"
              className={cn(style, "min-h-7")}
              title="Melhorar um nível"
              aria-label={`${text}. Melhorar um nível`}
              onClick={() =>
                x.character_id
                  ? bodyPart.mutate([
                      { characterId: x.character_id, partKey: p.key, state: level - 1 },
                    ])
                  : c.update.mutate([
                      { id: x.id, patch: { wounds: { ...wounds, [p.key]: level - 1 } } },
                    ])
              }
            >
              {text}
            </button>
          ) : (
            <span key={p.key} className={style}>
              {text}
            </span>
          );
        })}
      </div>
    );
  };
  const renderCustomConditions = (x: Combatant) => {
    const conditions = customConditionsOf(x);
    return (
      <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
        {conditions.map((condition, index) => (
          <span
            key={`${condition}-${index}`}
            className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200"
          >
            {condition}
            {mine(x) && (
              <button
                type="button"
                aria-label={`Remover condição ${condition} de ${x.name}`}
                className="font-bold text-amber-100 hover:text-white"
                onClick={() => void removeCustomCondition(x.id, index)}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {mine(x) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 gap-1 px-2 text-[10px] text-muted-foreground"
            onClick={() => {
              setNewConditionText("");
              setCustomConditionModal({ combatantId: x.id, name: x.name });
            }}
          >
            <Tag className="size-3" /> Adicionar Condição
          </Button>
        )}
      </div>
    );
  };
  const inCombat = new Set(combat.combatants.map((x) => x.character_id));
  const myCombatant = combat.combatants.find((entry) => entry.character_id === myId) ?? null;
  const me = isMaster ? null : (group.characters.find((entry) => entry.id === myId) ?? null);
  const inFight = state.active;
  const myDowned = myCombatant && downedOf(myCombatant);
  /** Aliados no chão que este jogador ainda pode salvar. */
  const fallenAllies: Fallen[] = !myCombatant
    ? []
    : order.flatMap((x) => {
        const downed = x.id !== myCombatant.id && downedOf(x);
        if (!downed || downed.dead) return [];
        return [
          {
            id: x.id,
            name: x.name,
            text: downedText(downed, clock),
            tried: inFight && downed.tried === state.round,
            near: (distanceBetween(myCombatant, x) ?? 0) <= 1,
          },
        ];
      });
  /** Aliados de pé ao lado, que podem receber um curativo ou remédio. */
  const itemAllies = !myCombatant
    ? []
    : combat.combatants.filter(
        (x) =>
          x.kind === "character" &&
          !!x.character_id &&
          x.id !== myCombatant.id &&
          !downedOf(x) &&
          (distanceBetween(myCombatant, x) ?? 0) <= 1,
      );
  const myCompanion = companionOf(me, monsters);
  const myCompanionToken =
    me?.companion_id &&
    combat.combatants.find(
      (x) =>
        x.monster_id === me.companion_id && x.controller_id === me.id && !isDominated(x),
    );
  const onTurn = order.find((x) => x.id === state.current_combatant_id) ?? null;
  /** Em combate, quem está na vez (se for deste jogador); fora dele, o próprio personagem. */
  const acting = inFight ? (onTurn && commandedBy(onTurn, myId) ? onTurn : null) : myCombatant;
  const line = (inFight ? rotateQueue(order, state.current_combatant_id) : order).filter(
    visibleToMe,
  );
  // Morto não ocupa lugar na fila; o mestre ainda o vê no fim, para poder desfazer.
  const queue = [...line.filter((x) => !isDead(x)), ...(isMaster ? line.filter(isDead) : [])];
  const actor: Actor | null = acting && {
    id: acting.id,
    name: acting.name,
    isSelf: acting.character_id === myId,
    onMap:
      acting.pos_x != null &&
      acting.pos_y != null &&
      acting.pos_x < map.cols &&
      acting.pos_y < map.rows,
    stepsLeft: tokens.find((t) => t.id === acting.id)?.stepsLeft ?? null,
    held: acting.conditions.includes("Agarrado"),
    blocked: calling ? "Chamando o companheiro…" : attackBlockedReason(acting),
  };
  const imNext =
    !!onTurn && !!myCombatant && queue.find((x) => x.id !== onTurn.id)?.id === myCombatant.id;
  const turnText = !onTurn
    ? "O combate vai começar"
    : `${visibleToMe(onTurn) ? `Turno de ${onTurn.name}` : "Algo se move na névoa"}${
        imNext ? `. A seguir: ${myCombatant?.name}` : visibleToMe(onTurn) ? "" : "…"
      }`;
  const askMap = (kind: "move" | "around") => {
    if (!acting) return;
    setCombatMapTab("tactical");
    setViewMode("grid");
    setMapRequest({ kind, tokenId: acting.id });
    if (kind === "move")
      requestAnimationFrame(() =>
        mapArea.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 md:p-6">
      {!isMaster && <h1 className="sr-only">Agir</h1>}
      {me && sequelasOf(me).some((s) => s.key === "seq_vista") && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-20 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgb(0_0_0/0.85)_100%)]"
        />
      )}
      {me && (
        <PlayerStrip
          energy={me.energia_atual}
          energyMax={maxEnergy(me.id)}
          hp={
            myCombatant && (inFight || myCombatant.hp_current < myCombatant.hp_max)
              ? {
                  current: myCombatant.hp_current,
                  max: myCombatant.hp_max,
                  shield: myCombatant.temporary_shield,
                }
              : null
          }
          hunger={me.hunger_state}
          thirst={me.thirst_state}
          wounds={characterWounds(group.body, me.id)}
          conditions={myCombatant?.conditions ?? []}
          character={me}
          shell={!!myCombatant && shellReady(myCombatant, me)}
        />
      )}
      {me && <NetworkButton character={me} />}
      {isMaster && <header className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-3xl font-bold uppercase">Combate</h1>
          <span className="flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
            <Crown className="size-3" /> Mestre Ativo
          </span>
        </div>
        {state.active && <span className="label-caps text-primary">Rodada {state.round}</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
              <select
                data-prep
                className="h-9 rounded-md border border-border bg-card px-2 text-sm"
                value=""
                onChange={(e) => {
                  const ch = group.characters.find((x) => x.id === e.target.value);
                  if (ch) setPlacing({ kind: "character", id: ch.id, label: ch.name });
                }}
              >
                <option value="">+ Jogador</option>
                {group.characters
                  .filter((ch) => !inCombat.has(ch.id) && !ch.died_at)
                  .map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
              </select>
              <select
                data-prep
                className="h-9 rounded-md border border-border bg-card px-2 text-sm"
                value=""
                onChange={(e) => {
                  const m = monsters.find((x) => x.id === e.target.value);
                  if (m) setPlacing({ kind: "monster", id: m.id, label: m.name });
                }}
              >
                <option value="">+ Monstro</option>
                {monsters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={rollInitiative} disabled={!combat.combatants.length}>
                <Dices /> Iniciativa
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!!turnEffect}
                onClick={() => {
                  const p = previousTurn(slots, state.current_combatant_id, state.round);
                  c.setState.mutate({ current_combatant_id: p.currentId, round: p.round });
                }}
              >
                <ChevronLeft />
              </Button>
              <Button size="sm" variant="outline" disabled={!!turnEffect} onClick={advanceTurn}>
                Próximo <ChevronRight />
              </Button>
              <Button
                size="sm"
                variant={viewMode === "theater" ? "secondary" : "outline"}
                onClick={() => setViewMode((m) => (m === "theater" ? "grid" : "theater"))}
                className="gap-1 text-xs"
              >
                {viewMode === "theater" ? (
                  <>
                    <Grid className="size-3.5" /> Grade
                  </>
                ) : (
                  <>
                    <Film className="size-3.5 text-amber-400" /> Teatro da Mente
                  </>
                )}
              </Button>
              <SceneBar onMounted={() => setMounted((n) => n + 1)} />
              <Button
                data-prep
                size="sm"
                variant="outline"
                className="gap-1 text-xs border-amber-500/50 text-amber-300 hover:bg-amber-500/10"
                onClick={() => setDisturbingPresenceOpen(true)}
              >
                <Ghost className="size-3.5" /> Disparar Presença Perturbadora
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => confirm(`Encerrar combate?${lootWarning(combat.combatants)}${fallenWarning(combat.combatants)}`) && c.end.mutate()}
              >
                <X /> Encerrar
              </Button>
        </div>
      </header>}
      {isMaster && <MasterEye />}
      <DangerClock isMaster={isMaster} />

      <div
        className={cn(
          "grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]",
          !isMaster && "lg:grid-rows-[auto_1fr]",
        )}
      >
          {/* No celular os botões vêm antes do mapa; no computador ficam ao lado dele. */}
          {!isMaster && (
            <div className="min-w-0 lg:col-start-2 lg:row-start-1">
              {me ? (
                <ActPanel
                  key={me.id}
                  characterId={me.id}
                  group={group}
                  fighting={inFight}
                  round={state.round}
                  tired={me.energia_atual < maxEnergy(me.id)}
                  actor={actor}
                  turnText={turnText}
                  inScene={!!myCombatant}
                  backpack={group.backpack.filter((item) => item.character_id === me.id)}
                  breath={3 + energyValue(me.id, "vigor")}
                  wounded={worstWound(characterWounds(group.body, me.id)) !== null}
                  intimidationTargets={acting ? intimidationTargetsOf(acting) : []}
                  attack={
                    acting && {
                      attackerName: acting.name,
                      options: attackOptionsOf(acting),
                      targets: attackTargetsOf(acting),
                      canIgnoreRange: false,
                      disabledReason: attackBlockedReason(acting),
                      penaltyOf: (option, distance) => attackPenaltyOf(acting, option, distance),
                      getSkillValue: (skillKey) =>
                        acting.character_id
                          ? skillValueFor(group, acting.character_id, skillKey)
                          : acting.attack_bonus,
                      onAttack: (option, targetId, bodyTarget) =>
                        void resolveAttack(acting, option, targetId, bodyTarget),
                      onDefend: () => void defend(acting),
                    }
                  }
                  onMove={() => askMap("move")}
                  onInvestigate={() => askMap("around")}
                  onUse={(item, allyId) => {
                    // Toque duplo não tenta gastar a mesma unidade duas vezes.
                    if (usingItem.current) return;
                    usingItem.current = true;
                    void consumeItemInCombat(
                      myCombatant,
                      item,
                      combat.combatants.find((x) => x.id === allyId) ?? null,
                    ).finally(() => (usingItem.current = false));
                  }}
                  catalog={catalogItems}
                  allies={itemAllies}
                  onBreathe={() => acting && void recoverBreath(acting)}
                  weapons={
                    acting?.character_id
                      ? group.weapons
                          .filter(
                            (w) =>
                              w.character_id === acting.character_id &&
                              w.hand_slot !== "ground" &&
                              w.uses_max > 0 &&
                              w.uses_current < modEffects(w).usesMax,
                          )
                          .map((w) => awakeWeapon(w, sheetOf(acting) ?? {}))
                      : []
                  }
                  hp={acting?.hp_current ?? 0}
                  onReload={(weapon) => acting && void reloadWeapon(acting, weapon)}
                  onBlood={(weapon) => acting && void feedWeapon(acting, weapon)}
                  onIntimidate={(id) => acting && void resolveIntimidation(acting, id)}
                  onConvince={(id) => acting && void resolveConvince(acting, id)}
                  down={
                    me.died_at || myDowned
                      ? {
                          text: myDowned ? downedText(myDowned, clock) : "Morto",
                          tried: inFight && myDowned?.tried === state.round,
                          dead: !!me.died_at || !!myDowned?.dead,
                        }
                      : null
                  }
                  fallen={fallenAllies}
                  onResist={() => myCombatant && void rescue(myCombatant, myCombatant, null)}
                  onRescue={(fallenId, item) => {
                    const target = combat.combatants.find((x) => x.id === fallenId);
                    if (myCombatant && target) void rescue(myCombatant, target, item);
                  }}
                  onPass={advanceTurn}
                  companion={
                    myCompanionToken
                      ? {
                          name: myCompanionToken.name,
                          inScene: true,
                          hp: `${myCompanionToken.hp_current}/${myCompanionToken.hp_max} PV${shellReady(myCompanionToken, null, me) ? " · casca inteira" : ""}`,
                        }
                      : myCompanion && { name: myCompanion.name, inScene: false, hp: "" }
                  }
                  onCompanion={() => {
                    if (myCompanionToken) {
                      if (parseChestItems(myCompanionToken.loot).length > 0)
                        toast(`${myCompanionToken.name} ainda carrega algo desta cena. Liberação com o mestre.`);
                      else if (!inFight)
                        void companionTap(() => c.remove.mutateAsync(myCompanionToken.id));
                    } else if (myCombatant) void companionTap(() => callCompanion(myCombatant));
                  }}
                />
              ) : (
                <p className="rounded-md border border-border bg-card p-3 text-sm">
                  Nenhum personagem neste aparelho.{" "}
                  <Link to="/" className="font-semibold text-primary underline">
                    Criar ou entrar com PIN
                  </Link>
                </p>
              )}
            </div>
          )}
          <div
            ref={mapArea}
            className={cn(
              "min-w-0 scroll-mt-52 space-y-3",
              !isMaster && "lg:col-start-1 lg:row-span-2 lg:row-start-1",
            )}
          >
            {/* Alternador de visualização de mapas */}
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={combatMapTab === "tactical" ? "secondary" : "ghost"}
                  className="h-8 gap-1.5 text-xs font-semibold"
                  onClick={() => setCombatMapTab("tactical")}
                >
                  <Grid className="size-3.5" /> Mapa da cena
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={combatMapTab === "regional" ? "secondary" : "ghost"}
                  className="h-8 gap-1.5 text-xs font-semibold"
                  onClick={() => setCombatMapTab("regional")}
                >
                  <Map className="size-3.5" /> Mapa da cidade
                </Button>
              </div>
              {combatMapTab === "regional" && (
                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                  {isMaster
                    ? "Visão do Mestre (Pins secretos visíveis)"
                    : "Visão de Jogador (Apenas pins revelados)"}
                </span>
              )}
            </div>

            {combatMapTab === "regional" ? (
              <div className="rounded-lg border border-border bg-background p-2">
                <RegionalMapViewer isMaster={isMaster} />
              </div>
            ) : (
              <>
                {viewMode === "theater" ? (
                  <div className="relative min-h-[560px] overflow-hidden rounded-lg bg-zinc-950 p-6 flex flex-col justify-between">
                    {map.theater_background_url ? (
                      <div
                        className="absolute inset-0 bg-cover bg-center opacity-60 pointer-events-none"
                        style={{ backgroundImage: `url(${map.theater_background_url})` }}
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black opacity-90 pointer-events-none" />
                    )}
                    {map.theater_background_url && (
                      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/40 to-black/80 pointer-events-none" />
                    )}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div>
                        <span className="font-display text-xs font-bold uppercase tracking-widest text-amber-400">
                          🎭 Teatro da Mente
                        </span>
                        <h2 className="font-display text-2xl font-bold uppercase text-white drop-shadow">
                          Cena de Combate — Rodada {state.round}
                        </h2>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {isMaster && (
                          <Button
                            data-prep
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1 text-xs border-white/20 text-white hover:bg-white/10"
                            onClick={() => {
                              setTheaterBackgroundDraft(map.theater_background_url ?? "");
                              setTheaterBackgroundDialogOpen(true);
                            }}
                          >
                            <ImagePlus className="size-3.5" /> Trocar Fundo da Cena
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-1 text-xs border-white/20 text-white hover:bg-white/10"
                          onClick={() => setViewMode("grid")}
                        >
                          <Grid className="size-3.5" /> Grade Tática
                        </Button>
                      </div>
                    </div>
                    <Dialog
                      open={theaterBackgroundDialogOpen}
                      onOpenChange={setTheaterBackgroundDialogOpen}
                    >
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Trocar Fundo da Cena</DialogTitle>
                          <DialogDescription>
                            Imagem por URL ou arquivo. Esse fundo não altera o mapa tático.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-3">
                          <Input
                            placeholder="https://..."
                            value={theaterBackgroundDraft}
                            onChange={(event) => setTheaterBackgroundDraft(event.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => theaterBackgroundFileRef.current?.click()}
                          >
                            <ImagePlus /> Selecionar imagem do computador
                          </Button>
                          <input
                            ref={theaterBackgroundFileRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (event) => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              if (!file) return;
                              try {
                                setTheaterBackgroundDraft(await fileToSmallImage(file, 1600, 0.8));
                              } catch {
                                toast.error("Não foi possível abrir a imagem.");
                              }
                            }}
                          />
                        </div>
                        <DialogFooter>
                          {map.theater_background_url && (
                            <Button
                              type="button"
                              variant="ghost"
                              disabled={saveMap.isPending}
                              onClick={() =>
                                saveMap.mutate(
                                  { theater_background_url: "" },
                                  {
                                    onSuccess: () => {
                                      toast.success("Fundo da cena removido.");
                                      setTheaterBackgroundDialogOpen(false);
                                    },
                                  },
                                )
                              }
                            >
                              Remover fundo
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="paint"
                            disabled={saveMap.isPending || !theaterBackgroundDraft.trim()}
                            onClick={() =>
                              saveMap.mutate(
                                { theater_background_url: theaterBackgroundDraft.trim() },
                                {
                                  onSuccess: () => {
                                    toast.success("Fundo da cena atualizado.");
                                    setTheaterBackgroundDialogOpen(false);
                                  },
                                },
                              )
                            }
                          >
                            Salvar fundo
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>

                    {/* Combatentes na Cena */}
                    <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 my-6">
                      {order.filter(visibleToMe).map((x) => (
                        <div
                          key={x.id}
                          className={cn(
                            "flex flex-col items-center rounded-md border p-3 text-center transition-colors",
                            x.id === state.current_combatant_id
                              ? "border-primary bg-card ring-2 ring-primary"
                              : "border-white/10 bg-black/60",
                            x.hp_current <= 0 && "opacity-40 grayscale",
                          )}
                        >
                          <Avatar
                            src={avatarOf(x)}
                            name={x.name}
                            tone={x.kind === "monster" ? "monster" : "player"}
                            className="size-14 text-sm mb-2 shadow-lg"
                          />
                          <span className="font-display text-sm font-bold uppercase truncate max-w-full text-white">
                            {x.name}
                          </span>
                          <span className="text-[11px] font-semibold text-emerald-400">
                            {knowsNumbers(x)
                              ? `PV ${x.hp_current}/${x.hp_max}`
                              : hpState(x.hp_current, x.hp_max)}
                          </span>
                          {x.kind === "character" &&
                            x.character_id &&
                            (() => {
                              const character = group.characters.find(
                                (entry) => entry.id === x.character_id,
                              );
                              if (!character) return null;
                              const maximum = maxEnergy(character.id);
                              return (
                                <span className="text-[11px] font-semibold text-sky-300">
                                  Energia {Math.min(maximum, character.energia_atual)}/{maximum}
                                </span>
                              );
                            })()}
                          {renderCustomConditions(x)}
                        </div>
                      ))}
                    </div>

                    <div className="relative z-10 border-t border-white/10 pt-3 text-xs text-white/60">
                      Visualização narrativa focada na imaginação e descrição. Realize ataques e ações no painel lateral.
                    </div>
                  </div>
                ) : (
                  <BattleMap
                    key={mounted}
                    map={map}
                    tokens={tokens}
                    combatActive={state.active}
                    currentCombatantId={state.current_combatant_id}
                    onMove={moveCombatant}
                    people={group.characters}
                    skillValue={(characterId, key) =>
                      skillValueFor(group, characterId, key) +
                      talentLevel(
                        group.characters.find((ch) => ch.id === characterId),
                        "inspecionar",
                      )
                    }
                    request={mapRequest}
                    onRequestDone={clearMapRequest}
                    items={mapItemsWithIcons}
                    onPickItem={(itemId, tokenId) => void pickupMapItem(itemId, tokenId)}
                    onPushItem={(itemId, tokenId) => void pushMapItem(itemId, tokenId)}
                    onInspectItem={(itemId, actions) => setInspected({ itemId, ...actions })}
                    onOpenChest={openChest}
                    {...(isMaster
                      ? {
                          onSceneEvent: (event: SceneEvent) => {
                            setPlacing(null);
                            setMarking(event);
                          },
                        }
                      : {})}
                    infected={fungalMonsters}
                    placement={
                      isMaster && marking && !placing
                        ? {
                            label: EVENT_NAMES[marking.kind],
                            anywhere: marking.kind !== "infectado",
                            onCancel: () => setMarking(null),
                            onPlace: (x, y) => {
                              setMarking(null);
                              void runSceneEvent(marking, { x, y });
                            },
                          }
                        : isMaster && placing
                        ? {
                          label: placing.label,
                          onCancel: () => {
                            setPlacing(null);
                            setMarking(null);
                          },
                          onPlace: (x, y) => {
                            const cell = { x, y };
                            if (placing.kind === "character") addCharacter(placing.id, cell);
                            else if (placing.kind === "monster") addMonster(placing.id, cell);
                            else if (placing.kind === "chest") void placeChest(cell);
                            else void placeCatalogItem(placing.id, cell);
                            setPlacing(null);
                            setMarking(null);
                          },
                        }
                        : null
                    }
                  />
                )}
              </>
            )}
          </div>

          <aside className={cn("space-y-2", !isMaster && "lg:col-start-2 lg:row-start-2")}>
            {isMaster && (
              <div data-prep className="flex gap-2 rounded border border-border bg-card p-2">
                <select
                  className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm"
                  value={selectedCatalogItemId}
                  onChange={(event) => setSelectedCatalogItemId(event.target.value)}
                  aria-label="Item para colocar no mapa"
                >
                  <option value="">Item do catálogo</option>
                  {deliverable.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!selectedCatalogItemId}
                  onClick={() => {
                    const item = catalogItems.find((entry) => entry.id === selectedCatalogItemId);
                    if (item) setPlacing({ kind: "item", id: item.id, label: item.name });
                  }}
                >
                  Adicionar item
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPlacing({ kind: "chest", id: "", label: "o baú" })}
                >
                  <PackageOpen /> Baú
                </Button>
              </div>
            )}
            {isMaster && <Collapsible open={quickRollOpen} onOpenChange={setQuickRollOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm" className="w-full justify-between">
                  <span className="flex items-center gap-2">
                    <Dices /> Testes rápidos de perícia
                  </span>
                  <ChevronDown
                    className={cn("transition-transform", quickRollOpen && "rotate-180")}
                  />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-2">
                <QuickRollPanel group={group} />
              </CollapsibleContent>
            </Collapsible>}
            {(isMaster || combatEvents.length > 0) && <section className="space-y-2 rounded-lg border border-border bg-card p-3">
              <h2 className="label-caps text-primary">Registro de combate</h2>
              {combatEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma ação especial registrada.</p>
              ) : (
                <ol className="max-h-48 space-y-2 overflow-y-auto">
                  {groupEvents(combatEvents).map(({ event, times }) => (
                    <li key={event.id} className="text-sm leading-snug">
                      {!event.description.startsWith(event.character_name) && (
                        <span className="font-semibold">{event.character_name}: </span>
                      )}
                      {event.description}
                      {times > 1 && <span className="font-semibold text-primary"> ×{times}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </section>}
            {isMaster && (
              <div className="flex items-center gap-2 text-sm">
                <span className="label-caps">Dano/cura:</span>
                <Button
                  size="icon"
                  variant="outline"
                  className="size-7"
                  onClick={() => setHpDelta((d) => Math.max(1, d - 1))}
                >
                  <Minus />
                </Button>
                <span className="w-6 text-center font-bold">{hpDelta}</span>
                <Button
                  size="icon"
                  variant="outline"
                  className="size-7"
                  onClick={() => setHpDelta((d) => d + 1)}
                >
                  <Plus />
                </Button>
              </div>
            )}
            {order.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {isMaster ? "Nenhum combatente em cena." : "Ninguém em cena ainda."}
              </p>
            )}
            {state.active &&
              order.some((x) => x.id === state.current_combatant_id && !visibleToMe(x)) && (
                <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                  Algo se move na névoa…
                </p>
              )}
            {queue
              // A contagem pula quem está na névoa, para o número não entregar que há alguém ali.
              .map((x, i, seen) => ({
                x,
                i: seen[0]?.id === state.current_combatant_id ? i : i + 1,
              }))
              .map(({ x, i }) => {
                const acting = state.active && x.id === state.current_combatant_id;
                const order = state.active
                  ? i === 0
                    ? "Agindo agora"
                    : i === 1
                      ? "Próximo"
                      : `${i + 1}º na fila`
                  : "";
                const ownCard = x.kind === "character" && !!myId && x.character_id === myId;
                if (!ownCard && !acting && !openCards.includes(x.id))
                  return (
                    <button
                      key={x.id}
                      type="button"
                      aria-expanded={false}
                      onClick={() => setOpenCards((ids) => [...ids, x.id])}
                      className={cn(
                        "flex min-h-14 w-full items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-left hover:border-primary",
                        x.hp_current <= 0 && "opacity-60",
                      )}
                    >
                      <Avatar
                        src={avatarOf(x)}
                        name={x.name}
                        tone={x.kind === "monster" ? "monster" : "player"}
                        className="size-9"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">
                          {x.name} {shownConditions(x).map(conditionEmoji).join("")}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {[order, downedOf(x) && downedText(downedOf(x)!, clock)]
                            .filter(Boolean)
                            .join(" · ") || (knowsNumbers(x) ? `Def ${x.defense}` : "")}
                        </span>
                        <SideTag side={openSide(monsterOf(x))} className="text-xs" />
                      </span>
                      <span className="text-sm font-bold tabular-nums">
                        {knowsNumbers(x)
                          ? `${x.hp_current}/${x.hp_max}`
                          : hpState(x.hp_current, x.hp_max)}
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  );
                const attackPenalty = attackConditionPenalty(x.conditions) + penaltiesOf(x).attack;
                const defensePenalty =
                  defenseConditionPenalty(x.conditions) + penaltiesOf(x).defense;
                return (
              <div
                key={x.id}
                className={cn(
                  "rounded-lg border border-border bg-card p-3",
                  x.id === state.current_combatant_id && "border-primary ring-2 ring-primary",
                  x.hp_current <= 0 && "opacity-50",
                )}
              >
                <div className="flex items-center gap-2">
                  <Avatar
                    src={avatarOf(x)}
                    name={x.name}
                    tone={x.kind === "monster" ? "monster" : "player"}
                    className="size-10"
                  />
                  <div className="min-w-0 flex-1">
                    {order && (
                      <p className="label-caps text-[10px] text-muted-foreground">{order}</p>
                    )}
                    <p className="truncate font-bold">
                      {x.name}{" "}
                      {shownConditions(x).map((cd) => (
                        <span
                          key={cd}
                          title={CONDITION_TEXT[cd] ? `${cd}: ${CONDITION_TEXT[cd]}` : cd}
                        >
                          {conditionEmoji(cd)}
                        </span>
                      ))}
                      {x.kind === "character" &&
                        group.characters.find((character) => character.id === x.character_id)
                          ?.energia_atual === 0 && (
                          <span title="Exausto: −2 em testes e −1 quadrado de movimento">⚡</span>
                        )}
                      {x.defending && (
                        <span title={`Defendendo: +${DEFEND_BONUS} em defesa e esquiva`}>🛡️</span>
                      )}
                    </p>
                    {(() => {
                      const downed = downedOf(x);
                      if (!downed) return null;
                      return (
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-destructive">
                          {downedText(downed, clock)}
                          {isMaster && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void (downed.dead
                                  ? bringBack(x)
                                  : raiseFallen(x, downed, 1).catch((error: Error) =>
                                      toast.error(`Não foi possível levantar: ${error.message}`),
                                    ))
                              }
                            >
                              {downed.dead ? "Trazer de volta" : "Levantar com sequela"}
                            </Button>
                          )}
                        </p>
                      );
                    })()}
                    {knowsNumbers(x) && (
                      <p className="text-xs text-muted-foreground">
                        Inic. {x.initiative ?? "—"} · Def {x.defense}
                        {x.defending && ` (+${DEFEND_BONUS})`}
                        {defensePenalty !== 0 && ` (${signedLoss(defensePenalty)})`}
                        {" · "}Atq +{x.attack_bonus}
                        {attackPenalty !== 0 && ` (${signedLoss(attackPenalty)})`}
                      </p>
                    )}
                    {(!isMaster || isDominated(x)) && x.controller_id && (
                      <p className="text-xs font-semibold text-success">
                        {isDominated(x)
                          ? `Dominado por ${nameOf(x.controller_id) ?? "outro jogador"} até o fim ${acting ? "deste" : "do próximo"} turno`
                          : x.controller_id === myId
                          ? "Aliado sob comando"
                          : `Aliado de ${nameOf(x.controller_id) ?? "outro jogador"}`}
                      </p>
                    )}
                    {renderWounds(x)}
                    {renderCustomConditions(x)}
                  </div>
                  {isMaster && (
                    <>
                      <AttackDialog
                        attackerName={x.name}
                        options={attackOptionsOf(x)}
                        targets={attackTargetsOf(x)}
                        canIgnoreRange={isMaster}
                        disabledReason={attackBlockedReason(x)}
                        penaltyOf={(option, distance) => attackPenaltyOf(x, option, distance)}
                        getSkillValue={(skillKey) =>
                          x.character_id
                            ? skillValueFor(group, x.character_id, skillKey)
                            : x.attack_bonus
                        }
                        onAttack={(option, targetId, bodyTarget) =>
                          resolveAttack(x, option, targetId, bodyTarget)
                        }
                        onDefend={() => defend(x)}
                      />
                    </>
                  )}
                  {!ownCard && !acting && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-9"
                      aria-label={`Recolher ${x.name}`}
                      onClick={() => setOpenCards((ids) => ids.filter((id) => id !== x.id))}
                    >
                      <ChevronDown className="rotate-180" />
                    </Button>
                  )}
                </div>
                <SideTag side={openSide(monsterOf(x))} className="mt-1" />
                {/* PV e condições à mão: só o mestre. Jogador só vê; o PV muda pelos ataques e esquivas. */}
                {!isMaster ? (
                  <div className="mt-2 flex items-center gap-2">
                    {knowsNumbers(x) ? (
                      <>
                        <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                          <div
                            className="h-full bg-destructive"
                            style={{ width: `${(x.hp_current / Math.max(1, x.hp_max)) * 100}%` }}
                          />
                        </div>
                        <span className="w-14 text-right text-sm font-bold">
                          {x.hp_current}/{x.hp_max}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm font-semibold text-muted-foreground">
                        {hpState(x.hp_current, x.hp_max)}
                      </span>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7"
                        onClick={() =>
                          c.update.mutate([
                            {
                              id: x.id,
                              patch: { hp_current: changeHp(x.hp_current, -hpDelta, x.hp_max) },
                            },
                          ])
                        }
                      >
                        −{hpDelta}
                      </Button>
                      <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                        <div
                          className="h-full bg-destructive"
                          style={{ width: `${(x.hp_current / Math.max(1, x.hp_max)) * 100}%` }}
                        />
                      </div>
                      <span className="w-14 text-right text-sm font-bold">
                        {x.hp_current}/{x.hp_max}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7"
                        onClick={() =>
                          c.update.mutate([
                            {
                              id: x.id,
                              patch: { hp_current: changeHp(x.hp_current, hpDelta, x.hp_max) },
                            },
                          ])
                        }
                      >
                        +{hpDelta}
                      </Button>
                    </div>
                    <details className="mt-2 rounded-md border border-border/60">
                      <summary className="flex min-h-10 cursor-pointer items-center gap-2 px-3 text-sm font-semibold">
                        <Ellipsis className="size-4 text-primary" /> Mais
                      </summary>
                      <div className="space-y-3 border-t border-border/60 p-3">
                    <div className="mt-2 flex flex-wrap gap-1">
                      {CONDITIONS.map((cond) => {
                        const on = x.conditions.includes(cond);
                        return (
                          <button
                            key={cond}
                            title={CONDITION_TEXT[cond]}
                            type="button"
                            // Aliado já não pode ser dominado; marcado, pareceria dominado.
                            disabled={cond === SHUT_MIND && !!x.controller_id}
                            onClick={() =>
                              c.update.mutate([
                                {
                                  id: x.id,
                                  patch: {
                                    conditions: on
                                      ? x.conditions.filter((k) => k !== cond)
                                      : [...x.conditions, cond],
                                    controller_id: x.controller_id ?? null,
                                  },
                                },
                              ])
                            }
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[11px] disabled:opacity-40",
                              on
                                ? "border-destructive bg-destructive/20 text-destructive"
                                : "border-border text-muted-foreground",
                            )}
                          >
                            {conditionEmoji(cond)} {cond}
                          </button>
                        );
                      })}
                    </div>
                        {x.kind === "monster" && (
                        <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          Quem controla
                          <select
                            className="h-7 min-w-0 flex-1 rounded-sm border border-border bg-background px-1 text-foreground"
                            value={x.controller_id ?? ""}
                            onChange={(e) => {
                              const controller_id = e.target.value || null;
                              // Entregue ao dono, passa a lutar com a força de companheiro.
                              const owner = companionOwner({ ...x, controller_id, conditions: [] }, group.characters);
                              const limits =
                                owner &&
                                companionStats(
                                  { hp_max: x.hp_max ?? 1, defense: x.defense ?? 10, attack_bonus: x.attack_bonus },
                                  companionLevel(owner),
                                );
                              if (
                                limits &&
                                limits.hp < (x.hp_max ?? 0) &&
                                !confirm(
                                  `${x.name} passa a lutar como companheiro: a vida máxima cai de ${x.hp_max} para ${limits.hp} e não volta sozinha. Continuar?`,
                                )
                              )
                                return;
                              c.update.mutate([
                                {
                                  id: x.id,
                                  patch: {
                                    controller_id,
                                    // Escolha do mestre vale mais que o domínio passageiro.
                                    conditions: x.conditions.filter(
                                      (k) => k !== DOMINATED && (k !== SHUT_MIND || !controller_id),
                                    ),
                                    ...(limits
                                      ? {
                                          hp_max: limits.hp,
                                          hp_current: Math.min(x.hp_current, limits.hp),
                                          defense: limits.defense,
                                          attack_bonus: limits.attack,
                                        }
                                      : {}),
                                  },
                                },
                              ]);
                            }}
                          >
                            <option value="">Mestre</option>
                            {group.characters.map((entry) => (
                              <option key={entry.id} value={entry.id}>
                                {entry.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        )}
                        <div className="flex flex-wrap gap-2">
                          {x.kind === "monster" && "revealed" in x && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-pressed={x.revealed}
                              onClick={() =>
                                c.update.mutate([{ id: x.id, patch: { revealed: !x.revealed } }])
                              }
                            >
                              {x.revealed ? <EyeOff /> : <Eye />}
                              {x.revealed ? "Esconder números" : "Revelar números"}
                            </Button>
                          )}
                      {x.kind === "character" && x.character_id && (
                        <>
                          <IntimidateDialog
                            attackerName={x.name}
                            targets={intimidationTargetsOf(x)}
                            disabled={!!attackBlockedReason(x)}
                            onIntimidate={(targetId) => resolveIntimidation(x, targetId)}
                            trigger={
                              <Button size="sm" variant="outline" disabled={!!attackBlockedReason(x)}>
                                Intimidar
                              </Button>
                            }
                          />
                          <ConvinceDialog
                            attackerName={x.name}
                            targets={intimidationTargetsOf(x)}
                            disabled={!!attackBlockedReason(x)}
                            onConvince={(targetId) => resolveConvince(x, targetId)}
                            trigger={
                              <Button size="sm" variant="outline" disabled={!!attackBlockedReason(x)}>
                                Convencer
                              </Button>
                            }
                          />
                        </>
                      )}
                    {isMaster && x.kind === "monster" && hasLoot(x) && (
                      <NpcLootDialog
                        name={x.name}
                        entries={lootOf(x, npcSheetOf(x))}
                        deliverable={deliverable}
                        characters={group.characters}
                        onMap={x.pos_x != null && x.pos_y != null}
                        keeps={!!companionOwner(x, group.characters)}
                        change={(fn) =>
                          changeLoot(x.id, npcSheetOf(x), fn).finally(() =>
                            qc.invalidateQueries({ queryKey: ["combat"] }),
                          )
                        }
                        onGive={(entry, characterId) => giveLoot(x, entry, characterId)}
                        onDrop={(entries) => dropLoot(x, entries)}
                      />
                    )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              const warning = lootWarning([x]) + fallenWarning([x]);
                              if (!warning || confirm(`Tirar ${x.name} da cena?${warning}`))
                                c.remove.mutate(x.id);
                            }}
                          >
                            <Trash2 /> Tirar da cena
                          </Button>
                        </div>
                {/* Para o jogador, energia e ações ficam na faixa e nos botões da tela Agir. */}
                {isMaster &&
                  x.kind === "character" &&
                  x.character_id &&
                  (() => {
                    const character = group.characters.find((entry) => entry.id === x.character_id);
                    if (!character) return null;
                    const maximum = maxEnergy(character.id);
                    const current = Math.min(maximum, character.energia_atual);
                    const consumables = group.backpack.filter(
                      (item) =>
                        item.character_id === character.id &&
                        item.category === "consumable" &&
                        item.quantity > 0,
                    );
                    return (
                      <div className="mt-2 space-y-2 rounded border border-sky-400/30 bg-sky-950/10 p-2">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="w-16 text-xs font-bold uppercase text-sky-300">
                            Energia
                          </span>
                          <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                            <div
                              className="h-full bg-sky-400"
                              style={{ width: `${(current / maximum) * 100}%` }}
                            />
                          </div>
                          <span className="w-16 text-right font-bold text-sky-200">
                            {current}/{maximum}
                          </span>
                        </div>
                        {mine(x) && (
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 border-sky-400/30 text-xs"
                              disabled={!!attackBlockedReason(x)}
                              onClick={() => void recoverBreath(x)}
                            >
                              Recuperar Fôlego (+{3 + energyValue(character.id, "vigor")})
                            </Button>
                            {consumables.map((item) => (
                              <Button
                                key={item.id}
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                disabled={!!attackBlockedReason(x)}
                                onClick={() => void consumeItemInCombat(x, item)}
                              >
                                Usar {item.name} ×{item.quantity}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                {isMaster && (
                  <PositionEditor
                    key={`${x.pos_x ?? "none"}-${x.pos_y ?? "none"}`}
                    x={x.pos_x}
                    y={x.pos_y}
                    cols={map.cols}
                    rows={map.rows}
                    onSave={(posX, posY) => moveCombatant(x.id, posX, posY)}
                  />
                )}
                      </div>
                    </details>
                  </>
                )}
              </div>
                );
              })}
            {me && (
              <details className="rounded-lg border border-border bg-card px-3">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
                  Corpo e vozes da mente
                </summary>
                <div className="space-y-3 pb-3">
                  <BodyMap characterId={me.id} body={myBodyParts} compact readOnly />
                  <AskSkillVoicePanel character={me} group={group} />
                </div>
              </details>
            )}
          </aside>
        <Dialog open={disturbingPresenceOpen} onOpenChange={setDisturbingPresenceOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Presença Perturbadora</DialogTitle>
              <DialogDescription>
                Teste para todos os jogadores com o Combate aberto. Falha em cena: Abalado e −1 de
                sanidade.
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-2">
              {DIFFICULTIES.filter((d) => d.value >= 8 && d.value <= 13).map((d) => (
                <Button
                  key={d.value}
                  type="button"
                  variant="outline"
                  onClick={() => void fireDisturbingPresence(d.value)}
                >
                  {d.name} ({d.value})
                </Button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
        <Dialog
          open={Boolean(presencePrompt)}
          onOpenChange={(open) => {
            if (!open) setPresencePrompt(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Presença Perturbadora</DialogTitle>
              <DialogDescription>
                Teste de Vigor ou Compostura contra CD{" "}
                {applyMasterDifficulty(
                  presencePrompt?.dc ?? null,
                  appSettings?.difficulty_modifiers,
                  myId,
                  presenceSkill,
                ).difficulty}
                .
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-2">
              {(["vigor", "compostura"] as const).map((skill) => (
                <Button
                  key={skill}
                  type="button"
                  variant={presenceSkill === skill ? "default" : "outline"}
                  onClick={() => setPresenceSkill(skill)}
                >
                  {skill === "vigor" ? "Vigor" : "Compostura"}
                  {myId && ` (+${skillValueFor(group, myId, skill)})`}
                </Button>
              ))}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPresencePrompt(null)}>
                Ignorar
              </Button>
              <Button type="button" onClick={() => void respondToPresencePrompt()}>
                <Dices className="mr-1 size-4" /> Rolar teste
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {customConditionModal && (
          <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="custom-condition-title"
              className="w-full max-w-sm space-y-4 rounded-xl border border-amber-400/40 bg-card p-5 shadow-paint"
            >
              <div>
                <p className="label-caps text-amber-300">Post-it no avatar</p>
                <h2
                  id="custom-condition-title"
                  className="font-display text-2xl font-bold uppercase"
                >
                  Adicionar Condição
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Nova condição de {customConditionModal.name}.
                </p>
              </div>
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void addCustomCondition(customConditionModal.combatantId, newConditionText);
                }}
              >
                <input
                  autoFocus
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  value={newConditionText}
                  onChange={(event) => setNewConditionText(event.target.value)}
                  placeholder="Ex.: Braço Quebrado -2"
                  aria-label="Texto da condição"
                  maxLength={120}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCustomConditionModal(null)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" variant="paint" disabled={!newConditionText.trim()}>
                    Adicionar
                  </Button>
                </div>
              </form>
            </section>
          </div>
        )}
        {reaction &&
          (() => {
            const defender = combat.combatants.find((x) => x.id === reaction.defenderId);
            const foe = combat.combatants.find((x) => x.id === reaction.attackerId);
            if (!defender || !foe || !mine(defender)) return null;
            const dist = distanceBetween(defender, foe);
            const options = attackOptionsOf(defender).filter(
              (o) => o.reach !== "area" && (dist === null || dist <= o.range),
            );
            const retreat =
              defender.pos_x != null && defender.pos_y != null && foe.pos_x != null && foe.pos_y != null
                ? (() => {
                  const occ = occupied();
                  for (const mapItem of solidItems) occ.add(cellKey(mapItem.x, mapItem.y));
                  return intimidationRetreatCell(
                    { x: foe.pos_x, y: foe.pos_y },
                    { x: defender.pos_x, y: defender.pos_y },
                    map.cols,
                    map.rows,
                    terrain,
                    occ,
                  );
                })()
                : null;
            return (
              <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4" role="presentation">
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="reaction-title"
                  className="w-full max-w-sm space-y-3 rounded-xl border border-primary/50 bg-card p-5 shadow-paint"
                >
                  <p className="label-caps text-primary">Reação</p>
                  <h2 id="reaction-title" className="font-display text-2xl font-bold uppercase">
                    {defender.name} desviou!
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Reação contra {foe.name}: contra-atacar ou recuar 1 casa.
                  </p>
                  <div className="space-y-2">
                    {options.map((o) => (
                      <Button
                        key={o.id}
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => {
                          setReaction(null);
                          void resolveAttack(defender, o, foe.id, "general", false, false, false);
                        }}
                      >
                        Contra-atacar: {o.name}
                      </Button>
                    ))}
                    {options.length === 0 && (
                      <p className="text-xs text-muted-foreground">Nenhum ataque alcança {foe.name}.</p>
                    )}
                    <Button
                      variant="outline"
                      className="w-full justify-start"
                      disabled={!retreat}
                      onClick={() => {
                        if (!retreat) return;
                        setReaction(null);
                        c.update.mutate([
                          { id: defender.id, patch: { pos_x: retreat.x, pos_y: retreat.y } },
                        ]);
                        toast(`${defender.name} recuou 1 casa.`);
                      }}
                    >
                      Recuar 1 casa{retreat ? "" : " (sem espaço)"}
                    </Button>
                    <Button variant="ghost" className="w-full" onClick={() => setReaction(null)}>
                      Não reagir
                    </Button>
                  </div>
                </section>
              </div>
            );
          })()}
        {turnEffect && (
          <div
            className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4"
            role="presentation"
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="turn-effect-title"
              className="w-full max-w-sm space-y-4 rounded-xl border border-destructive/50 bg-card p-5 shadow-paint"
            >
              <div>
                <p className="label-caps text-destructive">Início do turno</p>
                <h2 id="turn-effect-title" className="font-display text-2xl font-bold uppercase">
                  Dano de condição: {turnEffect.name}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {turnEffect.conditions.join(" + ")} ·{" "}
                  {turnEffect.damageRolls.map((roll) => `1d6 (${roll})`).join(" + ")}
                </p>
                <p className="mt-2 font-bold">
                  Aplicar {turnEffect.damageRolls.reduce((sum, roll) => sum + roll, 0)} de dano?
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setTurnEffect(null)}>
                  Ignorar
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    const combatant = combat.combatants.find(
                      (item) => item.id === turnEffect.combatantId,
                    );
                    if (combatant) {
                      const damage = turnEffect.damageRolls.reduce((sum, roll) => sum + roll, 0);
                      c.update.mutate([
                        {
                          id: combatant.id,
                          patch: {
                            hp_current: changeHp(combatant.hp_current, -damage, combatant.hp_max),
                          },
                        },
                      ]);
                    }
                    setTurnEffect(null);
                  }}
                >
                  Aplicar dano
                </Button>
              </div>
            </section>
          </div>
        )}
        <MapItemDialog
          item={mapItemsWithIcons.find((x) => x.id === inspected?.itemId) ?? null}
          catalog={catalogItems.find(
            (c) => c.id === mapItems.find((x) => x.id === inspected?.itemId)?.catalog_item_id,
          )}
          character={me}
          onPick={inspected?.pick ?? null}
          onGoNear={inspected?.goNear ?? null}
          onClose={() => setInspected(null)}
        />
        {(() => {
          const chest = chestView ? (mapItemsWithIcons.find((x) => x.id === chestView.itemId) ?? null) : null;
          const tokenCharacterId =
            combat.combatants.find((x) => x.id === chestView?.tokenId)?.character_id ?? null;
          const takers = group.characters
            .filter((ch) => ch.id === tokenCharacterId)
            .map((ch) => ({ id: ch.id, name: ch.name }));
          return (
            <ChestDialog
              key={chestView?.itemId ?? "none"}
              chest={chest}
              entries={chest ? parseChestItems(chest.chest_items) : []}
              open={!!chest}
              onOpenChange={(open) => !open && setChestView(null)}
              isMaster={isMaster}
              catalogItems={catalogItems}
              deliverable={deliverable}
              takers={takers}
              onTake={async (entries, characterId) => {
                if (chest) await takeFromChest(chest.id, entries, characterId);
              }}
              onAdd={(catalogItemId) => chest && void addToChest(chest.id, catalogItemId)}
              onRemove={(uid) =>
                chest &&
                void changeChest(chest.id, (list) => removeChestEntry(list, uid)).catch((error: Error) => toast.error(error.message))
              }
              onUpdate={async (patch) => {
                if (!chest) return;
                const { error } = await supabase
                  .from("battle_map_items")
                  .update(patch)
                  .eq("id", chest.id);
                if (error) toast.error(`Não foi possível salvar o baú: ${error.message}`);
                void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
              }}
              onDelete={async () => {
                if (!chest) return;
                const { error } = await supabase.from("battle_map_items").delete().eq("id", chest.id);
                if (error) toast.error(`Não foi possível remover o baú: ${error.message}`);
                setChestView(null);
                void qc.invalidateQueries({ queryKey: ["battle_map_items"] });
              }}
            />
          );
        })()}
      </div>
    </div>
      );
}

      function AskSkillVoicePanel({
        character,
        group,
}: {
        character: Character;
      group: CombatGroupData;
}) {
  const [selectedSkillKey, setSelectedSkillKey] = useState<string>("percepcao");
        const [question, setQuestion] = useState("");
        const [isConsulting, setIsConsulting] = useState(false);

        const selectedSkillDef = useMemo(
    () => ALL_SKILLS.find((s) => s.key === selectedSkillKey) ?? ALL_SKILLS[0]!,
        [selectedSkillKey],
        );

  const totalSkillBonus = useMemo(() => {
    return skillValueFor(group, character.id, selectedSkillKey);
  }, [group, character.id, selectedSkillKey]);

        const theme = ATTRIBUTE_THEME[selectedSkillDef.attribute as AttributeKey];

  const handleConsult = async () => {
    if (isConsulting) return;
        setIsConsulting(true);

        const dice1 = Math.floor(Math.random() * 6) + 1;
        const dice2 = Math.floor(Math.random() * 6) + 1;
        const total = dice1 + dice2 + totalSkillBonus;

        let outcome = "Sucesso";
        if (dice1 === 6 && dice2 === 6) outcome = "Sucesso Crítico!";
        else if (dice1 === 1 && dice2 === 1) outcome = "Falha Crítica!";
        else if (total < 10) outcome = "Incerteza / Dificuldade";

        const promptText = question.trim() || "O que esta voz revela sobre a situação?";

        try {
      const channel = supabase.channel("game-voices-gm");
        await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error("Tempo esgotado ao conectar ao canal de vozes."));
        }, 5000);

        channel.subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            clearTimeout(timeout);
          try {
              const res = await channel.send({
            type: "broadcast",
          event: "VOICE_CONSULT",
          payload: {
            characterId: character.id,
          characterName: character.name,
          skillKey: selectedSkillDef.key,
          skillLabel: selectedSkillDef.name,
          attributeName: selectedSkillDef.attributeName,
          question: promptText,
          dice: [dice1, dice2],
          modifier: totalSkillBonus,
          total,
          outcome,
                },
              });
          if (res !== "ok") {
                throw new Error(`Realtime respondeu status ${res}`);
              }
          resolve();
            } catch (err) {
            reject(err);
            }
          }
        });
      });

          toast.success(
          `🧠 ${selectedSkillDef.name} foi consultada (${dice1}+${dice2}+${totalSkillBonus} = ${total} • ${outcome}). A resposta vem das profundezas…`,
          {duration: 6000 },
          );
          setQuestion("");
    } catch (error) {
            toast.error(
              `Falha ao consultar voz: ${error instanceof Error ? error.message : "Erro desconhecido"}`,
            );
    } finally {
            setIsConsulting(false);
    }
  };

          return (
          <div className="space-y-2 rounded border border-border bg-muted/20 p-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 label-caps text-primary">
                <MessageSquareQuote className="size-3.5" /> Monólogo da mente
              </h3>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                  theme.border,
                  theme.text,
                )}
              >
                {selectedSkillDef.attributeName} +{totalSkillBonus}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground leading-tight">
              Cada perícia tem uma voz. Algumas mentem.
            </p>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                Voz interior
              </label>
              <select
                value={selectedSkillKey}
                onChange={(e) => setSelectedSkillKey(e.target.value)}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs font-medium"
              >
                {ALL_SKILLS.map((sk) => {
                  const b = skillValueFor(group, character.id, sk.key);
                  return (
                    <option key={sk.key} value={sk.key}>
                      [{sk.attributeName.slice(0, 3).toUpperCase()}] {sk.name} (Bônus: +{b})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                Dúvida / Contexto para a Voz
              </label>
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ex: O que tem de estranho nessa sala? Ou o que aquele inimigo esconde?"
                className="h-8 text-xs italic"
                disabled={isConsulting}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleConsult();
                  }
                }}
              />
            </div>

            <Button
              type="button"
              size="sm"
              variant="paint"
              className="w-full gap-1.5 text-xs font-semibold"
              disabled={isConsulting}
              onClick={() => void handleConsult()}
            >
              <Sparkles className="size-3.5" />
              {isConsulting ? "Consultando a mente..." : `Consultar Voz de ${selectedSkillDef.name} (2d6 + ${totalSkillBonus})`}
            </Button>
          </div>
          );
}

          function PositionEditor({
            x,
            y,
            cols,
            rows,
            onSave,
}: {
            x: number | null;
          y: number | null;
          cols: number;
          rows: number;
  onSave: (x: number, y: number) => void;
}) {
  const [coordinates, setCoordinates] = useState({x: x ?? 0, y: y ?? 0 });
          return (
          <form
            className="mt-2 flex items-center gap-2 text-xs"
            onSubmit={(event) => {
              event.preventDefault();
              const nextX = Math.max(0, Math.min(cols - 1, coordinates.x));
              const nextY = Math.max(0, Math.min(rows - 1, coordinates.y));
              setCoordinates({ x: nextX, y: nextY });
              onSave(nextX, nextY);
            }}
          >
            <span className="label-caps text-muted-foreground">Grid X/Y</span>
            <input
              aria-label="Coordenada X do token"
              className="h-7 w-14 rounded border border-border bg-background px-1 text-center"
              type="number"
              min={0}
              max={cols - 1}
              value={coordinates.x}
              onChange={(event) =>
                setCoordinates((current) => ({ ...current, x: Number(event.target.value) || 0 }))
              }
            />
            <input
              aria-label="Coordenada Y do token"
              className="h-7 w-14 rounded border border-border bg-background px-1 text-center"
              type="number"
              min={0}
              max={rows - 1}
              value={coordinates.y}
              onChange={(event) =>
                setCoordinates((current) => ({ ...current, y: Number(event.target.value) || 0 }))
              }
            />
            <Button type="submit" size="sm" variant="outline" className="h-7">
              Posicionar
            </Button>
          </form>
          );
}
