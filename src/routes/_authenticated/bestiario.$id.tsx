import { useMemo } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Crown, Dices, Lock, Swords, Trash2 } from "lucide-react";

import { CreatureArt } from "@/components/rpg/CreatureArt";
import { AvatarUpload } from "@/components/rpg/AvatarUpload";
import { InlineField } from "@/components/rpg/InlineField";
import { SheetLootSection } from "@/components/rpg/Loot";
import { MasterUnlockModal } from "@/components/rpg/MasterUnlockModal";
import { MoneyField } from "@/components/rpg/MoneyField";
import { MonsterNaturePicker, MonsterTraitList } from "@/components/rpg/MonsterNature";
import { MonsterBodyEditor } from "@/components/rpg/MonsterBodyEditor";
import { MonsterAttacksSection } from "@/components/rpg/MonsterAttacksSection";
import { regardText, SidePicker, SideTag } from "@/components/rpg/Sides";
import { Stepper } from "@/components/rpg/Stepper";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { openSide } from "@/lib/sides";
import { isNpc, publicDescription } from "@/lib/npc-generator";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { useMonsters } from "@/hooks/use-monsters";
import { ATTRIBUTE_THEME } from "@/lib/attribute-theme";
import { attackOptionsForMonster, MONSTER_LIMITS } from "@/lib/combat";
import { damageText } from "@/lib/damage";
import { parseMonsterAttacks, getSkillLabel } from "@/lib/custom-attacks";
import { hasNature, natureName, withTraits } from "@/lib/monster-nature";
import { hasLoot } from "@/lib/loot";
import { logRolls } from "@/lib/roll-log";
import { charactersQuery, monstersQuery } from "@/lib/rpg-queries";
import { defaultMonsterBodyParts, monsterBodyLabel, monsterBodyType } from "@/lib/monster-body";
import { ATTRIBUTES, ATTRIBUTE_MAX, ATTRIBUTE_MIN, roll2d6 } from "@/lib/skills";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/bestiario/$id")({
  loader: async ({ context, params }) => {
    const list = await context.queryClient.ensureQueryData(monstersQuery);
    const m = list.find((x) => x.id === params.id);
    if (!m) throw notFound();
    return { name: m.name };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Bestiário` : "Monstro — Bestiário";
    return {
      meta: [
        { title },
        {
          name: "description",
          content:
            "Perfil do monstro: quem era antes, atributos, PV, defesa, ataques e habilidades.",
        },
        { property: "og:title", content: title },
        {
          property: "og:description",
          content: "Perfil de monstro do bestiário do Eco dos Caídos.",
        },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-5xl font-bold uppercase">Monstro não encontrado</h1>
      <Button asChild variant="paint">
        <Link to="/bestiario">Voltar ao bestiário</Link>
      </Button>
    </main>
  ),
  component: MonsterPage,
});

const STATS = [
  { key: "hp_max", label: "PV", ...MONSTER_LIMITS.hp },
  { key: "defense", label: "Defesa", ...MONSTER_LIMITS.defense },
  { key: "attack_bonus", label: "Ataque", ...MONSTER_LIMITS.attack },
  { key: "initiative_bonus", label: "Iniciativa", ...MONSTER_LIMITS.initiative },
] as const;

function MonsterPage() {
  const { id } = Route.useParams();
  const { data: monsters } = useSuspenseQuery(monstersQuery);
  const { update, remove } = useMonsters();
  const { isMaster } = useMasterAuth();
  const { data: characters = [] } = useQuery(charactersQuery);
  /** Números do inimigo são do mestre; companheiro é livro aberto. */
  const open = isMaster || characters.some((c) => c.companion_id === id);
  const navigate = useNavigate();
  const m = monsters.find((x) => x.id === id);
  const bodyType = m?.body_type ?? "human";
  const bodyParts = useMemo(
    () => m?.body_parts ?? defaultMonsterBodyParts(monsterBodyType(bodyType)),
    [bodyType, m?.body_parts],
  );
  if (!m) return null;

  const save = (patch: Parameters<typeof update.mutate>[0]["patch"]) => {
    if (!isMaster) return;
    update.mutate({ id, patch });
  };
  const roll = (label: string, mod: number) =>
    void logRolls([
      { characterId: null, characterName: m.name, label, result: roll2d6(mod, null) },
    ]);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-6 md:py-8">
      {!isMaster ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/80 bg-card/60 p-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Lock className="size-3.5 text-primary" /> Visualização de monstro (Edição e exclusão
            restritas ao mestre)
          </span>
          <MasterUnlockModal
            trigger={
              <Button size="sm" variant="outline" className="h-7 text-xs">
                Desbloquear Mestre
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Crown className="size-3.5" /> Modo Mestre: Edição e controle liberados
        </div>
      )}

      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link to="/bestiario">
            <ArrowLeft /> Bestiário
          </Link>
        </Button>
        {isMaster && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => {
              if (!confirm(`Apagar ${m.name}? Ele sai também do combate.`)) return;
              remove.mutate(id);
              navigate({ to: "/bestiario" });
            }}
          >
            <Trash2 /> Apagar monstro
          </Button>
        )}
      </div>

      <header className="flex items-center gap-4 border-b border-border pb-6 md:gap-6">
        <AvatarUpload
          src={m.avatar_url}
          name={m.name}
          tone="monster"
          onChange={(v) => save({ avatar_url: v })}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="label-caps px-1 text-destructive">{isNpc(m.description) ? "NPC" : "Monstro"}</p>
          <InlineField
            label="Nome do monstro"
            value={m.name}
            required
            onSave={(v) => save({ name: v })}
            className="h-auto px-1 font-display text-4xl font-bold uppercase leading-none md:text-6xl"
          />
          <InlineField
            label="Quem era antes"
            value={m.former_life}
            placeholder="Quem era antes? Ex.: Estivador do porto, pai de dois"
            onSave={(v) => save({ former_life: v })}
            className="px-1 italic"
          />
          <SideTag side={openSide(m)} className="px-1" />
          {/* O que ele tem no bolso só aparece quando a bolsa cai. */}
          {isMaster && (
            <MoneyField
              value={m.money}
              canEdit
              onSave={(v) => save({ money: v })}
              className="mt-1"
            />
          )}
        </div>
      </header>

      {open && hasNature(m) && (
        <section className="space-y-3 rounded-lg border border-border bg-card p-5 shadow-paint">
          <h2 className="text-xl font-bold uppercase">Tipo e traços: {natureName(m)}</h2>
          {"boss" in m && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={m.boss}
                onChange={(e) => save({ boss: e.target.checked })}
              />
              Chefe (XP maior ao cair)
            </label>
          )}
          {isMaster ? (
            <>
              <MonsterNaturePicker
                nature={m.nature}
                traits={m.traits ?? []}
                onChange={(nature, traits) => save({ nature, traits })}
              />
              <p className="text-xs text-muted-foreground">
                Os traços somam sozinhos nas lutas. Quem já está em cena mantém o ataque e a defesa
                com que entrou.
              </p>
            </>
          ) : (
            <MonsterTraitList nature={m.nature} traits={m.traits ?? []} />
          )}
        </section>
      )}

      {isMaster && "side" in m && (
        <section className="space-y-3 rounded-lg border border-border bg-card p-5 shadow-paint">
          <h2 className="text-xl font-bold uppercase">Lado</h2>
          <SidePicker value={m.side} onChange={(side) =>
              // Sem lado não há o que mostrar: o próximo lado começa em segredo.
              save({ side, ...(!side && "side_open" in m ? { side_open: false } : {}) })
            }
          />
          {m.side && "side_open" in m && (
            <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 font-semibold">
              <Switch
                checked={m.side_open}
                onCheckedChange={(side_open) => save({ side_open })}
              />
              Lado aparente
            </label>
          )}
          <p className="text-sm text-muted-foreground">
            {m.side ? `Hoje, ${regardText(m.side, characters)}. ` : ""}
            {openSide(m)
              ? "A mesa vê o lado no Bestiário, na luta e em Convencer."
              : "Só o mestre vê o lado. A mesa descobre a simpatia ao tentar Convencer."}
          </p>
        </section>
      )}

      <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
        <div className="mb-3">
          <h2 className="text-xl font-bold uppercase">Anatomia</h2>
          <p className="text-sm text-muted-foreground">
            {monsterBodyLabel(bodyType)} · {bodyParts.length}{" "}
            {bodyParts.length === 1 ? "parte" : "partes"}
          </p>
        </div>
        {isMaster ? (
          <MonsterBodyEditor
            bodyType={bodyType}
            bodyParts={bodyParts}
            isSaving={update.isPending}
            onSave={(body_type, body_parts) => save({ body_type, body_parts })}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            <CreatureArt
              bodyType={bodyType}
              bodyParts={bodyParts}
              className="mx-auto mb-2 w-full max-w-md"
            />
            {bodyParts.map((part) => (
              <span
                key={part}
                className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground"
              >
                {part}
              </span>
            ))}
          </div>
        )}
      </section>

      {open && (
      <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold uppercase">Combate</h2>
          <Button variant="paint" onClick={() => roll("Ataque", withTraits(m).attack_bonus)}>
            <Swords /> Rolar ataque
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {STATS.map((s) => (
            <div
              key={s.key}
              className="flex flex-col items-center gap-1 rounded-md border border-border p-3"
            >
              <span className="label-caps text-muted-foreground">{s.label}</span>
              <Stepper
                size="lg"
                label={s.label}
                value={m[s.key]}
                min={s.min}
                max={s.max}
                onChange={(v) => save({ [s.key]: v })}
              />
            </div>
          ))}
        </div>
        <div className="mt-4 border-t border-border pt-3">
          <h3 className="label-caps mb-2 text-muted-foreground">Redução de dano por região</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["armor_head", "Cabeça"],
                ["armor_torso", "Peito / tronco"],
                ["armor_arms", "Braços"],
                ["armor_legs", "Pernas"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-1 rounded-md border border-border p-2">
                <span className="label-caps text-muted-foreground">{label} · RD</span>
                <Stepper
                  label={`RD ${label}`}
                  value={m[key]}
                  min={0}
                  max={20}
                  onChange={(value) => save({ [key]: value })}
                />
              </div>
            ))}
          </div>
        </div>
      </section>
      )}

      {isMaster && hasLoot(m) && (
        <SheetLootSection loot={m.loot}
          money={m.money} onSave={(loot) => save({ loot })} />
      )}

      {open && (
      <section>
        <h2 className="mb-1 text-2xl font-bold uppercase">O que restou da pessoa</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Atributos como os dos jogadores. Rolagem = 2d6 + atributo. O maior entre Intelecto e
          Psique é o mental dele: resiste a Intimidar, Convencer e ataques contra Vontade. Com os
          dois em 1, conta como 3.
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {ATTRIBUTES.map((a) => {
            const t = ATTRIBUTE_THEME[a.key];
            return (
              <div
                key={a.key}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-lg border p-3",
                  t.border,
                  t.panel,
                )}
              >
                <span className={cn("label-caps", t.text)}>{a.name}</span>
                <Stepper
                  label={a.name}
                  value={m[a.key]}
                  min={ATTRIBUTE_MIN}
                  max={ATTRIBUTE_MAX}
                  onChange={(v) => save({ [a.key]: v })}
                />
                <Button size="sm" variant={t.button} onClick={() => roll(a.name, m[a.key])}>
                  <Dices /> Rolar
                </Button>
              </div>
            );
          })}
        </div>
      </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        {(
          [
            ["description", "Descrição", "Aparência, cheiro, como se move…"],
            ["abilities", "Habilidades", "Ex.: Regenera 2 PV por rodada"],
          ] as const
        )
          .filter(([key]) => open || key !== "abilities")
          .map(([key, label, ph]) => (
          <div key={key} className="rounded-lg border border-border bg-card p-4 shadow-paint">
            <p className="label-caps mb-2 text-primary">{label}</p>
            {isMaster ? (
              <InlineField
                multiline
                label={label}
                value={m[key]}
                placeholder={ph}
                onSave={(v) => save({ [key]: v })}
                className="min-h-28 border-border"
              />
            ) : (
              <p className="min-h-28 whitespace-pre-line text-sm">{publicDescription(m[key])}</p>
            )}
          </div>
        ))}
      </section>

      {/* Ataques: mestre configura com UI estruturada; jogadores vêem resumo */}
      {isMaster ? (
        <MonsterAttacksSection monster={m} onSave={(serialized) => save({ attacks: serialized })} />
      ) : open && (
        <section className="rounded-lg border border-border bg-card p-5">
          <p className="label-caps mb-1 text-destructive">Ataques do Monstro</p>
          <h2 className="mb-3 text-2xl font-bold uppercase">Ações de Combate</h2>
          {(() => {
            const atks = parseMonsterAttacks(m.id, m.attacks);
            const options = attackOptionsForMonster(m.id, m.attacks, m.attack_bonus);
            if (atks.length === 0) {
              return (
                <p className="text-sm italic text-muted-foreground">
                  Nenhum ataque configurado pelo mestre.
                </p>
              );
            }
            return (
              <ul className="space-y-2">
                {atks.map((atk, i) => (
                  <li
                    key={atk.id}
                    className="flex items-start gap-3 rounded-lg border border-border bg-background/50 p-3"
                  >
                    <Swords className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <div>
                      <p className="font-display font-bold uppercase">{atk.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {getSkillLabel(atk.skillKey)} · {options[i] && damageText(options[i].damage)} · {atk.turnsCost}{" "}
                        {atk.turnsCost === 1 ? "turno" : "turnos"}
                      </p>
                      {atk.description && (
                        <p className="mt-0.5 text-xs italic text-foreground/70">
                          {atk.description}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            );
          })()}
        </section>
      )}
    </main>
  );
}
