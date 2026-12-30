import { ChevronRight, Crosshair, Plus, Swords, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { InlineField } from "@/components/rpg/InlineField";
import { WeaponTraitPicker, WeaponTraitTags } from "@/components/rpg/WeaponTraits";
import { WeaponModSlots } from "@/components/rpg/WeaponMods";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMasterAuth } from "@/context/MasterAuthContext";
import type { useSheetMutations } from "@/hooks/use-sheet-mutations";
import { Stepper } from "@/components/rpg/Stepper";
import { attackOptionsForCharacter } from "@/lib/combat";
import { damageText } from "@/lib/damage";
import { isCustomAttack, parseWeaponToAttack } from "@/lib/custom-attacks";
import type { CharacterSheet, Weapon } from "@/lib/rpg-queries";
import { ALL_SKILLS } from "@/lib/skills";
import { modEffects, moddedWeapon, modsOf, reloadName } from "@/lib/weapon-mods";
import { cn } from "@/lib/utils";
import { weaponTraits } from "@/lib/weapon-traits";

type Mutations = ReturnType<typeof useSheetMutations>;
type WeaponPatch = Omit<Parameters<Mutations["updateWeapon"]["mutate"]>[0], "id">;

const EMPTY = {
  name: "",
  weapon_type: "",
  damage: "",
  ammo: "",
  notes: "",
  image_url: "",
  hand_slot: "right",
};

const isDamage = (text: string) => /^(\d*d\d+([+-]\d+)?|\d+)$/i.test(text.replace(/\s/g, ""));

export function WeaponsSection({
  sheet,
  mutations,
  fighting,
}: {
  sheet: CharacterSheet;
  mutations: Mutations;
  /** Em combate, recarregar é ação da tela Agir e gasta o turno. */
  fighting: boolean;
}) {
  const { isMaster } = useMasterAuth();
  const [form, setForm] = useState(EMPTY);
  const [openId, setOpenId] = useState<string | null>(null);
  /** A arma aberta tinha munição escrita: o campo fica mesmo depois de apagar o texto. */
  const [ammoOpen, setAmmoOpen] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (form.damage.trim() && !isDamage(form.damage)) {
      toast.error('Dano inválido. Formato: 2d6+1.');
      return;
    }
    mutations.addWeapon.mutate(
      { ...form, name: form.name.trim() },
      {
        onSuccess: () => {
          setForm(EMPTY);
          toast.success("Arma guardada no arsenal.");
        },
      },
    );
  };

  const save = (w: Weapon, patch: WeaponPatch) =>
    mutations.updateWeapon.mutate({ id: w.id, ...patch });
  const saveField = (
    w: Weapon,
    field: "name" | "image_url" | "damage" | "weapon_type",
    v: string,
  ) => {
    // Arma antiga é deduzida pelo nome: marca as características, para o nome não mudar os golpes.
    if (field === "name") return rename(w, v);
    if (field === "damage" && !isDamage(v)) {
      toast.error('Dano inválido. Formato: 2d6+1.');
      return false;
    }
    return save(w, { [field]: v });
  };
  const rename = (w: Weapon, name: string) =>
    save(w, { name, ...("traits" in w ? { traits: weaponTraits(w) } : {}) });
  const weapons = sheet.weapons.filter((w) => !isCustomAttack(w));
  /** Remover a arma leva junto as peças e inutiliza os ataques ligados a ela. */
  const removalText = (w: Weapon) => {
    const mods = modsOf(w).map((m) => m.name);
    const attacks = sheet.weapons
      .filter((x) => isCustomAttack(x) && parseWeaponToAttack(x).linkedWeaponId === w.id)
      .map((x) => x.name);
    return [
      `Remover ${w.name} do arsenal?`,
      mods.length ? `As melhorias somem junto: ${mods.join(", ")}. Só se salvam se forem retiradas antes.` : "",
      attacks.length ? `Estes ataques param de funcionar: ${attacks.join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  };

  // Os mesmos números que o menu Atacar usa em combate.
  const options = attackOptionsForCharacter(
    {
      characters: [sheet.character],
      skills: sheet.skills,
      backpack: sheet.backpack,
      body: sheet.body,
      weapons: sheet.weapons,
    },
    sheet.character.id,
  );
  const opened = weapons.find((w) => w.id === openId) ?? null;

  const summary = (w: Weapon) => {
    if (w.hand_slot === "ground") return "No chão: recuperação pelo mapa";
    const o = options.find((x) => x.id === w.id);
    if (!o) return w.damage;
    return [
      `Acerto ${o.hitBonus < 0 ? "−" : "+"}${Math.abs(o.hitBonus)}`,
      `dano ${damageText(o.damage)}`,
      `${o.range} casa${o.range === 1 ? "" : "s"}`,
    ].join(" · ");
  };
  const usesName = (w: Weapon) => (w.range > 1 ? "Munição" : "Durabilidade");

  const newWeapon = (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end"
    >
      {(
        [
          ["name", "Nome", "Ex.: Revólver Kiejl"],
          ["weapon_type", "Tipo", "Fogo, branca…"],
          ["damage", "Dano", "1d6+2"],
          ["image_url", "Imagem (link)", "https://..."],
        ] as const
      ).map(([field, label, placeholder]) => (
        <label key={field} className="space-y-1.5">
          <span className="label-caps text-muted-foreground">{label}</span>
          <Input
            type={field === "image_url" ? "url" : "text"}
            placeholder={placeholder}
            value={form[field]}
            onChange={(e) => setForm({ ...form, [field]: e.target.value })}
            required={field === "name"}
          />
        </label>
      ))}
      <Button type="submit" variant="paint" disabled={mutations.addWeapon.isPending}>
        <Plus /> Guardar
      </Button>
    </form>
  );

  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold uppercase">Armas</h2>
      {weapons.length === 0 ? (
        <EmptyState
          icon={<Crosshair />}
          text={
            isMaster
              ? "Nenhuma arma ainda."
              : "Nenhuma arma no inventário."
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card shadow-paint">
          {weapons.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                className="print-row flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted/40"
                onClick={() => {
                  setOpenId(w.id);
                  setAmmoOpen(!!w.ammo);
                }}
              >
                <WeaponIcon weapon={w} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">
                    {w.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">{summary(w)}</span>
                </span>
                {w.uses_max > 0 && (
                  <span
                    className={cn(
                      "tabular text-sm font-semibold",
                      w.uses_current <= 0 && "text-destructive",
                    )}
                    aria-label={`${usesName(w)}: ${w.uses_current} de ${modEffects(w).usesMax}`}
                  >
                    {w.uses_current}/{modEffects(w).usesMax}
                  </span>
                )}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {isMaster && (
        <details className="print:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">
            Criar uma arma
          </summary>
          <div className="mt-2">{newWeapon}</div>
        </details>
      )}

      <Dialog open={!!opened} onOpenChange={(open) => !open && setOpenId(null)}>
        {opened && (
          <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3 text-left">
                <WeaponIcon weapon={opened} />
                <span className="min-w-0">{opened.name}</span>
              </DialogTitle>
              <DialogDescription className="text-left text-base">
                {summary(opened)}
              </DialogDescription>
            </DialogHeader>
            <WeaponTraitTags traits={weaponTraits(moddedWeapon(opened))} />
            <p className="text-sm text-muted-foreground">
              Acerta com {ALL_SKILLS.find((s) => s.key === opened.skill_key)?.name ?? "perícia"}.
            </p>

            {opened.uses_max > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className={cn(opened.uses_current <= 0 && "text-destructive")}>
                  {usesName(opened)}{" "}
                  <b className="tabular">
                    {opened.uses_current}/{modEffects(opened).usesMax}
                  </b>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={
                    mutations.updateWeapon.isPending ||
                    (fighting && !isMaster) ||
                    opened.uses_current >= modEffects(opened).usesMax
                  }
                  onClick={() => save(opened, { uses_current: modEffects(opened).usesMax })}
                >
                  {reloadName(opened)}
                </Button>
                {fighting && !isMaster && (
                  <p className="w-full text-sm text-muted-foreground">
                    Em combate, {reloadName(opened).toLowerCase()} fica em Agir → Outras ações e
                    consome o turno.
                  </p>
                )}
              </div>
            )}

            {opened.hand_slot !== "ground" && (
              <label className="flex items-center justify-between gap-3">
                <span>Onde está</span>
                <select
                  className="h-11 rounded-md border border-border bg-background px-2"
                  value={opened.hand_slot}
                  onChange={(event) => save(opened, { hand_slot: event.target.value })}
                >
                  <option value="right">Mão direita</option>
                  <option value="left">Mão esquerda</option>
                  <option value="offhand">Mão secundária</option>
                  <option value="two_hands">Duas mãos</option>
                </select>
              </label>
            )}

            <WeaponModSlots weapon={opened} backpack={sheet.backpack} owner={sheet.character} />

            {/* Munição escrita à mão nas armas antigas, sem contador. */}
            {opened.uses_max === 0 && (isMaster || opened.ammo || ammoOpen) && (
              <label className="block">
                <span className="text-sm text-muted-foreground">Munição</span>
                <InlineField
                  key={`ammo-${opened.id}`}
                  label="Munição da arma"
                  value={opened.ammo}
                  onSave={(v) => save(opened, { ammo: v })}
                  className="h-11 border-border"
                />
              </label>
            )}

            <label className="block">
              <span className="text-sm text-muted-foreground">Anotações</span>
              <InlineField
                key={opened.id}
                label="Anotações da arma"
                value={opened.notes}
                placeholder="História, detalhes…"
                onSave={(v) => save(opened, { notes: v })}
                className="h-11 border-border"
              />
            </label>

            <details>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">
                {isMaster ? "Mudar a arma" : "Mudar nome e imagem"}
              </summary>
              <div className="mt-2 grid grid-cols-2 gap-3" key={opened.id}>
                {(isMaster
                  ? ([
                      ["name", "Nome"],
                      ["image_url", "Imagem (link)"],
                      ["damage", "Dano"],
                      ["weapon_type", "Tipo"],
                    ] as const)
                  : ([
                      ["name", "Nome"],
                      ["image_url", "Imagem (link)"],
                    ] as const)
                ).map(([field, label]) => (
                  <label key={field} className="space-y-1">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <InlineField
                      label={`${label} da arma`}
                      value={opened[field]}
                      required={field === "name"}
                      onSave={(v) => saveField(opened, field, v)}
                      className="h-11 border-border"
                    />
                  </label>
                ))}
                {isMaster && (
                  <>
                    <label className="col-span-2 space-y-1">
                      <span className="text-sm text-muted-foreground">Perícia para acertar</span>
                      <select
                        className="h-10 w-full rounded-md border border-border bg-background px-2"
                        value={opened.skill_key}
                        onChange={(e) => save(opened, { skill_key: e.target.value })}
                      >
                        {ALL_SKILLS.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="space-y-1">
                      <span className="text-sm text-muted-foreground">Alcance (casas)</span>
                      <Stepper
                        label="alcance"
                        value={opened.range}
                        min={1}
                        max={30}
                        onChange={(v) => save(opened, { range: v })}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-sm text-muted-foreground">
                        {usesName(opened)} máx. (0 = infinita)
                      </span>
                      <Stepper
                        label="usos máximos"
                        value={opened.uses_max}
                        min={0}
                        max={999}
                        onChange={(v) =>
                          save(opened, {
                            uses_max: v,
                            uses_current: Math.min(
                              opened.uses_current || v,
                              modEffects({ ...opened, uses_max: v }).usesMax,
                            ),
                          })
                        }
                      />
                    </div>
                    {opened.uses_max > 0 && (
                      <div className="space-y-1">
                        <span className="text-sm text-muted-foreground">
                          {usesName(opened)} agora
                        </span>
                        <Stepper
                          label="usos restantes"
                          value={opened.uses_current}
                          min={0}
                          max={modEffects(opened).usesMax}
                          onChange={(v) => save(opened, { uses_current: v })}
                        />
                      </div>
                    )}
                    <div className="col-span-2">
                      <WeaponTraitPicker
                        traits={weaponTraits(opened)}
                        onChange={(traits) => save(opened, { traits })}
                      />
                    </div>
                  </>
                )}
              </div>
            </details>

            <Button
              variant="ghost"
              className="h-11 text-destructive"
              onClick={() => {
                if (!confirm(removalText(opened))) return;
                mutations.deleteWeapon.mutate(opened.id);
                setOpenId(null);
              }}
            >
              <Trash2 /> Jogar fora
            </Button>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

function WeaponIcon({ weapon }: { weapon: Weapon }) {
  const Icon = weapon.range > 1 ? Crosshair : Swords;
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted">
      {weapon.image_url ? (
        <img src={weapon.image_url} alt="" className="size-full object-cover" />
      ) : (
        <Icon className="size-5 text-primary" />
      )}
    </span>
  );
}

export function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border py-14 text-muted-foreground [&_svg]:size-8">
      {icon}
      <p className="italic">{text}</p>
    </div>
  );
}
