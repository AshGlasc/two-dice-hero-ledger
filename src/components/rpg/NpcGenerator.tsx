import { useQueryClient } from "@tanstack/react-query";
import { Dices, Lock, LockOpen } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AvatarUpload } from "@/components/rpg/AvatarUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  changeRole,
  emptyNpc,
  npcAttackNames,
  npcAttacks,
  ROLE_NAMES,
  rollNpc,
  rollNpcField,
  THREATS,
  type Npc,
  type NpcField,
  type Threat,
} from "@/lib/npc-generator";
import { cn } from "@/lib/utils";

const FIELDS = [
  ["name", "Nome"],
  ["occupation", "Ofício"],
  ["appearance", "Aparência"],
  ["trait", "Jeito"],
  ["voice", "Como fala"],
  ["want", "O que quer"],
  ["secret", "O que esconde"],
] as const;
const STATS = [["hp", "Vida"], ["defense", "Defesa"], ["attack", "Ataque"], ["mental", "Mental"]] as const;
/** Mental 1 no banco quer dizer "não definido". */
const MIN = { hp: 1, defense: 0, attack: 0, mental: 2 };

/** Criador de NPC: escolha o papel e o perigo, sorteie e ajuste o que quiser. */
export function NpcGenerator() {
  const qc = useQueryClient();
  const [npc, setNpc] = useState(() => emptyNpc());
  const [locked, setLocked] = useState<Set<NpcField>>(new Set());
  const [busy, setBusy] = useState(false);
  const [generated, setGenerated] = useState(false);

  /** Texto escrito à mão fica travado: o próximo sorteio não apaga. */
  const write = (f: NpcField, patch: Partial<Npc>) => {
    setNpc((old) => ({ ...old, ...patch }));
    setLocked((old) => new Set(old).add(f));
  };
  const toggle = (f: NpcField) =>
    setLocked((old) => {
      const next = new Set(old);
      if (!next.delete(f)) next.add(f);
      return next;
    });

  const tools = (f: NpcField, label: string) => (
    <div className="flex shrink-0">
      <Button type="button" size="icon" variant="ghost" aria-label={`Sortear ${label}`} title="Sortear" disabled={locked.has(f)} onClick={() => setNpc((n) => rollNpcField(f, n))}>
        <Dices />
      </Button>
      <Button type="button" size="icon" variant="ghost" className={cn(locked.has(f) && "text-primary")} aria-label={`${locked.has(f) ? "Destravar" : "Travar"} ${label}`} aria-pressed={locked.has(f)} title={locked.has(f) ? "Destravar" : "Não mudar no próximo sorteio"} onClick={() => toggle(f)}>
        {locked.has(f) ? <Lock /> : <LockOpen />}
      </Button>
    </div>
  );

  const save = async (contactToo: boolean) => {
    if (!npc.name.trim()) {
      toast.error("Dê um nome ao NPC.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from("monsters").insert({
        name: npc.name.trim(),
        avatar_url: npc.avatarUrl,
        description: `${npc.role}: ${npc.occupation}\nAparência: ${npc.appearance}\nJeito: ${npc.trait}\nComo fala: ${npc.voice}\nO que quer: ${npc.want}\nSegredo (mestre): ${npc.secret}`,
        hp_max: Math.max(MIN.hp, npc.stats.hp),
        defense: npc.stats.defense,
        attack_bonus: npc.stats.attack,
        intelecto: Math.max(MIN.mental, npc.stats.mental),
        psique: Math.max(MIN.mental, npc.stats.mental),
        attacks: npcAttacks(npc),
      });
      if (error) throw new Error(error.message);
      void qc.invalidateQueries({ queryKey: ["monsters"] });
      toast.success(`${npc.name} está pronto. Em Combate, use "+ Monstro" para colocar no mapa.`);
      if (contactToo) {
        const { error: contactError } = await supabase.from("phone_contacts").insert({ name: npc.name.trim() });
        if (contactError) toast.error(`O NPC foi salvo, mas o contato da Linha não: ${contactError.message}`);
        else void qc.invalidateQueries({ queryKey: ["phone_contacts"] });
      }
    } catch (error) {
      toast.error(`Não foi possível salvar o NPC: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4">
      <h2 className="font-display text-2xl font-bold">Criar NPC</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">
          Papel na história
          <select className="block h-9 rounded-md border border-border bg-background px-2" value={npc.role} onChange={(e) => { const role = e.target.value; setNpc((n) => (generated ? changeRole(n, role, locked) : { ...n, role })); }}>
            {ROLE_NAMES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          Perigo em combate
          <select className="block h-9 rounded-md border border-border bg-background px-2" value={npc.threat} onChange={(e) => { const threat = e.target.value as Threat; setNpc((n) => (generated && !locked.has("stats") ? rollNpcField("stats", { ...n, threat }) : { ...n, threat })); }}>
            {THREATS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <Button onClick={() => { setNpc((n) => rollNpc(n, locked)); setGenerated(true); }}>
          <Dices /> {generated ? "Sortear outro" : "Criar NPC"}
        </Button>
      </div>

      {generated && (
        <div className="grid gap-5 md:grid-cols-[11rem_1fr]">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <AvatarUpload src={npc.avatarUrl} name={npc.name} onChange={(avatarUrl) => write("avatar", { avatarUrl })} />
              {tools("avatar", "retrato")}
            </div>
            <div className="flex items-end justify-between">
              <div className="grid flex-1 grid-cols-4 gap-1">
                {STATS.map(([k, label]) => (
                  <label key={k} className="text-xs text-muted-foreground">
                    {label}
                    <Input type="number" min={MIN[k]} className="px-1 text-center text-foreground" placeholder="0" value={npc.stats[k] || ""} onChange={(e) => write("stats", { stats: { ...npc.stats, [k]: Math.max(0, Math.floor(Number(e.target.value)) || 0) } })} onBlur={() => { if (npc.stats[k] < MIN[k]) write("stats", { stats: { ...npc.stats, [k]: MIN[k] } }); }} />
                  </label>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Ataca com: {npcAttackNames(npc).join(", ")}</span>
              {tools("stats", "números")}
            </div>
          </div>
          <div className="space-y-2">
            {FIELDS.map(([f, label]) => (
              <div key={f} className="flex items-end gap-1">
                <label className="min-w-0 flex-1 text-xs text-muted-foreground">
                  {label}
                  <Input className="text-foreground" value={npc[f]} onChange={(e) => write(f, { [f]: e.target.value })} />
                </label>
                {tools(f, label.toLowerCase())}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button disabled={busy} onClick={() => void save(false)}>Salvar NPC</Button>
            <Button variant="outline" disabled={busy} onClick={() => void save(true)}>Salvar e criar contato na Linha</Button>
            <Button variant="ghost" onClick={() => { setNpc(emptyNpc(npc.role, npc.threat)); setLocked(new Set()); setGenerated(false); }}>Descartar</Button>
          </div>
        </div>
      )}
    </section>
  );
}
