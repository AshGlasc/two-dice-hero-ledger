import { BaseButton } from "@/components/rpg/BaseDialog";
import { InventorySpace } from "@/components/rpg/InventorySpace";
import { ItemArt } from "@/components/rpg/ItemArt";
import { assertRoom, overLimit } from "@/lib/inventory";
import { ItemLore } from "@/components/rpg/ItemLore";
import { loreBlocksUse, loreState } from "@/lib/item-lore";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Backpack,
  ChevronRight,
  Dices,
  FileText,
  FlaskConical,
  HeartPulse,
  Package,
  Plus,
  Send,
  Shield,
  Sparkles,
  Sprout,
  Trash2,
  Utensils,
  Wrench,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DocumentDialog } from "@/components/rpg/ItemDocument";
import { InlineField } from "@/components/rpg/InlineField";
import { Stepper } from "@/components/rpg/Stepper";
import { EmptyState } from "@/components/rpg/WeaponsSection";
import { useSheetChange } from "@/hooks/use-sheet-change";
import { CULTIVATE_ENERGY, canCultivate, cultivate, cultivateBlock } from "@/lib/cultivate";
import { talentLevel } from "@/lib/talents";
import { InstallModDialog } from "@/components/rpg/WeaponMods";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { useSheetMutations } from "@/hooks/use-sheet-mutations";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  catalogQuery,
  charactersQuery,
  combatQuery,
  sheetQueryKey,
  type BackpackItem,
  type CharacterSheet,
} from "@/lib/rpg-queries";
import { isUsable, onlyHelpsInScene, usableText } from "@/lib/act";
import { cn } from "@/lib/utils";
import { ALL_SKILLS, BODY_PARTS, roll2d6 } from "@/lib/skills";
import { useBodyPart } from "@/hooks/use-body-part";
import { skillValueFor } from "@/lib/combat";
import { characterWounds, worstWound, woundName } from "@/lib/wounds";
import { appSettingsQuery, applyMasterDifficulty } from "@/lib/difficulty";
import { logRolls } from "@/lib/roll-log";
import { modByKey } from "@/lib/weapon-mods";
import {
  analysisText,
  ANALYZE_DIFFICULTY,
  ANALYZE_SKILLS,
  canAnalyze,
  fungalEffectOf,
  fungalWasteText,
  FUNGUS_FREE_ANALYZE,
  isFungusFree,
  itemReacts,
} from "@/lib/infection";
import { applyFungalItem } from "@/lib/infection-actions";
import { feedCharacter, refundUnit, spendUnit } from "@/lib/spend-item";
import { survivalEffectOf } from "@/lib/survival";

type Mutations = ReturnType<typeof useSheetMutations>;

export function BackpackSection({
  sheet,
  mutations,
}: {
  sheet: CharacterSheet;
  mutations: Mutations;
}) {
  const { isMaster } = useMasterAuth();
  const { data: appSettings } = useQuery(appSettingsQuery);
  const qc = useQueryClient();
  const { data: characters } = useQuery(charactersQuery);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [survivalTag, setSurvivalTag] = useState("");

  // Modais de Sobrevivência
  const [improviseItem, setImproviseItem] = useState<BackpackItem | null>(null);
  const [improviseSubskill, setImproviseSubskill] = useState<string>("tecnica");
  const [improviseDifficulty, setImproviseDifficulty] = useState<number>(14);

  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ItemKind | "all">("all");
  const [reading, setReading] = useState<BackpackItem | null>(null);
  const [modItem, setModItem] = useState<BackpackItem | null>(null);
  const [transferItem, setTransferItem] = useState<BackpackItem | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    mutations.addItem.mutate(
      {
        name: name.trim(),
        quantity,
        notes: notes.trim(),
        survival_tag: survivalTag,
      },
      {
        onSuccess: () => {
          setName("");
          setQuantity(1);
          setNotes("");
          setSurvivalTag("");
        },
      },
    );
  };

  /** Gasta 1 unidade; o efeito só vale se ela saiu mesmo da mochila. */
  const removeUnit = async (item: BackpackItem) => {
    try {
      const spent = await spendUnit(item);
      if (!spent) toast.error(`${item.name} mudou em outra tela. Conferir a quantidade.`);
      return spent;
    } catch (error) {
      toast.error(`Não foi possível usar o item: ${(error as Error).message}`);
      return false;
    } finally {
      void qc.invalidateQueries({ queryKey: ["sheet", sheet.character.id] });
      void qc.invalidateQueries({ queryKey: ["group"] });
    }
  };

  const updateSurvival = async (
    patch: { hunger_state?: string; thirst_state?: string },
    restoreEnergy = 0,
  ) => {
    const id = sheet.character.id;
    const vigorBonus = sheet.skills.find((skill) => skill.skill_key === "vigor")?.bonus ?? 0;
    const willBonus = sheet.skills.find((skill) => skill.skill_key === "vontade")?.bonus ?? 0;
    try {
      await feedCharacter(id, patch, restoreEnergy, { vigor: vigorBonus, will: willBonus });
      return true;
    } catch (error) {
      toast.error(`O item foi gasto, mas o efeito não entrou: ${(error as Error).message}`);
      return false;
    } finally {
      void qc.invalidateQueries({ queryKey: ["sheet", id] });
      void qc.invalidateQueries({ queryKey: ["characters"] });
      void qc.invalidateQueries({ queryKey: ["group"] });
    }
  };

  const bodyPart = useBodyPart();
  const wounds = characterWounds(sheet.body, sheet.character.id);

  /** Remédio, cápsula ou contaminação: o que o item faz com o fungo no corpo. */
  const touchFungus = async (it: BackpackItem) => {
    const text = await applyFungalItem(it, sheet.character.id);
    if (text === null && fungalEffectOf(it)) await refundUnit(it);
    void qc.invalidateQueries({ queryKey: ["sheet", sheet.character.id] });
    void qc.invalidateQueries({ queryKey: ["characters"] });
    void qc.invalidateQueries({ queryKey: ["group"] });
    void qc.invalidateQueries({ queryKey: combatQuery.queryKey });
    return text !== null || !fungalEffectOf(it);
  };

  const analyzing = useRef(false);
  /** Uma tentativa por item: a melhor entre as três perícias contra a dificuldade fixa. */
  const sheetChange = useSheetChange(sheet.character.id);
  const handleAnalyze = async (it: BackpackItem) => {
    if (analyzing.current) return;
    analyzing.current = true;
    try {
      const valueOf = (key: string) =>
        skillValueFor(
          {
            characters: [sheet.character],
            skills: sheet.skills,
            backpack: sheet.backpack,
            body: sheet.body,
          },
          sheet.character.id,
          key,
        );
      const key = [...ANALYZE_SKILLS].sort((a, b) => valueOf(b) - valueOf(a))[0]!;
      const test = applyMasterDifficulty(
        ANALYZE_DIFFICULTY,
        appSettings?.difficulty_modifiers,
        sheet.character.id,
        key,
      );
      const roll = roll2d6(
        valueOf(key) +
          talentLevel(sheet.character, "inspecionar") +
          (isFungusFree(sheet.character) ? FUNGUS_FREE_ANALYZE : 0),
        test.difficulty,
      );
      const found = roll.outcome === "success" || roll.outcome === "critical-success";
      const { data, error } = await supabase
        .from("backpack_items")
        .update({ analysis: found ? 2 : 1 })
        .eq("id", it.id)
        .eq("analysis", 0)
        .select("id");
      if (error) throw error;
      if (data.length === 0) {
        toast("Análise já feita em outra tela.");
        return;
      }
      void logRolls([
        {
          characterId: sheet.character.id,
          characterName: sheet.character.name,
          label: `Análise de ${it.name}: ${ALL_SKILLS.find((s) => s.key === key)!.name}`,
          result: roll,
          skillKey: key,
          ...(test.masterBonus !== 0 ? { masterBonus: test.masterBonus } : {}),
        },
      ]);
      const text = analysisText({ analysis: found ? 2 : 1, tainted: it.tainted });
      toast[found && it.tainted ? "warning" : "message"](`${it.name}: ${text.toLowerCase()}.`);
    } catch (error) {
      toast.error(`Não foi possível analisar: ${(error as Error).message}`);
    } finally {
      analyzing.current = false;
      void qc.invalidateQueries({ queryKey: ["sheet", sheet.character.id] });
      void qc.invalidateQueries({ queryKey: ["group"] });
    }
  };

  const handleConsume = async (it: BackpackItem) => {
    if (blocked(it)) return;
    const effect = survivalEffectOf(it);
    const isFood = effect === "Ração";
    const isWater = effect === "Hidratação";

    const energy = Math.max(0, it.restore_energy ?? 0);
    const energyText = energy > 0 ? ` +${energy} de energia.` : "";

    if (
      !isFood &&
      !isWater &&
      energy === 0 &&
      ((it.heal_hp ?? 0) > 0 || (it.temp_shield ?? 0) > 0)
    ) {
      // PV e escudo só existem no combate: aqui o item seria gasto à toa.
      toast(`${it.name}: uso pela tela Agir. Recupera PV, trata ferimentos ou dá escudo.`);
      return;
    }

    if (
      usableText(it) === "Só pela história" &&
      !confirm(`${it.name} não muda nada na ficha. Gastar 1 mesmo assim?`)
    )
      return;
    // Mordida recente só aparece na cena, ainda não na ficha.
    const scene = fungalEffectOf(it)
      ? await supabase.from("combatants").select("conditions").eq("character_id", it.character_id)
      : null;
    if (scene?.error) {
      toast.error(`Não foi possível usar o item: ${scene.error.message}`);
      return;
    }
    const waste = fungalWasteText(
      it,
      sheet.character,
      scene?.data.flatMap((x) => x.conditions),
    );
    if (waste) {
      toast(waste);
      return;
    }
    if (!(await removeUnit(it))) return;
    if (!(await touchFungus(it))) return;

    if (isFood) {
      if (!(await updateSurvival({ hunger_state: "satisfeito" }, energy))) return;
      toast.success(`${it.name} consumido. Fome saciada!${energyText}`);
    } else if (isWater) {
      if (!(await updateSurvival({ thirst_state: "satisfeito" }, energy))) return;
      toast.success(`${it.name} consumido. Sede saciada!${energyText}`);
    } else if (energy > 0) {
      if (!(await updateSurvival({}, energy))) return;
      toast.success(`${it.name} consumido.${energyText}`);
    } else {
      toast.success(`1 unidade de ${it.name} consumida.`);
    }

    // Kit que dá energia e cura também trata, como na tela Agir.
    const treated = (it.heal_hp ?? 0) > 0 ? worstWound(wounds) : null;
    if (treated) {
      const state = (wounds[treated] ?? 1) - 1;
      const part = BODY_PARTS.find((p) => p.key === treated)!.name;
      bodyPart.mutate([{ characterId: sheet.character.id, partKey: treated, state }], {
        onSuccess: () => toast.success(`Tratou: ${part} (${woundName(state)}).`),
      });
    }
  };

  const handleImproviseRoll = async () => {
    if (!improviseItem || blocked(improviseItem)) return;
    if (!itemReacts(improviseItem, sheet.character)) {
      toast(`Corpo sem fungo: ${improviseItem.name} não reage e continua na mochila.`);
      return;
    }
    const skill = ALL_SKILLS.find((s) => s.key === improviseSubskill);
    if (!skill) return;

    const mod = skillValueFor(
      {
        characters: [sheet.character],
        skills: sheet.skills,
        backpack: sheet.backpack,
        body: sheet.body,
      },
      sheet.character.id,
      skill.key,
    );
    const test = applyMasterDifficulty(
      improviseDifficulty,
      appSettings?.difficulty_modifiers,
      sheet.character.id,
      skill.key,
    );
    // Fecha antes de gastar: dois toques não gastam duas unidades.
    setImproviseItem(null);
    if (!(await removeUnit(improviseItem))) return;
    void touchFungus(improviseItem);
    const roll = roll2d6(mod, test.difficulty);

    void logRolls([
      {
        characterId: sheet.character.id,
        characterName: sheet.character.name,
        label: `Improviso com ${improviseItem.name}: ${skill.name} (Resultado: ${roll.total} vs CD ${roll.difficulty})`,
        result: roll,
        skillKey: skill.key,
        ...(test.masterBonus !== 0 ? { masterBonus: test.masterBonus } : {}),
      },
    ]);

    const outcomeLabel =
      roll.outcome === "critical-success"
        ? "Sucesso Crítico!"
        : roll.outcome === "success"
          ? "Sucesso!"
          : roll.outcome === "critical-failure"
            ? "Falha Crítica!"
            : "Falha!";

    toast(`Improviso com ${improviseItem.name}: ${skill.name}`, {
      description: `Resultado: ${roll.total} vs CD ${roll.difficulty} (${outcomeLabel})`,
    });
  };

  const handleTransferConfirm = async () => {
    if (!transferItem || !transferTargetId) return;
    const target = characters?.find((c) => c.id === transferTargetId);
    try {
      if (!isMaster) await assertRoom(transferTargetId, { name: transferItem.name });
      const { data: moved, error } = await supabase
        .from("backpack_items")
        .update({
          character_id: transferTargetId,
          equipped: false,
          // Para quem recebe é novidade: o arquivo abre sozinho.
          ...(transferItem.document_id ? { document_seen: false } : {}),
        })
        .eq("id", transferItem.id)
        .eq("character_id", sheet.character.id)
        .select("id");
      if (error) throw error;
      if (!moved.length) throw new Error("A mochila mudou em outra tela.");
      if (isMaster) {
        const warning = await overLimit(transferTargetId);
        if (warning) toast.warning(warning);
      }
      await qc.invalidateQueries({ queryKey: sheetQueryKey(sheet.character.id) });
      await qc.invalidateQueries({ queryKey: sheetQueryKey(transferTargetId) });
      toast.success(`${transferItem.name} entregue para ${target?.name ?? "o aliado"}!`);
      await qc.invalidateQueries({ queryKey: ["group"] });
    } catch (error) {
      const message = error instanceof Error ? error.message : "erro desconhecido";
      toast.error(`Não foi possível transferir o item: ${message}`);
    } finally {
      setTransferItem(null);
      setTransferTargetId("");
    }
  };

  const present = new Set(sheet.backpack.map(kindOf));
  const filters = [
    { key: "all" as const, label: "Tudo" },
    ...KINDS.filter((k) => present.has(k.key)),
  ];
  const shown = sheet.backpack.filter(
    (it) => filter === "all" || !present.has(filter) || kindOf(it) === filter,
  );
  const opened = sheet.backpack.find((it) => it.id === openId) ?? null;

  const totalItems = sheet.backpack.reduce((sum, it) => sum + it.quantity, 0);
  const otherCharacters = characters?.filter((c) => c.id !== sheet.character.id) ?? [];

  const { data: catalog = [], isPending: catalogPending } = useQuery(catalogQuery);
  const catalogOf = (it: BackpackItem) => catalog.find((c) => c.id === it.catalog_item_id);
  /** O jogador só vê o que o item faz depois de reconhecer; o mestre vê sempre. */
  const hidden = (it: BackpackItem) =>
    !isMaster && loreState(sheet.character, catalogOf(it)) !== "known";
  const blocked = (it: BackpackItem) =>
    !isMaster &&
    // Sem o catálogo ainda não dá para saber se o item é difícil.
    ((catalogPending && !!it.catalog_item_id) || loreBlocksUse(sheet.character, catalogOf(it)));

  const newItemForm = (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-lg border border-border bg-card p-5 shadow-paint md:grid-cols-[2fr_auto_2fr_1fr_auto] md:items-end"
    >
      <label className="space-y-1.5">
        <span className="label-caps text-muted-foreground">Novo item</span>
        <Input
          placeholder="Ex.: Isqueiro de prata"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </label>
      {isMaster && (
        <div className="space-y-1.5">
          <span className="label-caps text-muted-foreground">Qtd.</span>
          <Stepper
            label="quantidade"
            value={quantity}
            min={1}
            max={999}
            onChange={setQuantity}
            className="h-9"
          />
        </div>
      )}
      <label className="space-y-1.5">
        <span className="label-caps text-muted-foreground">Descrição</span>
        <Input placeholder="Descrição" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {isMaster && (
        <label className="space-y-1.5">
          <span className="label-caps text-muted-foreground">Sobrevivência</span>
          <select
            className="h-9 w-full rounded-md border border-border bg-card px-2 text-sm"
            value={survivalTag}
            onChange={(e) => setSurvivalTag(e.target.value)}
          >
            <option value="">Sem efeito</option>
            <option value="Ração">Ração</option>
            <option value="Hidratação">Hidratação</option>
          </select>
        </label>
      )}
      <Button type="submit" variant="paint" disabled={mutations.addItem.isPending}>
        <Plus /> Colocar
      </Button>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <InventorySpace sheet={sheet} />
        <BaseButton />
      </div>

      {/* Item novo só nasce pelas mãos do mestre. */}
      {isMaster && newItemForm}

      {sheet.backpack.length === 0 ? (
        <EmptyState icon={<Backpack />} text="A mochila está vazia." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-paint">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <span className="label-caps text-muted-foreground">Conteúdo</span>
            <span className="label-caps text-primary">{totalItems} itens</span>
          </div>
          {filters.length > 2 && sheet.backpack.length > 6 && (
            <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
              {filters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    "h-10 rounded-full border px-4 text-sm",
                    filter === f.key
                      ? "border-primary bg-primary/15 font-semibold text-primary"
                      : "border-border text-muted-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
          <ul className="divide-y divide-border">
            {shown.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  className="print-row flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted/40"
                  onClick={() => setOpenId(it.id)}
                >
                  <ItemIcon item={it} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">
                      {it.name}
                    </span>
                    <span className="line-clamp-1 text-sm text-muted-foreground">
                      {hidden(it) ? "Efeito desconhecido" : effectText(it) || it.notes}
                    </span>
                  </span>
                  {it.equipped && (
                    <span className="rounded-full border border-success/50 px-2 text-xs text-success">
                      Equipado
                    </span>
                  )}
                  {it.quantity > 1 && <span className="tabular font-bold">×{it.quantity}</span>}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* O item aberto: o que é, o que faz e o que dá para fazer com ele. */}
      <Dialog open={!!opened} onOpenChange={(open) => !open && setOpenId(null)}>
        {opened && (
          <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3 text-left">
                <ItemIcon item={opened} />
                <span className="min-w-0">
                  {opened.name}
                  {opened.quantity > 1 && ` ×${opened.quantity}`}
                </span>
              </DialogTitle>
              <DialogDescription className="whitespace-pre-wrap text-left text-base">
                {opened.notes || "Sem descrição."}
              </DialogDescription>
            </DialogHeader>
            {!hidden(opened) && effectText(opened) && (
              <p className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-semibold">
                {effectText(opened)}
              </p>
            )}
            <ItemLore item={catalogOf(opened)} characterId={sheet.character.id} />
            {analysisText(opened) && (
              <p
                className={cn(
                  "text-sm font-semibold",
                  opened.analysis === 2 && opened.tainted
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              >
                {analysisText(opened)}
              </p>
            )}
            <div className="grid gap-2">
              {opened.document_id && (
                <Button className="h-11" onClick={() => setReading(opened)}>
                  <FileText /> Abrir arquivo
                </Button>
              )}
              {!blocked(opened) && modByKey(opened.mod_key) && (
                <Button
                  className="h-11"
                  onClick={() => {
                    setOpenId(null);
                    setModItem(opened);
                  }}
                >
                  <Wrench /> Instalar numa arma
                </Button>
              )}
              {!sheet.character.died_at && !blocked(opened) && isUsable(opened) && onlyHelpsInScene(opened) && (
                <Button asChild className="h-11">
                  <Link to="/combate">
                    <HeartPulse /> Usar pela tela Agir
                  </Link>
                </Button>
              )}
              {sheet.character.died_at && isUsable(opened) && (
                <p className="text-sm text-muted-foreground">Mortos não usam itens.</p>
              )}
              {!sheet.character.died_at && !blocked(opened) && isUsable(opened) && !onlyHelpsInScene(opened) && (
                <Button
                  className="h-11"
                  onClick={() => {
                    setOpenId(null);
                    void handleConsume(opened);
                  }}
                >
                  <Utensils /> Usar
                </Button>
              )}
              {opened.armor_part && !itemReacts(opened, sheet.character) && (
                <p className="text-sm text-muted-foreground">
                  Corpo sem fungo: a peça não reage.
                </p>
              )}
              {opened.armor_part &&
                (opened.equipped || (!blocked(opened) && itemReacts(opened, sheet.character))) && (
                <Button
                  className="h-11"
                  variant={opened.equipped ? "outline" : "default"}
                  onClick={() =>
                    mutations.updateItem.mutate({ id: opened.id, equipped: !opened.equipped })
                  }
                >
                  <Shield /> {opened.equipped ? "Tirar do corpo" : "Equipar"}
                </Button>
              )}
              {canAnalyze(opened) && (
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => void handleAnalyze(opened)}
                >
                  <FlaskConical /> Analisar contaminação
                </Button>
              )}
              {canCultivate(opened, sheet.character) &&
                (cultivateBlock(opened, sheet.character) ? (
                  <p className="text-sm text-muted-foreground">
                    {cultivateBlock(opened, sheet.character)}
                  </p>
                ) : (
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={sheetChange.busy}
                    onClick={() =>
                      void sheetChange.change(
                        () => cultivate(opened.id, sheet.character.id),
                        (name) => `${name} brotou na mochila.`,
                      )
                    }
                  >
                    <Sprout /> Cultivar 1 unidade · {CULTIVATE_ENERGY} de energia
                  </Button>
                ))}
              {opened.equipped && (
                <p className="text-sm text-muted-foreground">Item equipado: a entrega exige tirar do corpo.</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {/* Arquivo é pista: improvisar gastaria o item da história. */}
                {!blocked(opened) && !opened.document_id && !sheet.character.died_at && (
                  <Button
                    variant="outline"
                    className="h-11"
                    onClick={() => {
                      setOpenId(null);
                      setImproviseItem(opened);
                    }}
                  >
                    <Sparkles /> Improvisar
                  </Button>
                )}
                {!opened.equipped && otherCharacters.length > 0 && (
                  <Button
                    variant="outline"
                    className="h-11"
                    onClick={() => {
                      setOpenId(null);
                      setTransferItem(opened);
                      setTransferTargetId(otherCharacters[0]?.id ?? "");
                    }}
                  >
                    <Send /> Entregar
                  </Button>
                )}
              </div>
            </div>
            <details className="border-t border-border pt-2">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-muted-foreground">
                {isMaster ? "Editar ou jogar fora" : "Jogar fora"}
              </summary>
              <div className="space-y-3 pt-1">
                {isMaster && !modByKey(opened.mod_key) && (
                  <label className="block space-y-1">
                    <span className="label-caps text-muted-foreground">Nome</span>
                    <InlineField
                      label="Nome do item"
                      value={opened.name}
                      required
                      onSave={(v) => {
                        mutations.updateItem.mutate({ id: opened.id, name: v });
                      }}
                      className="border-border"
                    />
                  </label>
                )}
                {isMaster && (
                  <label className="block space-y-1">
                    <span className="label-caps text-muted-foreground">Descrição</span>
                    <InlineField
                      multiline
                      label="Descrição do item"
                      value={opened.notes}
                      onSave={(v) => mutations.updateItem.mutate({ id: opened.id, notes: v })}
                      className="border-border"
                    />
                  </label>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="label-caps text-muted-foreground">Quantidade</span>
                  <Stepper
                    label={`quantidade de ${opened.name}`}
                    value={opened.quantity}
                    min={1}
                    // Só o mestre aumenta; o jogador pode largar parte.
                    max={isMaster ? 999 : opened.quantity}
                    onChange={(v) => mutations.updateItem.mutate({ id: opened.id, quantity: v })}
                  />
                </div>
                {isMaster && "tainted" in opened && (
                  <label className="flex min-h-9 items-center justify-between gap-2">
                    <span className="label-caps text-muted-foreground">Contaminado</span>
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={opened.tainted}
                      onChange={(e) =>
                        mutations.updateItem.mutate({
                          id: opened.id,
                          tainted: e.target.checked,
                          analysis: 0,
                        })
                      }
                    />
                  </label>
                )}
                {isMaster && !modByKey(opened.mod_key) && (
                  <label className="flex items-center justify-between gap-2">
                    <span className="label-caps text-muted-foreground">Sobrevivência</span>
                    <select
                      className="h-9 rounded-md border border-border bg-card px-2 text-sm"
                      value={opened.survival_tag ?? ""}
                      onChange={(e) =>
                        mutations.updateItem.mutate({ id: opened.id, survival_tag: e.target.value })
                      }
                      aria-label={`Efeito de sobrevivência de ${opened.name}`}
                    >
                      <option value="">Sem efeito</option>
                      <option value="Ração">Ração</option>
                      <option value="Hidratação">Hidratação</option>
                    </select>
                  </label>
                )}
                {isMaster && (
                  <ItemBonuses
                    item={opened}
                    onSave={(skill_bonuses) =>
                      mutations.updateItem.mutate({ id: opened.id, skill_bonuses })
                    }
                  />
                )}
                <Button
                  variant="ghost"
                  className="h-11 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    if (!confirm(`Jogar fora 1 ${opened.name}? Não dá para desfazer.`)) return;
                    void removeUnit(opened);
                  }}
                >
                  <Trash2 /> Jogar fora{opened.quantity > 1 ? " 1 unidade" : ""}
                </Button>
              </div>
            </details>
          </DialogContent>
        )}
      </Dialog>

      {reading && (
        <DocumentDialog
          title={reading.name}
          hint={reading.notes}
          documentId={reading.document_id}
          onClose={() => setReading(null)}
        />
      )}

      <InstallModDialog item={modItem} sheet={sheet} onClose={() => setModItem(null)} />

      {/* Modal de Improviso */}
      <Dialog open={!!improviseItem} onOpenChange={(open) => !open && setImproviseItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display uppercase tracking-wider">
              <Sparkles className="size-5 text-primary" /> Uso Criativo: {improviseItem?.name}
            </DialogTitle>
            <DialogDescription>
              Uso improvisado de {improviseItem?.name} na cena. Consome 1 unidade, mesmo em caso
              de falha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="label-caps text-muted-foreground">Perícia</label>
              <Select value={improviseSubskill} onValueChange={setImproviseSubskill}>
                <SelectTrigger className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tecnica">🔧 Técnica (Psique)</SelectItem>
                  <SelectItem value="ferramenta_fisica">🔨 Ferramenta Física (Físico)</SelectItem>
                  <SelectItem value="mao_leve">🤏 Mão Leve (Motor)</SelectItem>
                  <SelectItem value="enciclopedia">📚 Enciclopédia (Intelecto)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="label-caps text-muted-foreground">Dificuldade do Teste</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "Fácil", dc: 10 },
                  { label: "Médio", dc: 14 },
                  { label: "Difícil", dc: 18 },
                  { label: "Impossível", dc: 20 },
                ].map((d) => (
                  <button
                    key={d.dc}
                    type="button"
                    onClick={() => setImproviseDifficulty(d.dc)}
                    className={
                      improviseDifficulty === d.dc
                        ? "rounded border border-primary bg-primary/20 px-2 py-1.5 text-center font-bold text-primary transition-colors"
                        : "rounded border border-border bg-card px-2 py-1.5 text-center text-muted-foreground transition-colors hover:bg-muted"
                    }
                  >
                    <div className="text-xs">{d.label}</div>
                    <div className="text-lg font-bold">CD {d.dc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setImproviseItem(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="paint"
              onClick={() => void handleImproviseRoll()}
              className="h-11 gap-2"
            >
              <Dices className="size-4" /> Rolar 2d6 + Perícia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Entregar Item */}
      <Dialog open={!!transferItem} onOpenChange={(open) => !open && setTransferItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display uppercase tracking-wider">
              <Send className="size-5 text-primary" /> Entregar {transferItem?.name}
            </DialogTitle>
            <DialogDescription>
              {(transferItem?.quantity ?? 1) > 1
                ? `As ${transferItem?.quantity} unidades passam para outro personagem.`
                : "O item passa para outro personagem."}
            </DialogDescription>
          </DialogHeader>

          <div className="py-3">
            <label className="label-caps mb-1.5 block text-muted-foreground">
              Personagem
            </label>
            <Select value={transferTargetId} onValueChange={setTransferTargetId}>
              <SelectTrigger className="h-11">
                <SelectValue placeholder="Aliado" />
              </SelectTrigger>
              <SelectContent>
                {otherCharacters.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.player_name ? `(${c.player_name})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setTransferItem(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="paint"
              disabled={!transferTargetId}
              onClick={handleTransferConfirm}
              className="h-11 gap-2"
            >
              <Send className="size-4" /> Confirmar Entrega
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type ItemKind = "document" | "use" | "gear" | "mod" | "other";
const KINDS: { key: ItemKind; label: string }[] = [
  { key: "use", label: "Para usar" },
  { key: "document", label: "Arquivos" },
  { key: "gear", label: "Equipamento" },
  { key: "mod", label: "Melhorias" },
  { key: "other", label: "Outros" },
];

const bonusesOf = (it: BackpackItem) =>
  Object.entries((it.skill_bonuses ?? {}) as Record<string, number>).filter(
    ([, v]) => Number(v) !== 0,
  );

function kindOf(it: BackpackItem): ItemKind {
  if (it.document_id) return "document";
  if (modByKey(it.mod_key)) return "mod";
  if (isUsable(it)) return "use";
  return it.armor_part || bonusesOf(it).length ? "gear" : "other";
}

const ARMOR_NAMES: Record<string, string> = {
  head: "cabeça",
  torso: "tronco",
  arms: "braços",
  legs: "pernas",
};

/** O que o item faz, numa linha; vazio quando ele só conta história. */
function effectText(it: BackpackItem) {
  const mod = modByKey(it.mod_key);
  return [
    it.fungal ? "Fúngico" : "",
    mod ? `${mod.text}, em ${mod.fits}` : "",
    isUsable(it) && usableText(it) !== "Só pela história" ? usableText(it) : "",
    it.armor_part
      ? `Reduz ${it.armor_reduction} de dano: ${ARMOR_NAMES[it.armor_part] ?? it.armor_part}`
      : "",
    ...bonusesOf(it).map(
      ([k, v]) => `${v > 0 ? "+" : ""}${v} ${ALL_SKILLS.find((s) => s.key === k)?.name ?? k}`,
    ),
  ]
    .filter(Boolean)
    .join(" · ");
}

function ItemIcon({ item }: { item: BackpackItem }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted">
      {item.image_url ? (
        <img src={item.image_url} alt="" className="size-full object-cover" />
      ) : (
        <ItemArt item={item} />
      )}
    </span>
  );
}

/** Bônus que o item dá em skills (ex.: Lupa +1 Cálculo Visual). Só o mestre define. */
function ItemBonuses({
  item,
  onSave,
}: {
  item: BackpackItem;
  onSave: (b: Record<string, number>) => void;
}) {
  const { isMaster } = useMasterAuth();
  const [skill, setSkill] = useState("");
  const [value, setValue] = useState(1);
  const bonuses = (item.skill_bonuses ?? {}) as Record<string, number>;
  const entries = Object.entries(bonuses).filter(([, v]) => Number(v) !== 0);
  if (!isMaster && entries.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
      {entries.map(([k, v]) => (
        <span
          key={k}
          className="flex items-center gap-1 rounded-full border border-success/50 bg-success/10 px-2 py-0.5 font-semibold text-success"
        >
          {v > 0 ? "+" : ""}
          {v} {ALL_SKILLS.find((s) => s.key === k)?.name ?? k}
          {isMaster && (
            <button
              type="button"
              aria-label="Tirar bônus"
              className="ml-0.5 text-muted-foreground hover:text-destructive"
              onClick={() => {
                const next = { ...bonuses };
                delete next[k];
                onSave(next);
              }}
            >
              ×
            </button>
          )}
        </span>
      ))}
      {isMaster && (
        <span className="flex items-center gap-1">
          <select
            className="h-7 rounded border border-border bg-card px-1"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            aria-label="Perícia do bônus"
          >
            <option value="">+ bônus em perícia…</option>
            {ALL_SKILLS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
          {skill && (
            <>
              <Stepper
                label="valor do bônus"
                value={value}
                min={-5}
                max={10}
                onChange={setValue}
                className="h-7"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7"
                onClick={() => {
                  onSave({ ...bonuses, [skill]: value });
                  setSkill("");
                  setValue(1);
                }}
              >
                OK
              </Button>
            </>
          )}
        </span>
      )}
    </div>
  );
}
