import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BedDouble, House } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMasterAuth } from "@/context/MasterAuthContext";
import {
  isCarried,
  PANTRY_SPACES,
  pantryUsed,
  scrapCount,
  workshopJob,
  type Base,
} from "@/lib/base";
import {
  baseQuery,
  depositItem,
  depositMoney,
  depositWeapon,
  healWounds,
  installAtBase,
  serviceWeapon,
  withdraw,
  withdrawMoney,
} from "@/lib/base-actions";
import { hasClass, HEAL_CLASSES, WORKSHOP_CLASSES, whoCan } from "@/lib/classes";
import { isFungusFree } from "@/lib/infection";
import { restAtBase } from "@/lib/party-rest";
import { usePlayerCharacterId } from "@/lib/player-character";
import { formatMoney } from "@/lib/phone";
import { charactersQuery, groupQuery, sheetQuery } from "@/lib/rpg-queries";
import { cn } from "@/lib/utils";
import { installBlock, modByKey, modEffects, modsOf } from "@/lib/weapon-mods";
import { BODY_PARTS } from "@/lib/skills";

const REFRESH = ["group_base", "sheet", "group", "combat_group", "characters", "body_parts"];
const TABS = ["Ferimentos", "Guardar", "Armas"] as const;

/** Porta de entrada da base. Some enquanto o banco não tem a migração 0051. */
export function BaseButton({ className }: { className?: string }) {
  const { data: base } = useQuery(baseQuery);
  if (!base) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className={cn("min-h-11 gap-1.5", className)}>
          <House className="size-4" /> Base do grupo
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto p-4">
        <DialogHeader>
          <DialogTitle>Base do grupo</DialogTitle>
          <DialogDescription>
            {scrapCount(base.stash)} sucatas · {formatMoney(base.money)} rupias · despensa{" "}
            {pantryUsed(base.stash)}/{PANTRY_SPACES}
          </DialogDescription>
        </DialogHeader>
        <BaseBody base={base} />
      </DialogContent>
    </Dialog>
  );
}

function BaseBody({ base }: { base: Base }) {
  const qc = useQueryClient();
  const { isMaster } = useMasterAuth();
  const myId = usePlayerCharacterId();
  const { data: characters = [] } = useQuery(charactersQuery);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Guardar");
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  /** Trava na hora: o segundo toque chega antes de o botão apagar. */
  const running = useRef(false);

  const byId = (id: string | null | undefined) => {
    const c = characters.find((x) => x.id === id);
    return c ? { characterId: c.id, name: c.name } : null;
  };
  /** O personagem deste aparelho, que faz o serviço. */
  const me = isMaster ? null : byId(myId);
  /** De quem é a mochila (mestre escolhe), o paciente ou o dono das armas. */
  const picked = byId(chosen) ?? me ?? byId(characters[0]?.id);
  const mine = characters.find((c) => c.id === me?.characterId);
  const canHeal = isMaster || hasClass(mine, HEAL_CLASSES);
  const canWork = isMaster || hasClass(mine, WORKSHOP_CLASSES);
  const pantryOwner = isMaster ? picked : me;
  const needsPick = tab === "Guardar" ? isMaster : tab === "Ferimentos" ? canHeal : canWork;

  /** Um movimento por vez neste aparelho; depois relê tudo o que pode ter mudado. */
  const run = async (action: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const warning = await action();
      if (typeof warning === "string") toast.warning(warning);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      for (const key of REFRESH) await qc.invalidateQueries({ queryKey: [key] });
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {isMaster && <MasterRest busy={busy} run={run} />}
      <div className="grid grid-cols-3 gap-2">
        {TABS.map((key) => (
          <Button
            key={key}
            variant={tab === key ? "default" : "outline"}
            aria-pressed={tab === key}
            className="min-h-12 px-1"
            onClick={() => setTab(key)}
          >
            {key}
          </Button>
        ))}
      </div>

      {needsPick && (
        <label className="flex items-center gap-2 text-sm">
          {tab === "Guardar" ? "Ficha" : tab === "Ferimentos" ? "Paciente" : "Armas de"}
          <select
            value={picked?.characterId ?? ""}
            onChange={(e) => setChosen(e.target.value)}
            className="h-11 flex-1 rounded-md border border-input bg-background px-2"
          >
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {tab === "Guardar" && (
        <>
          {!pantryOwner && (
            <p className="text-sm text-muted-foreground">Sem personagem neste aparelho.</p>
          )}
          <Pantry base={base} who={pantryOwner} busy={busy} run={run} />
        </>
      )}
      {tab === "Ferimentos" &&
        (canHeal ? (
          picked && <Wounds base={base} patient={picked} actor={me} busy={busy} run={run} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Curar ferimento: só Médico ({whoCan(characters, HEAL_CLASSES)}).
            </p>
            <Wounded />
          </>
        ))}
      {tab === "Armas" &&
        (canWork ? (
          picked && <Weapons owner={picked} actor={me} busy={busy} run={run} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Armas: só Sucateiro ou Técnico ({whoCan(characters, WORKSHOP_CLASSES)}).
          </p>
        ))}
    </div>
  );
}

type Who = { characterId: string; name: string } | null;
type Run = (action: () => Promise<unknown>) => Promise<void>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2 py-1.5">
      <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{label}</span>
      {children}
    </li>
  );
}

function Move({ label, ...props }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <Button size="sm" variant="outline" className="min-h-11" {...props}>
      {label}
    </Button>
  );
}

function Pantry({ base, who, busy, run }: { base: Base; who: Who; busy: boolean; run: Run }) {
  const { isMaster } = useMasterAuth();
  const [amount, setAmount] = useState("");
  const { data: sheet } = useQuery({ ...sheetQuery(who?.characterId ?? ""), enabled: !!who });
  const weapons = sheet?.weapons.filter(isCarried) ?? [];
  const value = Number(amount);
  const money = (move: typeof depositMoney) => () =>
    who &&
    run(async () => {
      await move(value, who);
      setAmount("");
    });

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border rounded-lg border border-border px-3">
        {base.stash.length === 0 && (
          <li className="py-3 text-sm text-muted-foreground">Despensa vazia.</li>
        )}
        {base.stash.map((e) => (
          <Row key={e.uid} label={e.quantity > 1 ? `${e.name} ×${e.quantity}` : e.name}>
            <Move
              label="Pegar"
              disabled={busy || !who}
              onClick={() => who && run(() => withdraw(e, 1, who, isMaster))}
            />
            {e.quantity > 1 && (
              <Move
                label="Tudo"
                disabled={busy || !who}
                onClick={() => who && run(() => withdraw(e, e.quantity, who, isMaster))}
              />
            )}
          </Row>
        ))}
      </ul>

      {who && (
        <>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Rupias"
              aria-label="Rupias"
              className="h-11 min-w-0 flex-1"
            />
            <Move label="Guardar" disabled={busy || !(value > 0)} onClick={money(depositMoney)} />
            <Move label="Pegar" disabled={busy || !(value > 0)} onClick={money(withdrawMoney)} />
          </div>
          <details className="rounded-lg border border-border px-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
              Guardar da mochila de {who.name}
            </summary>
            <ul className="divide-y divide-border">
              {sheet?.backpack.map((it) => (
                <Row key={it.id} label={it.quantity > 1 ? `${it.name} ×${it.quantity}` : it.name}>
                  <Move
                    label="Guardar"
                    disabled={busy}
                    onClick={() => run(() => depositItem(it, 1, who))}
                  />
                  {it.quantity > 1 && (
                    <Move
                      label="Tudo"
                      disabled={busy}
                      onClick={() => run(() => depositItem(it, it.quantity, who))}
                    />
                  )}
                </Row>
              ))}
              {weapons.map((w) => (
                <Row key={w.id} label={w.name}>
                  <Move
                    label="Guardar"
                    disabled={busy}
                    onClick={() => run(() => depositWeapon(w, who))}
                  />
                </Row>
              ))}
            </ul>
          </details>
        </>
      )}

      <details className="rounded-lg border border-border px-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
          Registro
        </summary>
        <ul className="space-y-1 pb-3 text-xs text-muted-foreground">
          {base.log.length === 0 && <li>Nada ainda.</li>}
          {base.log.map((line) => (
            <li key={line.id}>
              {new Date(line.at).toLocaleString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · <span className="font-semibold text-foreground">{line.who}</span> {line.text}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Wounds({
  base,
  patient,
  actor,
  busy,
  run,
}: {
  base: Base;
  patient: NonNullable<Who>;
  actor: Who;
  busy: boolean;
  run: Run;
}) {
  const { isMaster } = useMasterAuth();
  const { data: sheet } = useQuery(sheetQuery(patient.characterId));
  const wounds = sheet?.body.filter((b) => b.state > 0) ?? [];
  const used = !isMaster && base.healed.includes(patient.characterId);
  return (
    <div className="space-y-3">
      {wounds.length === 0 ? (
        <p className="text-sm text-muted-foreground">{patient.name} sem ferimentos.</p>
      ) : (
        <ul className="text-sm">
          {wounds.map((b) => (
            <li key={b.part_key}>
              {BODY_PARTS.find((p) => p.key === b.part_key)?.name ?? b.part_key}:{" "}
              {b.state === 2 ? "grave" : "leve"}
            </li>
          ))}
        </ul>
      )}
      <Button
        className="min-h-12 w-full"
        disabled={busy || used || wounds.length === 0}
        onClick={() => run(() => healWounds(patient, actor, isMaster))}
      >
        Curar ferimento
      </Button>
      {used && (
        <p className="text-sm text-muted-foreground">Já tratado. Volta depois do descanso.</p>
      )}
    </div>
  );
}

function Wounded() {
  const { data: group } = useQuery(groupQuery);
  if (!group) return null;
  const list = group.characters.flatMap((c) => {
    const parts = group.body
      .filter((b) => b.character_id === c.id && b.state > 0)
      .map((b) => {
        const part = BODY_PARTS.find((p) => p.key === b.part_key)?.name ?? b.part_key;
        return `${part} (${b.state === 2 ? "grave" : "leve"})`;
      });
    return parts.length && !c.died_at ? [{ c, parts }] : [];
  });
  if (!list.length) return <p className="text-sm">Ninguém ferido.</p>;
  return (
    <ul className="space-y-1 text-sm">
      {list.map(({ c, parts }) => (
        <li key={c.id}>
          <b>{c.name}</b>: {parts.join(", ")}
        </li>
      ))}
    </ul>
  );
}

function Weapons({
  owner,
  actor,
  busy,
  run,
}: {
  owner: NonNullable<Who>;
  actor: Who;
  busy: boolean;
  run: Run;
}) {
  const { isMaster } = useMasterAuth();
  const { data: sheet } = useQuery(sheetQuery(owner.characterId));
  if (!sheet) return null;
  const weapons = sheet.weapons.filter(isCarried);
  if (!weapons.length)
    return <p className="text-sm text-muted-foreground">{owner.name} sem armas.</p>;
  return (
    <ul className="space-y-2">
      {weapons.map((w) => {
        const job = workshopJob(w);
        const pieces = sheet.backpack.flatMap((item) => {
          const mod = modByKey(item.mod_key);
          const fits =
            mod && !installBlock(w, mod) && !(mod.fungal && isFungusFree(sheet.character));
          return fits ? [{ item, mod }] : [];
        });
        return (
          <li key={w.id} className="space-y-2 rounded-lg border border-border p-3">
            <p className="text-sm font-semibold">
              {w.name}
              {modEffects(w).usesMax > 0 && (
                <span className="tabular ml-2 font-normal text-muted-foreground">
                  {w.uses_current}/{modEffects(w).usesMax}
                </span>
              )}
            </p>
            {modsOf(w).length > 0 && (
              <p className="text-xs text-muted-foreground">
                Peças:{" "}
                {modsOf(w)
                  .map((m) => m.name)
                  .join(", ")}
              </p>
            )}
            {job && (
              <Button
                variant="outline"
                className="min-h-11 w-full"
                disabled={busy}
                onClick={() => run(() => serviceWeapon(w.id, owner, actor, isMaster))}
              >
                {job === "consertar" ? "Consertar" : "Recarregar (1 Sucata)"}
              </Button>
            )}
            {pieces.map(({ item, mod }) => (
              <Button
                key={item.id}
                variant="outline"
                className="h-auto min-h-11 w-full whitespace-normal py-2"
                disabled={busy}
                onClick={() => {
                  const price = mod.fungal ? " Peça viva: custa 1 de sanidade." : "";
                  if (!confirm(`Instalar ${mod.name} em ${w.name}?${price}`)) return;
                  void run(() => installAtBase(item.id, w.id, actor, isMaster));
                }}
              >
                Instalar {mod.name}
              </Button>
            ))}
            {!job && !pieces.length && (
              <p className="text-xs text-muted-foreground">Nada a fazer.</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function MasterRest({ busy, run }: { busy: boolean; run: Run }) {
  const { data: group } = useQuery(groupQuery);
  return (
    <Button
      className="min-h-12 w-full gap-1.5"
      disabled={busy || !group}
      onClick={() =>
        group &&
        confirm(
          "Descansar na base?\n\nFome e sede pioram um degrau. Voltam PV e energia, +1 de sanidade, e as condições temporárias somem. Ferimentos e infecção ficam.",
        ) &&
        run(async () => {
          await restAtBase(group);
          toast.success("Grupo descansado. Hora de comer e beber da própria mochila.");
        })
      }
    >
      <BedDouble className="size-4" /> Descansar
    </Button>
  );
}
