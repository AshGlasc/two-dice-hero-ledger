import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Crown, Heart, Lock, Plus, Shield, Skull, Swords } from "lucide-react";
import { useState } from "react";

import { Avatar } from "@/components/rpg/AvatarUpload";
import { MasterUnlockModal } from "@/components/rpg/MasterUnlockModal";
import { MonsterNaturePicker } from "@/components/rpg/MonsterNature";
import { MonsterBodyPicker } from "@/components/rpg/MonsterBodyPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { useMonsters } from "@/hooks/use-monsters";
import type { TablesInsert } from "@/integrations/supabase/types";
import { SideTag } from "@/components/rpg/Sides";
import { openSide } from "@/lib/sides";
import { READY_INFECTED } from "@/lib/infected";
import { cn } from "@/lib/utils";
import { monsterBodyLabel } from "@/lib/monster-body";
import { hasNature, natureName, type Nature } from "@/lib/monster-nature";
import { isNpc } from "@/lib/npc-generator";
import { monstersQuery } from "@/lib/rpg-queries";
import { defaultMonsterBodyParts, type MonsterBodyType } from "@/lib/monster-body";

export const Route = createFileRoute("/_authenticated/bestiario/")({
  head: () => ({
    meta: [
      { title: "Bestiário — Eco dos Caídos" },
      {
        name: "description",
        content:
          "Bestiário do Eco dos Caídos: perfis dos monstros, quem eles eram antes, PV, defesa, ataques e habilidades.",
      },
      { property: "og:title", content: "Bestiário — Eco dos Caídos" },
      {
        property: "og:description",
        content: "Os monstros da mesa — e quem eles eram antes da transformação.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(monstersQuery),
  component: BestiaryPage,
});

/** Corpo sugerido para cada tipo; dá para trocar depois. */
const BODY_OF: Record<Nature, MonsterBodyType> = {
  human: "human",
  animal: "beast",
  fungal: "fungus",
};

function NewMonsterDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [bodyType, setBodyType] = useState<MonsterBodyType>("human");
  const [bodyParts, setBodyParts] = useState(defaultMonsterBodyParts("human"));
  const [nature, setNature] = useState<Nature>("human");
  const [traits, setTraits] = useState<string[]>([]);
  const { data: monsters } = useSuspenseQuery(monstersQuery);
  // Antes da migração 0039 o tipo não tem onde ser gravado.
  const canChooseNature = monsters.length > 0 && monsters.every(hasNature);
  const { create } = useMonsters();
  const navigate = useNavigate();

  const make = (row: TablesInsert<"monsters">) =>
    create.mutate(row, {
      onSuccess: (m) => {
        setOpen(false);
        setName("");
        setNature("human");
        setTraits([]);
        setBodyType("human");
        setBodyParts(defaultMonsterBodyParts("human"));
        navigate({ to: "/bestiario/$id", params: { id: m.id } });
      },
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    make({
      name: name.trim(),
      body_type: bodyType,
      body_parts: bodyParts,
      ...(canChooseNature ? { nature, traits } : {}),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="paint">
          <Plus /> Novo monstro
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl uppercase">Novo monstro</DialogTitle>
          </DialogHeader>
          <div>
            <p className="label-caps mb-2 text-muted-foreground">Prontos</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {READY_INFECTED.map(({ about, row }) => (
                <button
                  key={row.name}
                  type="button"
                  disabled={create.isPending}
                  onClick={() => make({ ...row, traits: [...row.traits] })}
                  className="min-h-10 rounded-md border border-border px-3 py-1.5 text-left text-sm transition-colors hover:border-primary/50 disabled:opacity-50"
                >
                  <span className="block font-semibold">{row.name}</span>
                  <span className="text-xs text-muted-foreground">{about}</span>
                </button>
              ))}
            </div>
          </div>
          <Input
            placeholder="Do zero, ex.: O Afogado do Cais"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {canChooseNature && (
            <MonsterNaturePicker
              nature={nature}
              traits={traits}
              onChange={(next, list) => {
                setTraits(list);
                if (next === nature) return;
                setNature(next);
                const body = BODY_OF[next];
                setBodyType(body);
                setBodyParts(defaultMonsterBodyParts(body));
              }}
            />
          )}
          <MonsterBodyPicker
            bodyType={bodyType}
            bodyParts={bodyParts}
            onChange={(type, parts) => {
              setBodyType(type);
              setBodyParts(parts);
            }}
          />
          <DialogFooter>
            <Button type="submit" variant="paint" disabled={!name.trim() || create.isPending}>
              Criar e editar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BestiaryPage() {
  const { data: monsters } = useSuspenseQuery(monstersQuery);
  const { isMaster } = useMasterAuth();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="label-caps text-destructive">Os que se perderam</span>
            {isMaster ? (
              <span
                className="flex items-center gap-1 text-xs text-primary"
                title="Acesso de mestre ativo"
              >
                <Crown className="size-3" /> Mestre Ativo
              </span>
            ) : (
              <span
                className="flex items-center gap-1 text-xs text-muted-foreground"
                title="Apenas o mestre pode criar e editar monstros"
              >
                <Lock className="size-3" /> Visualização
              </span>
            )}
          </div>
          <h1 className="text-6xl font-bold uppercase leading-none md:text-7xl">Bestiário</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Gente, bicho e fungo: quem eram, o que viraram e como lutam.
          </p>
        </div>
        {isMaster ? (
          <NewMonsterDialog />
        ) : (
          <MasterUnlockModal
            trigger={
              <Button variant="outline" className="gap-2">
                <Lock className="size-4 text-muted-foreground" /> Novo monstro (Mestre)
              </Button>
            }
          />
        )}
      </header>

      {monsters.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border py-16 text-center text-muted-foreground">
          <Skull className="size-10" />
          <p className="italic">Nenhuma criatura registrada.</p>
          {isMaster ? (
            <NewMonsterDialog />
          ) : (
            <MasterUnlockModal
              trigger={
                <Button variant="outline" className="gap-2">
                  <Lock className="size-4 text-muted-foreground" /> Criar monstro (Mestre)
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {monsters.map((m) => (
            <li key={m.id} className="min-w-0">
              <Link
                to="/bestiario/$id"
                params={{ id: m.id }}
                className="group flex h-full flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5 shadow-paint transition-colors hover:border-destructive"
              >
                <div className="flex items-start gap-4">
                  <Avatar
                    src={m.avatar_url}
                    name={m.name}
                    tone="monster"
                    className="size-14 text-lg"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-3xl font-bold uppercase leading-none group-hover:text-destructive">
                      {m.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm italic text-muted-foreground">
                      {m.former_life
                        ? `Antes: ${m.former_life}`
                        : "Quem era antes? Ninguém lembra."}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isNpc(m.description) && "NPC · "}
                      {isMaster && hasNature(m) && `${natureName(m)} · `}
                      {monsterBodyLabel(m.body_type ?? "human")} · {m.body_parts?.length ?? 0}{" "}
                      partes
                    </p>
                    <SideTag side={openSide(m)} className="mt-1" />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div
                    className={cn(
                      "tabular flex gap-4 font-display text-lg font-semibold",
                      !isMaster && "hidden",
                    )}
                  >
                    <span className="flex items-center gap-1 text-destructive" title="PV">
                      <Heart className="size-4" /> {m.hp_max}
                    </span>
                    <span className="flex items-center gap-1 text-intellect" title="Defesa">
                      <Shield className="size-4" /> {m.defense}
                    </span>
                    <span className="flex items-center gap-1 text-primary" title="Ataque">
                      <Swords className="size-4" /> +{m.attack_bonus}
                    </span>
                  </div>
                  <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
