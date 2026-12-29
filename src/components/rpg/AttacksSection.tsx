import {
  Check,
  ChevronRight,
  Clock,
  Dices,
  Plus,
  ShieldAlert,
  Swords,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Stepper } from "@/components/rpg/Stepper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMasterAuth } from "@/context/MasterAuthContext";
import type { useSheetMutations } from "@/hooks/use-sheet-mutations";
import { attackOptionsForCharacter, skillValueFor } from "@/lib/combat";
import { damageText } from "@/lib/damage";
import {
  HIT_DICE,
  attackToWeaponPayload,
  COMBAT_SKILLS,
  EFFECT_CONDITIONS,
  EFFECT_TO_CONDITION_NAME,
  getSkillLabel,
  isCustomAttack,
  parseWeaponToAttack,
  type CustomAttack,
  type EffectCondition,
} from "@/lib/custom-attacks";
import type { CharacterSheet } from "@/lib/rpg-queries";
import { ATTRIBUTES } from "@/lib/skills";
import { cn } from "@/lib/utils";
import { attackBudget, attackCost, attackCostBreakdown } from "@/lib/progression";

type Mutations = ReturnType<typeof useSheetMutations>;

const EMPTY_FORM: {
  name: string;
  skillKey: string;
  turnsCost: number;
  diceCount: number;
  description: string;
  effectCondition: EffectCondition;
  defenseDebuff: number;
  energyCost: number;
  range: number;
  reach: CustomAttack["reach"];
  resistanceType: CustomAttack["resistanceType"];
  damageType: CustomAttack["damageType"];
  durationRounds: number;
  damageFormula: string;
  accuracy: number;
  linkedWeaponId: string;
} = {
  name: "",
  skillKey: "ferramenta_fisica",
  turnsCost: 1,
  diceCount: 2,
  description: "",
  effectCondition: "none",
  defenseDebuff: 0,
  energyCost: 0,
  range: 1,
  reach: "corpo-a-corpo",
  resistanceType: "Defesa",
  damageType: "Físico",
  durationRounds: 1,
  damageFormula: "2d6",
  accuracy: 0,
  linkedWeaponId: "",
};

const STATUS: Record<CustomAttack["status"], { label: string; text: string; className: string }> = {
  approved: {
    label: "Aprovado",
    text: "Aprovado: já aparece em Atacar.",
    className: "text-success",
  },
  pending: {
    label: "Pendente",
    text: "Pendente: o mestre precisa aprovar antes do uso.",
    className: "text-warning",
  },
  rejected: { label: "Recusado", text: "Recusado pelo mestre.", className: "text-destructive" },
};

export function AttacksSection({
  sheet,
  mutations,
}: {
  sheet: CharacterSheet;
  mutations: Mutations;
}) {
  const { isMaster } = useMasterAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // As armas já atacam sozinhas; aqui só entram os ataques especiais.
  const attacks: CustomAttack[] = sheet.weapons.filter(isCustomAttack).map(parseWeaponToAttack);
  const opened = attacks.find((a) => a.id === openId) ?? null;

  const realWeapons = sheet.weapons.filter((w) => !isCustomAttack(w));
  /** Texto da arma ligada ao ataque; null quando ele não depende de arma. */
  const linkText = (attack: CustomAttack) => {
    if (!attack.linkedWeaponId) return null;
    const w = realWeapons.find((x) => x.id === attack.linkedWeaponId);
    if (!w) return "Ligado a uma arma fora do inventário";
    return `Ligado a ${w.name}${w.hand_slot === "ground" ? ", que está no chão" : ""}`;
  };

  const getCharacterSkillBonus = (key: string): number =>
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

  // Os mesmos números que o menu Atacar usa, mesmo antes de o mestre aprovar.
  const options = attackOptionsForCharacter(
    {
      characters: [sheet.character],
      skills: sheet.skills,
      backpack: sheet.backpack,
      body: sheet.body,
      weapons: sheet.weapons.map((w) =>
        isCustomAttack(w)
          ? { ...w, ...attackToWeaponPayload({ ...parseWeaponToAttack(w), status: "approved" }) }
          : w,
      ),
    },
    sheet.character.id,
  );
  const summary = (atk: CustomAttack) => {
    const o = options.find((x) => x.id === atk.id);
    if (!o) return linkText(atk) ?? "";
    return [
      `Acerto ${o.hitBonus < 0 ? "−" : "+"}${Math.abs(o.hitBonus)}`,
      `dano ${damageText(o.damage)}`,
      `${o.range} casa${o.range === 1 ? "" : "s"}`,
      ...(atk.energyCost > 0 ? [`${atk.energyCost} de energia`] : []),
    ].join(" · ");
  };

  const budget = attackBudget(sheet.character.level ?? 1, form.turnsCost, !!form.linkedWeaponId);
  const cost = attackCost(form);
  const breakdown = attackCostBreakdown(form);
  const overBudget = cost > budget;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (overBudget && !isMaster) {
      toast.error(
        `Ataque passa do orçamento (${cost}/${budget}). Reduzir dano, alcance ou efeitos.`,
      );
      return;
    }

    const payload = attackToWeaponPayload({
      ...form,
      status: isMaster ? "approved" : "pending",
    });

    mutations.addWeapon.mutate(payload, {
      onSuccess: () => {
        setForm(EMPTY_FORM);
        setShowForm(false);
        if (isMaster) {
          toast.success("Ataque criado e aprovado!");
        } else {
          toast.success(
            "Ataque enviado! Aguardando aprovação do Mestre para poder usá-lo em combate.",
          );
        }
      },
    });
  };

  const updateStatus = (attack: CustomAttack, status: "approved" | "rejected") => {
    const payload = attackToWeaponPayload({
      name: attack.name,
      skillKey: attack.skillKey,
      turnsCost: attack.turnsCost,
      diceCount: attack.diceCount,
      description: attack.description,
      status,
      ...(attack.effectCondition !== undefined ? { effectCondition: attack.effectCondition } : {}),
      ...(attack.defenseDebuff !== undefined ? { defenseDebuff: attack.defenseDebuff } : {}),
      energyCost: attack.energyCost,
      range: attack.range,
      reach: attack.reach,
      resistanceType: attack.resistanceType,
      damageType: attack.damageType,
      durationRounds: attack.durationRounds,
      damageFormula: attack.damageFormula,
      accuracy: attack.accuracy ?? 0,
      ...(attack.linkedWeaponId ? { linkedWeaponId: attack.linkedWeaponId } : {}),
    });

    mutations.updateWeapon.mutate({
      id: attack.id,
      ...payload,
    });

    toast.success(status === "approved" ? "Ataque aprovado!" : "Ataque recusado.");
  };

  const removeAttack = (attack: CustomAttack) => {
    if (confirm(`Remover o ataque "${attack.name}"?`)) {
      mutations.deleteWeapon.mutate(attack.id);
      setOpenId(null);
    }
  };

  return (
    <div className="w-full min-w-0">
      <div className="space-y-6">
        {/* Cabeçalho e botão de novo ataque */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold uppercase">Ataques especiais</h2>
            <p className="text-sm text-muted-foreground">
              {isMaster
                ? "Golpes criados pelos jogadores. Uso liberado após aprovação do mestre."
                : "Golpes únicos do personagem. Uso liberado após aprovação do mestre."}
            </p>
          </div>
          <Button
            variant={showForm ? "outline" : "paint"}
            onClick={() => setShowForm(!showForm)}
            className="h-11 gap-2 print:hidden"
          >
            {showForm ? <X className="size-4" /> : <Plus className="size-4" />}
            {showForm ? "Cancelar" : "Criar ataque"}
          </Button>
        </div>

        {/* Formulário de criação de ataque */}
        {showForm && (
          <form
            onSubmit={submit}
            className="space-y-4 rounded-xl border border-primary/30 bg-card p-5 shadow-paint animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Swords className="size-5 text-primary" />
                <h3 className="font-display text-xl font-bold uppercase">Propor Novo Ataque</h3>
              </div>
              {!isMaster && (
                <Badge
                  variant="outline"
                  className="border-warning/60 bg-warning/10 text-xs text-warning"
                >
                  Requer Aprovação do Mestre
                </Badge>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5">
                <span className="label-caps text-muted-foreground">Nome do Ataque</span>
                <Input
                  placeholder="Ex.: Golpe de Misericórdia, Tiro Furtivo, Cabeçada Brutal"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  autoFocus
                />
              </label>

              <label className="space-y-1.5">
                <span className="label-caps text-muted-foreground">Perícia usada</span>
                <Select
                  value={form.skillKey}
                  onValueChange={(val) => setForm({ ...form, skillKey: val })}
                >
                  <SelectTrigger aria-label="Perícia do ataque">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectGroup>
                      <SelectLabel className="text-primary font-bold">
                        Skills de Combate Recomendadas
                      </SelectLabel>
                      {COMBAT_SKILLS.map((s) => (
                        <SelectItem key={s.key} value={s.key}>
                          {s.name} (+{getCharacterSkillBonus(s.key)})
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel className="text-muted-foreground">Todas as perícias</SelectLabel>
                      {ATTRIBUTES.map((attr) =>
                        attr.skills
                          .filter((s) => !COMBAT_SKILLS.some((cs) => cs.key === s.key))
                          .map((s) => (
                            <SelectItem key={s.key} value={s.key}>
                              {s.name} ({attr.name}) (+{getCharacterSkillBonus(s.key)})
                            </SelectItem>
                          )),
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </label>
            </div>

            {realWeapons.length > 0 && (
              <label className="block space-y-1.5">
                <span className="label-caps text-muted-foreground">Ligar a uma arma</span>
                <select
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  value={form.linkedWeaponId}
                  onChange={(event) => setForm({ ...form, linkedWeaponId: event.target.value })}
                >
                  <option value="">Nenhuma</option>
                  {realWeapons.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <span className="block text-xs text-muted-foreground">
                  Dá 1 ponto a mais no orçamento, e o ataque aproveita as melhorias da arma. Em
                  troca, gasta a munição ou durabilidade dela e só funciona com ela na mão.
                </span>
              </label>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Custo de energia</span>
                <Input
                  type="number"
                  min={0}
                  value={form.energyCost}
                  onChange={(event) =>
                    setForm({ ...form, energyCost: Math.max(0, Number(event.target.value) || 0) })
                  }
                />
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Alcance (casas)</span>
                <Input
                  type="number"
                  min={1}
                  value={form.range}
                  onChange={(event) =>
                    setForm({ ...form, range: Math.max(1, Number(event.target.value) || 1) })
                  }
                />
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Fórmula de dano</span>
                <Input
                  value={form.damageFormula}
                  onChange={(event) => setForm({ ...form, damageFormula: event.target.value })}
                  placeholder="2d6+3"
                />
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Tipo de dano</span>
                <Select
                  value={form.damageType}
                  onValueChange={(value) =>
                    setForm({ ...form, damageType: value as CustomAttack["damageType"] })
                  }
                >
                  <SelectTrigger aria-label="Tipo de dano customizado">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Físico", "Mágico", "Mental", "Social/Moral"].map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Alcance</span>
                <Select
                  value={form.reach}
                  onValueChange={(value) =>
                    setForm({ ...form, reach: value as CustomAttack["reach"] })
                  }
                >
                  <SelectTrigger aria-label="Tipo de alcance">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
                        ["corpo-a-corpo", "Corpo a corpo"],
                        ["distancia", "À distância"],
                        ["adjacente", "Adjacente"],
                        ["area", "Área"],
                      ] as const
                    ).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Resistência do alvo</span>
                <Select
                  value={form.resistanceType}
                  onValueChange={(value) =>
                    setForm({ ...form, resistanceType: value as CustomAttack["resistanceType"] })
                  }
                >
                  <SelectTrigger aria-label="Resistência do alvo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Defesa", "Vontade", "Esquiva"].map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="space-y-1">
                <span className="label-caps text-muted-foreground">Duração (rodadas)</span>
                <Input
                  type="number"
                  min={0}
                  value={form.durationRounds}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      durationRounds: Math.max(0, Number(event.target.value) || 0),
                    })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-2">
              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-border bg-background/40 p-3">
                <span className="label-caps flex items-center gap-1 text-muted-foreground">
                  <Clock className="size-3.5 text-primary" /> Turnos que leva
                </span>
                <Stepper
                  label="turnos"
                  value={form.turnsCost}
                  min={1}
                  max={5}
                  onChange={(v) => setForm({ ...form, turnsCost: v })}
                />
                <span className="text-[11px] text-muted-foreground">
                  {form.turnsCost === 1
                    ? "Ação rápida (1 turno)"
                    : `Ação demorada (${form.turnsCost} turnos)`}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-border bg-background/40 p-3">
                <span className="label-caps flex items-center gap-1 text-muted-foreground">
                  <Dices className="size-3.5 text-primary" /> Quantidade de Dados (d6)
                </span>
                <Stepper
                  label="dados"
                  value={form.diceCount}
                  min={HIT_DICE.min}
                  max={HIT_DICE.max}
                  onChange={(v) => setForm({ ...form, diceCount: v })}
                />
                <span className="text-[11px] text-muted-foreground">
                  Rola {form.diceCount}d6{form.diceCount > 2 ? ", valem os 2 maiores" : ""} +{" "}
                  {getSkillLabel(form.skillKey)}
                </span>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5">
                <span className="label-caps text-muted-foreground">Efeito Especial</span>
                <Select
                  value={form.effectCondition}
                  onValueChange={(val) =>
                    setForm({ ...form, effectCondition: val as EffectCondition })
                  }
                >
                  <SelectTrigger aria-label="Efeito especial do ataque">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EFFECT_CONDITIONS.map((eff) => (
                      <SelectItem key={eff.value} value={eff.value}>
                        {eff.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>

              <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-border bg-background/40 p-3">
                <span className="label-caps text-muted-foreground">
                  Redução de Defesa do Alvo (Debuff)
                </span>
                <Stepper
                  label="debuff de defesa"
                  value={form.defenseDebuff}
                  min={0}
                  max={10}
                  onChange={(v) => setForm({ ...form, defenseDebuff: v })}
                />
                <span className="text-[11px] text-muted-foreground">
                  {form.defenseDebuff === 0
                    ? "Sem redução de defesa"
                    : `Reduz ${form.defenseDebuff} ponto(s) de defesa do alvo`}
                </span>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="label-caps text-muted-foreground">Descrição / Efeito Especial</span>
              <Textarea
                placeholder="Como o golpe funciona, efeito no acerto, dano extra…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="min-h-20"
              />
            </label>

            {!isMaster && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 italic">
                <ShieldAlert className="size-4 text-warning shrink-0" />O mestre analisará este
                ataque no Painel do Mestre e precisará aprová-lo antes que possa ser usado em
                combate.
              </p>
            )}

            <div className="grid gap-3 rounded-lg border border-border bg-background/40 p-3 sm:grid-cols-[auto_1fr]">
              <div className="flex flex-col items-center gap-1">
                <span className="label-caps text-muted-foreground">Precisão (+acerto)</span>
                <Stepper
                  label="precisão"
                  value={form.accuracy}
                  min={0}
                  max={6}
                  onChange={(v) => setForm({ ...form, accuracy: v })}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="label-caps text-muted-foreground">Orçamento do ataque</span>
                  <span
                    className={overBudget ? "font-bold text-destructive" : "font-bold text-success"}
                  >
                    {cost} / {budget}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={overBudget ? "h-full bg-destructive" : "h-full bg-success"}
                    style={{ width: `${Math.min(100, (cost / budget) * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Dano {breakdown.damage} · Alcance {breakdown.range} · Efeito {breakdown.effect} ·
                  Redução de defesa {breakdown.debuff} · Precisão {breakdown.accuracy}
                  {breakdown.area ? ` · Área ${breakdown.area}` : ""}
                  {breakdown.discount ? ` · Custo de energia ${breakdown.discount}` : ""}. Ganha +1
                  ponto a cada 2 níveis e +2 por turno extra de recarga.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="paint"
                disabled={
                  !form.name.trim() || mutations.addWeapon.isPending || (overBudget && !isMaster)
                }
              >
                {isMaster ? "Criar e Aprovar Ataque" : "Enviar para Aprovação do Mestre"}
              </Button>
            </div>
          </form>
        )}

        {/* Lista de ataques */}
        {attacks.length === 0 ? (
          !showForm && (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              Nenhum ataque especial ainda. As armas acima, o soco e o chute já funcionam em
              combate.
            </p>
          )
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card shadow-paint">
            {attacks.map((atk) => (
              <li key={atk.id}>
                <button
                  type="button"
                  className="print-row flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted/40"
                  onClick={() => setOpenId(atk.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">
                      {atk.name}
                    </span>
                    <span className="block text-sm text-muted-foreground">{summary(atk)}</span>
                  </span>
                  {atk.status !== "approved" && (
                    <span className={cn("text-sm font-semibold", STATUS[atk.status].className)}>
                      {STATUS[atk.status].label}
                    </span>
                  )}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <Dialog open={!!opened} onOpenChange={(open) => !open && setOpenId(null)}>
          {opened && (
            <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-left">{opened.name}</DialogTitle>
                <DialogDescription className="text-left text-base">
                  {summary(opened)}
                </DialogDescription>
              </DialogHeader>
              <p className={cn("text-sm font-semibold", STATUS[opened.status].className)}>
                {opened.status === "approved" && !options.some((o) => o.id === opened.id)
                  ? "Aprovado, mas só aparece em Atacar com a arma dele na mão."
                  : STATUS[opened.status].text}
              </p>
              {opened.description && <p>{opened.description}</p>}
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>Acerta com {getSkillLabel(opened.skillKey)}</li>
                <li>
                  Dano {opened.damageType.toLowerCase()}, contra {opened.resistanceType}
                </li>
                {opened.turnsCost > 1 && <li>Leva {opened.turnsCost} turnos</li>}
                {linkText(opened) && <li>{linkText(opened)}</li>}
                {opened.effectCondition && opened.effectCondition !== "none" && (
                  <li>
                    Deixa o alvo {EFFECT_TO_CONDITION_NAME[opened.effectCondition]} por{" "}
                    {opened.durationRounds} rodada{opened.durationRounds === 1 ? "" : "s"}
                  </li>
                )}
                {(opened.defenseDebuff ?? 0) > 0 && <li>Defesa do alvo −{opened.defenseDebuff}</li>}
              </ul>
              {isMaster && (
                <div className="grid grid-cols-2 gap-2">
                  {opened.status !== "approved" && (
                    <Button className="h-11" onClick={() => updateStatus(opened, "approved")}>
                      <Check /> Aprovar
                    </Button>
                  )}
                  {opened.status !== "rejected" && (
                    <Button
                      variant="outline"
                      className="h-11"
                      onClick={() => updateStatus(opened, "rejected")}
                    >
                      <X /> Recusar
                    </Button>
                  )}
                </div>
              )}
              <Button
                variant="ghost"
                className="h-11 text-destructive"
                onClick={() => removeAttack(opened)}
              >
                <Trash2 /> Remover ataque
              </Button>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </div>
  );
}
