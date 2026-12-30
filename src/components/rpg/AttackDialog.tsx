import { Shield, Swords } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { BodyAim, type AimShape } from "@/components/rpg/BodyAim";
import { Avatar } from "@/components/rpg/AvatarUpload";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { SideKey } from "@/lib/sides";
import { coverCounts } from "@/lib/cover";
import { defaultAttack } from "@/lib/act";
import type { AttackOption } from "@/lib/combat";
import { BODY_TARGETS, type BodyTarget } from "@/lib/combat";
import { COMBAT_SKILLS, EFFECT_CONDITIONS } from "@/lib/custom-attacks";
import { applyManeuver, maneuverCost, maneuversFor } from "@/lib/maneuvers";
import { cn } from "@/lib/utils";
import type { Wounds } from "@/lib/wounds";

export type AttackTarget = {
  id: string;
  name: string;
  avatar: string;
  tone: "player" | "monster";
  distance: number | null;
  /** Lado aparente do NPC, se o mestre deixou a mesa ver. */
  side?: SideKey | "";
  /** Defesa a mais contra tiro, pela cobertura. */
  cover?: number;
  /** Por que o Esporo Dominador não pega neste alvo. */
  noDominate?: string | null;
  bodyTargets?: { target: BodyTarget; label: string }[];
  wounds?: Wounds;
  /** Desenho para mirar; null = só a lista de partes. */
  shape?: AimShape;
};

const dmgText = (d: AttackOption["damage"]) =>
  `${d.count > 0 ? `${d.count}d${d.sides}` : ""}${d.bonus ? `${d.bonus > 0 && d.count > 0 ? "+" : ""}${d.bonus}` : ""}`;

/** Menu do ⚔️: escolhe o ataque e um alvo dentro do alcance. */
export function AttackDialog({
  attackerName,
  options,
  targets,
  canIgnoreRange,
  disabledReason,
  attackDisabledReason,
  getSkillValue,
  penaltyOf,
  onAttack,
  onDefend,
  trigger,
  simple = false,
}: {
  attackerName: string;
  options: AttackOption[];
  targets: AttackTarget[];
  canIgnoreRange: boolean;
  disabledReason?: string | null;
  attackDisabledReason?: string | null;
  getSkillValue: (skillKey: string) => number;
  /** Quanto ferimentos e condições tiram do ataque (negativo = bônus); a lista não desconta isso. */
  penaltyOf?: (option: AttackOption, distance: number | null) => number;
  onAttack: (option: AttackOption, targetId: string, bodyTarget: BodyTarget) => void;
  onDefend: () => void;
  trigger?: ReactNode;
  /** Tela Agir: alvo e arma já escolhidos; só o golpe fica recolhido. */
  simple?: boolean;
}) {
  const [open, setOpen] = useState(false);
  /** Trava do clique duplo: a janela ainda recebe toques enquanto fecha. */
  const sent = useRef(false);
  const [optId, setOptId] = useState("");
  const [bodyTarget, setBodyTarget] = useState<BodyTarget>("torso");
  const [targetId, setTargetId] = useState("");
  const [maneuver, setManeuver] = useState<string | null>(null);
  const [improvising, setImprovising] = useState(false);
  const [improvSkill, setImprovSkill] = useState<string>(COMBAT_SKILLS[0].key);
  const [improvSides, setImprovSides] = useState(6);
  const [improvRange, setImprovRange] = useState(1);
  const [attackSource, setAttackSource] = useState("all");
  const [improvEffect, setImprovEffect] =
    useState<(typeof EFFECT_CONDITIONS)[number]["value"]>("none");
  const availableOptions = options.filter(
    (option) => attackSource === "all" || option.kind === attackSource,
  );
  const opt =
    availableOptions.find((o) => o.id === optId) ??
    (simple ? defaultAttack(options, targets) : availableOptions[0]);
  const improvSkillDetails = COMBAT_SKILLS.find((skill) => skill.key === improvSkill);
  const improvisedOption: AttackOption = {
    id: "improvised",
    name: "Ataque improvisado",
    kind: "basic",
    hitBonus: getSkillValue(improvSkill),
    hitDice: 2,
    range: improvRange,
    skillKey: improvSkill,
    damage: { count: 1, sides: improvSides, bonus: 0 },
    effectCondition: improvEffect,
    ...(improvSkillDetails ? { note: improvSkillDetails.name } : {}),
  };
  const maneuvers = improvising ? [] : maneuversFor(opt);
  const chosenManeuver = maneuvers.find((m) => m.key === maneuver);
  const selectedOption = improvising
    ? improvisedOption
    : opt && applyManeuver(opt, chosenManeuver?.key ?? null);
  /** Rajada pede 3 munições: sem elas o golpe fica apagado. */
  const lacksAmmo = (key: string) => {
    if (!opt || (opt.usesMax ?? 0) <= 0) return false;
    return (opt.usesCurrent ?? 0) < (applyManeuver(opt, key).usesCost ?? 1);
  };
  const inRange = (target: AttackTarget) =>
    target.distance !== null && target.distance <= (selectedOption?.range ?? 1);
  const selectedTarget =
    targets.find((target) => target.id === targetId) ?? targets.find(inRange) ?? targets[0];
  const bodyTargets =
    selectedTarget?.bodyTargets ??
    BODY_TARGETS.filter(({ key }) => key !== "general").map(({ key, label }) => ({
      target: key,
      label,
    }));
  const has = (target: BodyTarget) => bodyTargets.some((option) => option.target === target);
  const selectedBodyTarget: BodyTarget = has(bodyTarget)
    ? bodyTarget
    : has("torso")
      ? "torso"
      : has("general")
        ? "general"
        : (bodyTargets[0]?.target ?? "general");
  const aimLabel = bodyTargets.find((option) => option.target === selectedBodyTarget)?.label;
  const penalty =
    selectedOption && selectedTarget
      ? (penaltyOf?.(selectedOption, selectedTarget.distance) ?? 0)
      : 0;
  const penaltyText =
    penalty > 0
      ? `−${penalty} no ataque por ferimento ou condição`
      : `+${-penalty} no ataque por condição`;
  const mindBlock = selectedOption?.dominates ? selectedTarget?.noDominate : null;
  const canAttackSelected =
    !!selectedTarget &&
    !!selectedOption &&
    (inRange(selectedTarget) || canIgnoreRange || selectedTarget.distance === null) &&
    !mindBlock &&
    !attackDisabledReason;

  /** Na tela Agir, armas vêm antes de soco e chute. */
  const listed = simple
    ? [...availableOptions].sort((a, z) => Number(a.kind === "basic") - Number(z.kind === "basic"))
    : availableOptions;
  const optionBlock = !improvising && (
    <div className="grid grid-cols-1 gap-1.5">
      {!simple && (
        <label className="mb-1 block max-w-xs space-y-1">
          <span className="label-caps text-muted-foreground">Origem do ataque</span>
          <select
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
            value={attackSource}
            onChange={(event) => setAttackSource(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="weapon">Arma equipada</option>
            <option value="basic">Natural / desarmado</option>
            <option value="custom">Habilidade / sobrenatural</option>
          </select>
        </label>
      )}
      {listed.map((o) => {
        const empty = (o.usesMax ?? 0) > 0 && (o.usesCurrent ?? 0) <= 0;
        return (
          <button
            key={o.id}
            type="button"
            disabled={empty || !!attackDisabledReason}
            onClick={() => {
              setOptId(o.id);
              setManeuver(null);
            }}
            className={cn(
              "flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm",
              opt?.id === o.id ? "border-primary bg-primary/10" : "border-border",
              (empty || attackDisabledReason) && "opacity-50",
            )}
          >
            {o.imageUrl ? (
              <img src={o.imageUrl} alt="" className="size-8 shrink-0 rounded object-cover" />
            ) : null}
            <span className="min-w-0">
              <b>{o.name}</b>
              {o.note && (
                <span
                  className={cn("text-xs text-muted-foreground", simple ? "line-clamp-2" : "ml-1")}
                >
                  {o.note}
                </span>
              )}
            </span>
            <span className="text-right text-xs text-muted-foreground">
              {o.hitBonus >= 0 ? "+" : "−"}
              {Math.abs(o.hitBonus)} · {dmgText(o.damage)} · {o.range} casa{o.range > 1 ? "s" : ""}
              {(o.energyCost ?? 0) > 0 && ` · ${o.energyCost} energia`}
              {(o.usesMax ?? 0) > 0 && (
                <span className={cn("ml-1", empty && "text-destructive")}>
                  · {o.usesCurrent}/{o.usesMax}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
  const maneuverBlock = opt && maneuvers.length > 0 && (
    <fieldset className="min-w-0 space-y-1.5" disabled={!!attackDisabledReason}>
      <legend className="label-caps text-muted-foreground">Golpe (opcional)</legend>
      <div className="flex flex-wrap gap-1.5">
        {maneuvers.map((m) => {
          const active = chosenManeuver?.key === m.key;
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={active}
              disabled={lacksAmmo(m.key)}
              onClick={() => setManeuver(active ? null : m.key)}
              className={cn(
                "min-h-9 rounded-md border px-2.5 py-1 text-sm disabled:opacity-40",
                active ? "border-primary bg-primary/10" : "border-border",
              )}
            >
              <b>{m.name}</b>{" "}
              <span className="text-xs text-muted-foreground">{maneuverCost(m, opt)} energia</span>
            </button>
          );
        })}
      </div>
      {chosenManeuver && selectedOption && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {chosenManeuver.text} Ataque: {selectedOption.hitBonus >= 0 ? "+" : ""}
          {selectedOption.hitBonus}
          {selectedOption.noDamage ? "" : ` · ${dmgText(selectedOption.damage)}`}
        </p>
      )}
    </fieldset>
  );
  const improviseBlock = improvising && (
    <section className="grid gap-3 rounded-md border border-primary/30 bg-muted/20 p-3 sm:grid-cols-4">
      <label className="space-y-1">
        <span className="label-caps text-muted-foreground">Atributo / perícia</span>
        <select
          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          value={improvSkill}
          onChange={(event) => setImprovSkill(event.target.value)}
        >
          {COMBAT_SKILLS.map((skill) => (
            <option key={skill.key} value={skill.key}>
              {skill.name}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1">
        <span className="label-caps text-muted-foreground">Dado de dano</span>
        <select
          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          value={improvSides}
          onChange={(event) => setImprovSides(Number(event.target.value))}
        >
          {[4, 6, 8, 10, 12].map((sides) => (
            <option key={sides} value={sides}>
              1d{sides}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1">
        <span className="label-caps text-muted-foreground">Alcance</span>
        <select
          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          value={improvRange}
          onChange={(event) => setImprovRange(Number(event.target.value))}
        >
          <option value={1}>Adjacente</option>
          <option value={3}>Arremesso curto (3)</option>
          <option value={6}>Arremesso longo (6)</option>
        </select>
      </label>
      <label className="space-y-1">
        <span className="label-caps text-muted-foreground">Efeito</span>
        <select
          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          value={improvEffect}
          onChange={(event) => setImprovEffect(event.target.value as typeof improvEffect)}
        >
          {EFFECT_CONDITIONS.map((effect) => (
            <option key={effect.value} value={effect.value}>
              {effect.label}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
  const targetBlock = selectedOption && (
    <div className="space-y-1.5">
      <p className="label-caps text-muted-foreground">Alvo</p>
      {targets.length === 0 && (
        <p className="text-sm text-muted-foreground">Ninguém para atacar.</p>
      )}
      {targets.map((t) => {
        const targetIsInRange = inRange(t);
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={selectedTarget?.id === t.id}
            disabled={!!attackDisabledReason}
            onClick={() => setTargetId(t.id)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-sm",
              selectedTarget?.id === t.id
                ? "border-primary bg-primary/10"
                : targetIsInRange
                  ? "border-destructive/60 hover:bg-destructive/10"
                  : "border-border",
              attackDisabledReason && "cursor-not-allowed opacity-40",
            )}
          >
            <Avatar src={t.avatar} name={t.name} tone={t.tone} className="size-7 text-[10px]" />
            <span className="min-w-0 flex-1 font-semibold">{t.name}</span>
            <span className="text-xs text-muted-foreground">
              {t.distance === null
                ? "sem posição no grid"
                : targetIsInRange
                  ? `${t.distance} casa${t.distance > 1 ? "s" : ""}`
                  : `${t.distance} casa${t.distance > 1 ? "s" : ""} — Fora de alcance${canIgnoreRange ? " (mestre)" : ""}`}
              {!!t.cover && selectedOption && coverCounts(selectedOption, t.distance) && (
                <span className="block font-semibold text-warning">Cobertura +{t.cover}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
  // Contra Vontade é mental contra mental: não há onde mirar.
  const noAim = selectedOption?.resistanceType === "Vontade";
  const aimBlock = selectedOption && selectedTarget && !noAim && (
    <div className="space-y-1.5">
      <p className="label-caps text-muted-foreground">Onde mirar</p>
      <BodyAim
        options={bodyTargets}
        value={selectedBodyTarget}
        onChange={setBodyTarget}
        wounds={selectedTarget.wounds ?? {}}
        shape={selectedTarget.shape === undefined ? "human" : selectedTarget.shape}
        isMonster={selectedTarget.tone === "monster"}
        harmless={
          !!selectedOption.noDamage ||
          selectedOption.damageType === "Mental" ||
          selectedOption.damageType === "Social/Moral"
        }
      />
      {selectedOption.findsInfected && selectedBodyTarget === "head" && (
        <p className="text-sm text-primary">
          Mira Fúngica: em contaminados, a cabeça perde a dificuldade extra.
        </p>
      )}
    </div>
  );
  const attackButton = selectedOption && selectedTarget && (
    <Button
      variant="paint"
      className="h-auto min-h-9 w-full whitespace-normal"
      disabled={!canAttackSelected}
      onClick={() => {
        if (sent.current) return;
        sent.current = true;
        onAttack(selectedOption, selectedTarget.id, selectedBodyTarget);
        setOpen(false);
        setImprovising(false);
      }}
    >
      <Swords />
      {chosenManeuver
        ? `${chosenManeuver.name} em ${selectedTarget.name}`
        : `Atacar ${selectedTarget.name}`}
    </Button>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          sent.current = false;
          setTargetId("");
          setManeuver(null);
          // Sem mira esquecida da vez passada.
          setBodyTarget("torso");
          if (simple) {
            // Cada vez começa do melhor ataque para agora.
            setOptId("");
            setImprovising(false);
          }
        }
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label={`Atacar com ${attackerName}`}
          >
            <Swords />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-md grid-cols-1 overflow-y-auto [overflow-wrap:anywhere]">
        <DialogHeader>
          <DialogTitle>{simple ? "Atacar" : `Ação de ${attackerName}`}</DialogTitle>
          <DialogDescription>
            {simple
              ? "Alvo, parte do corpo e golpe."
              : "Ataque, alvo e parte do corpo. Um golpe forte fere a parte atingida."}
          </DialogDescription>
        </DialogHeader>
        {disabledReason ? (
          <p className="rounded border border-border bg-muted/40 p-3 text-sm">{disabledReason}</p>
        ) : (
          <div className="min-w-0 space-y-4">
            {attackDisabledReason && (
              <p className="rounded border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                {attackDisabledReason}
              </p>
            )}
            {simple ? (
              <>
                {targetBlock}
                {aimBlock}
                {optionBlock}
                {improviseBlock}
                {maneuvers.length > 0 && (
                  <details key={String(open)} className="rounded-md border border-border px-3">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
                      Golpe (opcional)
                    </summary>
                    <div className="pb-3">{maneuverBlock}</div>
                  </details>
                )}
                {/* Sempre à vista, mesmo com a lista de armas comprida. */}
                <div className="sticky -bottom-6 z-10 -mx-1 space-y-2 border-t border-border bg-background px-1 py-3">
                  {selectedTarget && !canAttackSelected && !attackDisabledReason && (
                    <p className="text-sm text-warning" role="status">
                      {mindBlock ? (
                        `${selectedTarget.name}: ${mindBlock}.`
                      ) : (
                        <>
                          {selectedTarget.name} está longe demais para {selectedOption?.name}.{" "}
                          {improvising
                            ? "Exige mais alcance ou aproximação."
                            : "Exige aproximação ou outra arma."}
                        </>
                      )}
                    </p>
                  )}
                  {selectedOption && selectedTarget && canAttackSelected && (
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                      {selectedOption.name}
                      {noAim ? "" : ` · ${aimLabel}`}
                      {penalty !== 0 && (
                        <span className={penalty > 0 ? "text-warning" : "text-success"}>
                          {" "}
                          · {penaltyText}
                        </span>
                      )}
                    </p>
                  )}
                  {attackButton}
                </div>
              </>
            ) : (
              <>
                {optionBlock}
                {maneuverBlock}
                {improviseBlock}
                {targetBlock}
                {aimBlock}
                {penalty !== 0 && (
                  <p className={cn("text-sm", penalty > 0 ? "text-warning" : "text-success")}>
                    {penaltyText}
                  </p>
                )}
                {attackButton}
              </>
            )}

            {!simple && (
              <Button
                variant="outline"
                className="h-auto min-h-9 w-full whitespace-normal"
                onClick={() => {
                  if (sent.current) return;
                  sent.current = true;
                  onDefend();
                  setOpen(false);
                }}
              >
                <Shield /> Defender (+2 defesa e esquiva até a próxima vez)
              </Button>
            )}
            <Button
              variant={improvising ? "secondary" : "outline"}
              className="w-full"
              onClick={() => setImprovising((value) => !value)}
            >
              {improvising ? "Voltar aos ataques cadastrados" : "Ataque improvisado"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
