import { ItemArt } from "@/components/rpg/ItemArt";
import { LORE_LEVELS, loreLevel } from "@/lib/item-lore";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Camera, FileText, Package, Pencil, Plus, Send, Sprout, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DocumentFields } from "@/components/rpg/ItemDocument";
import { MasterLockScreen } from "@/components/rpg/MasterLockScreen";
import { Stepper } from "@/components/rpg/Stepper";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { appSettingsQuery } from "@/lib/difficulty";
import {
  documentQuery,
  EMPTY_DOCUMENT,
  isEmptyDocument,
  safeLink,
  saveDocument,
  type DocumentDraft,
} from "@/lib/documents";
import { fileToSmallImage } from "@/lib/image";
import { canTurnFungal, FUNGAL_SUFFIX, fungalVersion } from "@/lib/fungal-items";
import { giveCatalogItem } from "@/lib/give-item";
import { warnOverLimit } from "@/lib/inventory";
import { canDeliver, fungusUnlocked, modByKey } from "@/lib/weapon-mods";
import { charactersQuery } from "@/lib/rpg-queries";
import { ALL_SKILLS } from "@/lib/skills";
import { WeaponTraitPicker, WeaponTraitTags } from "@/components/rpg/WeaponTraits";
import { GENERIC_STARTER_ITEMS, MOD_PIECES, TRAIT_WEAPONS } from "@/lib/starter-catalog";
import { isKind, weaponKind, weaponTraits, type WeaponTrait } from "@/lib/weapon-traits";

export const Route = createFileRoute("/_authenticated/itens")({
  head: () => ({
    meta: [
      { title: "Catálogo de itens — Eco dos Caídos" },
      { name: "description", content: "Compêndio de itens, armas e elementos de cenário da mesa." },
    ],
  }),
  component: ItemsPage,
});

type CatalogItem = Tables<"catalog_items">;
type ItemCategory = "weapon" | "consumable" | "equipment" | "scenery";

type ItemForm = {
  name: string;
  category: ItemCategory;
  description: string;
  image_url: string;
  damage: string;
  skill_key: string;
  range: string;
  ammo: string;
  uses_max: string;
  heal_hp: string;
  restore_energy: string;
  temp_shield: string;
  survival_tag: string;
  taint_chance: string;
  lore_level: string;
  skill_bonuses: Record<string, number>;
  armor_part: string;
  armor_reduction: string;
  hand_slot: string;
  traits: WeaponTrait[];
  is_movable: boolean;
  requires_roll_to_interact: boolean;
  interaction_skill_key: string;
  interaction_difficulty: string;
  document_id: string | null;
  document: DocumentDraft;
};

const emptyForm: ItemForm = {
  name: "",
  category: "equipment",
  description: "",
  image_url: "",
  damage: "",
  skill_key: "ferramenta_fisica",
  range: "1",
  ammo: "",
  uses_max: "0",
  heal_hp: "0",
  restore_energy: "0",
  temp_shield: "0",
  survival_tag: "",
  taint_chance: "0",
  lore_level: "",
  skill_bonuses: {},
  armor_part: "",
  armor_reduction: "0",
  hand_slot: "none",
  traits: [],
  is_movable: false,
  requires_roll_to_interact: false,
  interaction_skill_key: "",
  interaction_difficulty: "",
  document_id: null,
  document: EMPTY_DOCUMENT,
};

/** Sem nada marcado, o tipo da arma é deduzido pelo nome e pelo alcance que estão no formulário. */
const formTraits = (form: ItemForm) =>
  weaponTraits({ name: form.name, range: Number(form.range) || 1, traits: form.traits });

const categories: { value: ItemCategory | "all"; label: string }[] = [
  { value: "all", label: "Todas as categorias" },
  { value: "weapon", label: "Armas" },
  { value: "consumable", label: "Consumíveis" },
  { value: "equipment", label: "Equipamentos" },
  { value: "scenery", label: "Cenário" },
];

const catalogItemsQuery = {
  queryKey: ["catalog_items"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("catalog_items")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
};

function ItemsPage() {
  const { isMaster, isLoading } = useMasterAuth();
  if (isLoading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <p className="font-display text-lg uppercase tracking-wider text-muted-foreground animate-pulse">
          Verificando credenciais do mestre...
        </p>
      </main>
    );
  }
  if (!isMaster) return <MasterLockScreen />;
  return <ItemsPageContent />;
}

function ItemsPageContent() {
  const qc = useQueryClient();
  const { data: items = [], isLoading, error } = useQuery(catalogItemsQuery);
  const { data: characters = [] } = useQuery(charactersQuery);
  const { data: settings } = useQuery(appSettingsQuery);
  const unlocked = fungusUnlocked(settings);
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [bonusSkill, setBonusSkill] = useState("");
  const [bonusValue, setBonusValue] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  /** Antes da migração 0036 o banco não guarda arquivos. */
  const { data: documentsReady = false } = useQuery({
    queryKey: ["documents", "ready"],
    enabled: !isLoading && items.length === 0,
    queryFn: async () => !(await supabase.from("documents").select("id").limit(1)).error,
  });
  const hasDocuments = items.some((item) => "document_id" in item) || documentsReady;
  const closeEditor = () => {
    setEditorOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const saveItem = useMutation({
    mutationFn: async ({ id, values }: { id: string | null; values: ItemForm }) => {
      const withFile = values.category !== "weapon" && values.category !== "scenery";
      const document_id = !hasDocuments
        ? null
        : withFile
          ? await saveDocument(values.document_id, values.document)
          : null;
      // Se o item falhar ao salvar, tentar de novo reaproveita o mesmo arquivo.
      if (document_id) setForm((current) => ({ ...current, document_id }));
      const payload = {
        ...(hasDocuments ? { document_id } : {}),
        name: values.name.trim(),
        category: values.category,
        description: values.description.trim(),
        image_url: values.image_url.trim(),
        damage: values.damage.trim() || null,
        skill_key: values.skill_key.trim() || null,
        range: Number(values.range) || 0,
        ammo: values.ammo.trim() || null,
        uses_max: Number(values.uses_max) || 0,
        heal_hp: Number(values.heal_hp) || 0,
        restore_energy: Number(values.restore_energy) || 0,
        temp_shield: Number(values.temp_shield) || 0,
        survival_tag: values.survival_tag,
        // Sem a migração 0038 a coluna não existe.
        ...(Number(values.taint_chance) > 0 || items.some((item) => "taint_chance" in item)
          ? { taint_chance: Number(values.taint_chance) || 0 }
          : {}),
        // Sem a migração 0049 a coluna não existe.
        ...(values.lore_level || items.some((item) => "lore_level" in item)
          ? { lore_level: values.lore_level }
          : {}),
        skill_bonuses: values.skill_bonuses,
        armor_part: values.armor_part,
        armor_reduction: Number(values.armor_reduction) || 0,
        hand_slot:
          values.category === "weapon" && values.hand_slot === "none" ? "right" : values.hand_slot,
        ...(values.category === "weapon" ? { traits: formTraits(values) } : {}),
        is_movable: values.is_movable,
        requires_roll_to_interact: values.requires_roll_to_interact,
        interaction_skill_key: values.interaction_skill_key.trim() || null,
        interaction_difficulty: values.interaction_difficulty
          ? Number(values.interaction_difficulty)
          : null,
      };
      const result = id
        ? await supabase.from("catalog_items").update(payload).eq("id", id)
        : await supabase.from("catalog_items").insert(payload);
      if (result.error) throw result.error;
    },
    onSuccess: (_, { id }) => {
      void qc.invalidateQueries({ queryKey: ["catalog_items"] });
      void qc.invalidateQueries({ queryKey: ["documents"] });
      closeEditor();
      toast.success(id ? "Item atualizado." : "Item adicionado ao catálogo.");
    },
    onError: (saveError) => toast.error(`Não foi possível salvar o item: ${saveError.message}`),
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const { error: deleteError } = await supabase.from("catalog_items").delete().eq("id", id);
      if (deleteError) throw deleteError;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["catalog_items"] });
      toast.success("Item removido do catálogo.");
    },
    onError: (deleteError) =>
      toast.error(`Não foi possível remover o item: ${deleteError.message}`),
  });

  const deliverItem = useMutation({
    mutationFn: async ({ item, characterId }: { item: CatalogItem; characterId: string }) => {
      await giveCatalogItem(item, characterId);
    },
    onSuccess: (_, { item, characterId }) => {
      void qc.invalidateQueries({ queryKey: ["group"] });
      void qc.invalidateQueries({ queryKey: ["sheet", characterId] });
      toast.success(`${item.name} entregue.`);
      void warnOverLimit(characterId);
    },
    onError: (deliveryError) =>
      toast.error(`Não foi possível entregar o item: ${deliveryError.message}`),
  });

  /** Toque duplo não cria duas cópias. */
  const creatingFungal = useRef(false);
  const makeFungal = useMutation({
    mutationFn: async (item: CatalogItem) => {
      const { error: insertError } = await supabase
        .from("catalog_items")
        .insert(fungalVersion(item));
      if (insertError) throw insertError;
      return `${item.name}${FUNGAL_SUFFIX}`;
    },
    onSuccess: async (name) => {
      await qc.invalidateQueries({ queryKey: ["catalog_items"] });
      toast.success(`${name} entrou no catálogo.`);
    },
    onError: (fungalError) =>
      toast.error(`Não foi possível criar a versão fúngica: ${fungalError.message}`),
  });

  const seedStarterKit = useMutation({
    mutationFn: async () => {
      const existingNames = new Set(items.map((it) => it.name));
      const isNew = (it: { name: string }) => !existingNames.has(it.name);
      const basics = GENERIC_STARTER_ITEMS.filter(isNew);
      const weapons = TRAIT_WEAPONS.filter(isNew);
      // Antes da migração 0035 o catálogo não tem onde guardar as peças.
      const pieces =
        settings && "fungus_unlocked" in settings
          ? MOD_PIECES.filter((p) => !items.some((it) => it.category !== "weapon" && it.mod_key === p.mod_key))
          : [];
      // Um envio por tipo: num envio só, o campo que falta numa linha iria como nulo.
      const batches: TablesInsert<"catalog_items">[][] = [basics, weapons, pieces];
      for (const rows of batches) {
        if (rows.length === 0) continue;
        const { error: seedError } = await supabase.from("catalog_items").insert(rows);
        if (seedError) throw seedError;
      }
      return basics.length + weapons.length + pieces.length;
    },
    onSuccess: (count) => {
      void qc.invalidateQueries({ queryKey: ["catalog_items"] });
      if (count === 0) {
        toast.info("Todos os itens essenciais já constam no catálogo.");
      } else {
        toast.success(`${count} itens essenciais adicionados com sucesso ao catálogo!`);
      }
    },
    onError: (seedError: Error) => toast.error(`Erro ao adicionar kit: ${seedError.message}`),
  });

  const filteredItems = items.filter((item) => {
    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
    // "oleo" também acha "óleo".
    const plain = (text: string) =>
      text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
    const query = plain(search.trim());
    const matchesSearch =
      !query || plain(item.name).includes(query) || plain(item.description).includes(query);
    return matchesCategory && matchesSearch;
  });

  const editItem = async (item: CatalogItem) => {
    let document = EMPTY_DOCUMENT;
    if (item.document_id) {
      try {
        // Sem o arquivo carregado, salvar apagaria o texto dele.
        const saved = await qc.fetchQuery({ ...documentQuery(item.document_id), staleTime: 0 });
        if (saved) document = { body: saved.body, image_url: saved.image_url, link: saved.link };
      } catch (loadError) {
        toast.error(`Não foi possível abrir o item: ${(loadError as Error).message}`);
        return;
      }
    }
    setEditorOpen(true);
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category as ItemCategory,
      description: item.description,
      image_url: item.image_url,
      damage: item.damage ?? "",
      skill_key: item.skill_key ?? "",
      range: String(item.range ?? 1),
      ammo: item.ammo ?? "",
      uses_max: String(item.uses_max ?? 0),
      heal_hp: String(item.heal_hp ?? 0),
      restore_energy: String(item.restore_energy ?? 0),
      temp_shield: String(item.temp_shield ?? 0),
      survival_tag: item.survival_tag ?? "",
      taint_chance: String(item.taint_chance ?? 0),
      lore_level: item.lore_level ?? "",
      skill_bonuses:
        item.skill_bonuses &&
        typeof item.skill_bonuses === "object" &&
        !Array.isArray(item.skill_bonuses)
          ? (item.skill_bonuses as Record<string, number>)
          : {},
      armor_part: item.armor_part,
      armor_reduction: String(item.armor_reduction),
      hand_slot: item.hand_slot,
      traits: item.category === "weapon" ? weaponTraits(item) : [],
      is_movable: item.is_movable,
      requires_roll_to_interact: item.requires_roll_to_interact,
      interaction_skill_key: item.interaction_skill_key ?? "",
      interaction_difficulty: item.interaction_difficulty?.toString() ?? "",
      document_id: item.document_id ?? null,
      document,
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Falta o nome do item.");
      return;
    }
    if (!form.description.trim()) {
      toast.error("Falta a descrição, lida pelo jogador ao abrir o item.");
      return;
    }
    const withFile = form.category !== "weapon" && form.category !== "scenery";
    if (
      hasDocuments &&
      !withFile &&
      !isEmptyDocument(form.document) &&
      !confirm(
        "Armas e cenários não abrem arquivo na tela. Salvar assim deixa o item sem arquivo. Continuar?",
      )
    )
      return;
    if (withFile && form.document.link.trim() && !safeLink(form.document.link)) {
      toast.error("O link do arquivo precisa começar com http:// ou https://");
      return;
    }
    saveItem.mutate({ id: editingId, values: form });
  };

  /** Cada tipo de item mostra primeiro o que importa para ele; o resto fica em "Mais opções". */
  const automatic = loreLevel({
    ...form,
    id: "",
    heal_hp: Number(form.heal_hp),
    restore_energy: Number(form.restore_energy),
    temp_shield: Number(form.temp_shield),
    lore_level: "",
    mod_key: items.find((item) => item.id === editingId)?.mod_key ?? null,
  });
  /** Quanto os jogadores precisam saber para entender o item. */
  const loreField = items.some((item) => "lore_level" in item) && (
    <label className="block space-y-1 pb-3">
      <span className="label-caps text-muted-foreground">Reconhecer (Enciclopédia)</span>
      <select
        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
        value={form.lore_level}
        onChange={(event) => setForm({ ...form, lore_level: event.target.value })}
      >
        <option value="">Automático: {automatic.name}</option>
        {LORE_LEVELS.map((level) => (
          <option key={level.key} value={level.key}>
            {level.name}
            {level.dc !== null && ` (${level.dc})`}
          </option>
        ))}
      </select>
    </label>
  );

  const taintField = items.some((item) => "taint_chance" in item) && (
    <label className="space-y-1">
      <span className="label-caps text-muted-foreground">Contaminação</span>
      <select
        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
        value={form.taint_chance}
        onChange={(event) => setForm({ ...form, taint_chance: event.target.value })}
      >
        {["0", "30", "70", "100"].includes(form.taint_chance) || (
          <option value={form.taint_chance}>{form.taint_chance}%</option>
        )}
        <option value="0">Nunca</option>
        <option value="30">Às vezes (30%)</option>
        <option value="70">Quase sempre (70%)</option>
        <option value="100">Sempre</option>
      </select>
    </label>
  );

  const groups: Record<ItemCategory, ReactNode> = {
    weapon: (
      <>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            label="Dano"
            value={form.damage}
            onChange={(damage) => setForm({ ...form, damage })}
          />
          <Field
            label="Alcance"
            type="number"
            value={form.range}
            onChange={(range) => setForm({ ...form, range })}
          />
          <label className="space-y-1">
            <span className="label-caps text-muted-foreground">Perícia para acertar</span>
            <select
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              value={form.skill_key}
              onChange={(event) => setForm({ ...form, skill_key: event.target.value })}
            >
              {ALL_SKILLS.map((skill) => (
                <option key={skill.key} value={skill.key}>
                  {skill.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="label-caps text-muted-foreground">Slot de mão</span>
            <select
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              value={form.hand_slot}
              onChange={(event) => setForm({ ...form, hand_slot: event.target.value })}
            >
              <option value="none">Sem mão</option>
              <option value="right">Mão principal direita</option>
              <option value="left">Mão principal esquerda</option>
              <option value="offhand">Mão secundária</option>
              <option value="two_hands">Duas mãos</option>
            </select>
          </label>
          <Field
            label="Munição"
            value={form.ammo}
            onChange={(ammo) => setForm({ ...form, ammo })}
          />
          <Field
            label="Usos máximos"
            type="number"
            value={form.uses_max}
            onChange={(uses_max) => setForm({ ...form, uses_max })}
          />
        </div>
        {form.category === "weapon" && (
          <fieldset className="space-y-2">
            <legend className="label-caps text-primary">Características da arma</legend>
            <WeaponTraitPicker
              traits={formTraits(form)}
              onChange={(traits) => {
                // Tipo só deduzido não é gravado: ele segue o nome e o alcance até o mestre escolher.
                const picked = weaponKind(traits) !== weaponKind(formTraits(form));
                const extras = traits.filter((t) => !isKind(t));
                // "Faca" desmarcada por inteiro: sem gravar o tipo, a lâmina deduzida voltaria.
                const guessesExtras = formTraits({ ...form, traits: [] }).length > 1;
                const keepKind =
                  picked || form.traits.some(isKind) || (extras.length === 0 && guessesExtras);
                setForm({ ...form, traits: keepKind ? traits : extras });
              }}
            />
          </fieldset>
        )}
      </>
    ),
    consumable: (
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Cura PV"
          type="number"
          value={form.heal_hp}
          onChange={(heal_hp) => setForm({ ...form, heal_hp })}
        />
        <Field
          label="Recupera energia"
          type="number"
          value={form.restore_energy}
          onChange={(restore_energy) => setForm({ ...form, restore_energy })}
        />
        <Field
          label="Escudo temporário"
          type="number"
          value={form.temp_shield}
          onChange={(temp_shield) => setForm({ ...form, temp_shield })}
        />
        <label className="space-y-1">
          <span className="label-caps text-muted-foreground">Sobrevivência</span>
          <select
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
            value={form.survival_tag}
            onChange={(event) => setForm({ ...form, survival_tag: event.target.value })}
          >
            <option value="">Sem efeito</option>
            <option value="Ração">Ração</option>
            <option value="Hidratação">Hidratação</option>
            {taintField && (
              <>
                <option value="Antifúngico">Antifúngico (cura a infecção)</option>
                <option value="Nicles Base">Nicles Base (instala o fungo comum)</option>
              </>
            )}
          </select>
        </label>
        {taintField}
      </div>
    ),
    equipment: (
      <>
        <div className="grid gap-3 sm:grid-cols-3">
          {taintField}
          <label className="space-y-1">
            <span className="label-caps text-muted-foreground">Região protegida</span>
            <select
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              value={form.armor_part}
              onChange={(event) => setForm({ ...form, armor_part: event.target.value })}
            >
              <option value="">Sem proteção</option>
              <option value="head">Cabeça</option>
              <option value="torso">Peito / tronco</option>
              <option value="arms">Braços</option>
              <option value="legs">Pernas</option>
            </select>
          </label>
          <Field
            label="Redução de dano"
            type="number"
            value={form.armor_reduction}
            onChange={(armor_reduction) => setForm({ ...form, armor_reduction })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-caps text-muted-foreground">Bônus de perícia</span>
          <select
            className="h-9 min-w-48 rounded-md border border-border bg-background px-2 text-sm"
            value={bonusSkill}
            onChange={(event) => setBonusSkill(event.target.value)}
          >
            <option value="">Escolher perícia</option>
            {ALL_SKILLS.map((skill) => (
              <option key={skill.key} value={skill.key}>
                {skill.name}
              </option>
            ))}
          </select>
          {bonusSkill && (
            <>
              <Stepper
                label="valor do bônus"
                value={bonusValue}
                min={-5}
                max={10}
                onChange={setBonusValue}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setForm((current) => ({
                    ...current,
                    skill_bonuses: { ...current.skill_bonuses, [bonusSkill]: bonusValue },
                  }));
                  setBonusSkill("");
                }}
              >
                Adicionar bônus
              </Button>
            </>
          )}
          {Object.entries(form.skill_bonuses).map(([skillKey, value]) => (
            <button
              key={skillKey}
              type="button"
              className="rounded-full border border-success/50 bg-success/10 px-2 py-1 text-xs"
              onClick={() =>
                setForm((current) => {
                  const skill_bonuses = { ...current.skill_bonuses };
                  delete skill_bonuses[skillKey];
                  return { ...current, skill_bonuses };
                })
              }
            >
              {ALL_SKILLS.find((skill) => skill.key === skillKey)?.name ?? skillKey}{" "}
              {value > 0 ? "+" : ""}
              {value} ×
            </button>
          ))}
        </div>
      </>
    ),
    scenery: (
      <>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.is_movable}
              onChange={(event) => setForm({ ...form, is_movable: event.target.checked })}
            />
            Objeto movível
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.requires_roll_to_interact}
              onChange={(event) =>
                setForm({ ...form, requires_roll_to_interact: event.target.checked })
              }
            />
            Exige rolagem para interagir
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="label-caps text-muted-foreground">Perícia de interação</span>
            <select
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              value={form.interaction_skill_key}
              onChange={(event) => setForm({ ...form, interaction_skill_key: event.target.value })}
            >
              <option value="">Sem teste</option>
              {ALL_SKILLS.map((skill) => (
                <option key={skill.key} value={skill.key}>
                  {skill.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Dificuldade de interação"
            type="number"
            value={form.interaction_difficulty}
            onChange={(interaction_difficulty) => setForm({ ...form, interaction_difficulty })}
          />
        </div>
      </>
    ),
  };
  const others = (["weapon", "consumable", "equipment", "scenery"] as const).filter(
    (key) => key !== form.category,
  );

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 md:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="label-caps text-primary">Compêndio da mesa</p>
          <h1 className="mt-1 flex items-center gap-3 text-5xl font-bold uppercase leading-none md:text-6xl">
            <Package className="size-10 text-primary" /> Catálogo de itens
          </h1>
          <p className="mt-2 text-muted-foreground">
            Armas, recursos e vestígios que ainda podem mudar o destino de alguém.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="h-11" onClick={() => setEditorOpen(true)}>
            <Plus /> Novo item
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => seedStarterKit.mutate()}
            disabled={seedStarterKit.isPending}
            className="h-11 gap-2 border-primary/50 text-xs text-primary hover:bg-primary/10"
          >
            <Plus className="size-3.5" /> Adicionar Kit Básico ao Catálogo
          </Button>
        </div>
      </header>

      <Dialog
        open={editorOpen}
        onOpenChange={(open) => !open && !saveItem.isPending && closeEditor()}
      >
        <DialogContent
          className="max-h-[92dvh] grid-cols-1 overflow-y-auto sm:max-w-2xl"
          // Toque fora não joga fora o que está sendo escrito.
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar item" : "Novo item"}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Nome</span>
                <Input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Categoria</span>
                <Select
                  value={form.category}
                  onValueChange={(value) => setForm({ ...form, category: value as ItemCategory })}
                >
                  <SelectTrigger aria-label="Categoria do item">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories
                      .filter((category) => category.value !== "all")
                      .map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="label-caps text-muted-foreground">Descrição (obrigatória)</span>
              <Textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={photo}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  try {
                    const image_url = await fileToSmallImage(file, 256);
                    setForm((current) => ({ ...current, image_url }));
                  } catch {
                    toast.error("Não foi possível ler essa imagem.");
                  }
                }}
              />
              <span className="size-11 overflow-hidden rounded-md border border-border bg-muted">
                {form.image_url ? (
                  <img src={form.image_url} alt="" className="size-full object-cover" />
                ) : (
                  <ItemArt item={form} />
                )}
              </span>
              <Button type="button" variant="outline" onClick={() => photo.current?.click()}>
                <Camera /> {form.image_url ? "Trocar ícone" : "Colocar ícone"}
              </Button>
              {form.image_url && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setForm({ ...form, image_url: "" })}
                >
                  Tirar
                </Button>
              )}
            </div>
            {groups[form.category]}
            {form.category !== "scenery" && loreField}
            {hasDocuments && form.category !== "weapon" && form.category !== "scenery" && (
              <DocumentFields
                value={form.document}
                itemName={form.name}
                onChange={(document) => setForm((current) => ({ ...current, document }))}
              />
            )}
            <details className="rounded-md border border-border px-4">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-muted-foreground">
                Mais opções
              </summary>
              <div className="space-y-5 pb-4">
                {others.map((key) => (
                  <fieldset key={key} className="space-y-3">
                    <legend className="label-caps pb-1 text-primary">
                      {categories.find((category) => category.value === key)?.label}
                    </legend>
                    {groups[key]}
                  </fieldset>
                ))}
              </div>
            </details>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saveItem.isPending}>
                {saveItem.isPending
                  ? "Salvando..."
                  : editingId
                    ? "Salvar alterações"
                    : "Adicionar item"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saveItem.isPending}
                onClick={closeEditor}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar item..."
            aria-label="Buscar item no catálogo"
          />
          <Select
            value={categoryFilter}
            onValueChange={(value) => setCategoryFilter(value as ItemCategory | "all")}
          >
            <SelectTrigger aria-label="Filtrar categoria" className="sm:max-w-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.value} value={category.value}>
                  {category.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isLoading ? (
          <p className="py-8 text-center text-muted-foreground">Carregando o catálogo...</p>
        ) : error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive"
          >
            Não foi possível carregar o catálogo: {error.message}
          </p>
        ) : filteredItems.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border py-10 text-center italic text-muted-foreground">
            Nenhum item encontrado.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <li
                key={item.id}
                className="overflow-hidden rounded-lg border border-border bg-card shadow-paint"
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt=""
                    className="h-40 w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-28 justify-center bg-muted/40 py-3">
                    <ItemArt item={item} className="h-full w-auto" />
                  </div>
                )}
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl font-bold uppercase">{item.name}</h3>
                    <Badge variant="outline">
                      {categories.find((category) => category.value === item.category)?.label ??
                        item.category}
                    </Badge>
                  </div>
                  {item.description && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                  {item.document_id && (
                    <p className="flex items-center gap-1 text-xs font-semibold text-primary">
                      <FileText className="size-3.5" /> Abre um arquivo na tela
                    </p>
                  )}
                  {item.category === "weapon" && <WeaponTraitTags traits={weaponTraits(item)} />}
                  {(item.fungal || modByKey(item.mod_key)) && (
                    <p className="text-xs font-semibold text-primary">
                      {item.category === "weapon" && modByKey(item.mod_key)
                        ? `Arma viva: ${modByKey(item.mod_key)!.name} (${modByKey(item.mod_key)!.text})`
                        : item.fungal
                          ? "Item fúngico"
                          : "Melhoria de arma"}
                      {!canDeliver(item, unlocked) &&
                        " · trancada: entrega só com o fungo liberado no painel do Mestre"}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {item.damage && <span>Dano: {item.damage}</span>}
                    {(item.heal_hp ?? 0) > 0 && <span>PV +{item.heal_hp ?? 0}</span>}
                    {item.restore_energy > 0 && <span>Energia +{item.restore_energy}</span>}
                    {item.survival_tag && <span>{item.survival_tag}</span>}
                    {(item.temp_shield ?? 0) > 0 && <span>Escudo +{item.temp_shield ?? 0}</span>}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!canDeliver(item, unlocked)}
                        >
                          <Send className="mr-1.5 size-3.5" /> Entregar
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Entregar {item.name}</DialogTitle>
                        </DialogHeader>
                        <div className="max-h-72 space-y-2 overflow-y-auto">
                          {characters.map((character) => (
                            <Button
                              key={character.id}
                              className="w-full justify-start"
                              variant="outline"
                              disabled={deliverItem.isPending}
                              onClick={() =>
                                deliverItem.mutate({ item, characterId: character.id })
                              }
                            >
                              {character.name}
                            </Button>
                          ))}
                          {characters.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                              Não há personagens na mesa.
                            </p>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                    <Button size="sm" variant="outline" onClick={() => void editItem(item)}>
                      <Pencil className="mr-1.5 size-3.5" /> Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={deleteItem.isPending}
                      onClick={() => {
                        if (confirm(`Remover "${item.name}" do catálogo?`))
                          deleteItem.mutate(item.id);
                      }}
                    >
                      <Trash2 className="mr-1.5 size-3.5" /> Excluir
                    </Button>
                    {unlocked &&
                      canTurnFungal(item) &&
                      !items.some((it) => it.name === `${item.name}${FUNGAL_SUFFIX}`) && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={makeFungal.isPending}
                          onClick={() => {
                            if (creatingFungal.current) return;
                            creatingFungal.current = true;
                            makeFungal.mutate(item, {
                              onSettled: () => {
                                creatingFungal.current = false;
                              },
                            });
                          }}
                        >
                          <Sprout className="mr-1.5 size-3.5" /> Criar versão fúngica
                        </Button>
                      )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="space-y-1">
      <span className="label-caps text-muted-foreground">{label}</span>
      <Input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
