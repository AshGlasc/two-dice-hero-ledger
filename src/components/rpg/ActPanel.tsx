import {
  ArrowLeft,
  Backpack,
  Dices,
  Ellipsis,
  Footprints,
  MessageCircle,
  PawPrint,
  Search,
  Shield,
  Skull,
  Swords,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { AttackDialog, type AttackTarget } from "@/components/rpg/AttackDialog";
import { ConvinceDialog } from "@/components/rpg/ConvinceDialog";
import { IntimidateDialog } from "@/components/rpg/IntimidateDialog";
import { QuickRollPanel } from "@/components/rpg/QuickRollPanel";
import { Button } from "@/components/ui/button";
import { isUsable, onlyHelpsInScene, usableText } from "@/lib/act";
import type { BackpackItem, CombatGroupData } from "@/lib/rpg-queries";
import { cn } from "@/lib/utils";

type View = "" | "test" | "use" | "more";

/** Quem este jogador comanda agora: o próprio personagem ou um aliado na vez dele. */
export type Actor = {
  id: string;
  name: string;
  isSelf: boolean;
  onMap: boolean;
  stepsLeft: number | null;
  /** Motivo para não poder agir (ex.: Hostilidade Quebrada). */
  blocked: string | null;
};

type BigProps = ComponentProps<"button"> & { icon: LucideIcon; title: string; hint: string };

function BigButton({ icon: Icon, title, hint, className, ...rest }: BigProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-24 min-w-0 flex-col justify-between gap-2 rounded-md border border-border bg-card p-3 text-left transition-colors hover:border-primary disabled:opacity-50 disabled:hover:border-border",
        className,
      )}
      {...rest}
    >
      <Icon className="size-6 text-primary" />
      <span className="min-w-0">
        <span className="block font-display text-xl font-semibold leading-tight">{title}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

function Row({ icon: Icon, title, hint, ...rest }: BigProps) {
  return (
    <button
      type="button"
      className="flex min-h-12 w-full items-center gap-3 rounded-md border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary disabled:opacity-50 disabled:hover:border-border"
      {...rest}
    >
      <Icon className="size-5 shrink-0 text-primary" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

/** Tela Agir do jogador: só mostra o que dá para fazer neste momento. */
export function ActPanel({
  characterId,
  group,
  fighting,
  round,
  tired,
  actor,
  turnText,
  inScene,
  backpack,
  breath,
  wounded,
  intimidationTargets,
  attack,
  onMove,
  onInvestigate,
  onUse,
  onBreathe,
  onIntimidate,
  onConvince,
  companion,
  onCompanion,
}: {
  characterId: string;
  group: CombatGroupData;
  fighting: boolean;
  round: number;
  /** Falta energia: vale oferecer "Recuperar fôlego" fora de combate. */
  tired: boolean;
  actor: Actor | null;
  /** O que dizer quando não é a vez deste jogador. */
  turnText: string;
  inScene: boolean;
  backpack: BackpackItem[];
  breath: number;
  /** Ferido: curativo serve até fora da cena. */
  wounded: boolean;
  intimidationTargets: AttackTarget[];
  attack: Omit<ComponentProps<typeof AttackDialog>, "trigger" | "simple"> | null;
  onMove: () => void;
  onInvestigate: () => void;
  onUse: (item: BackpackItem) => void;
  onBreathe: () => void;
  onIntimidate: (targetId: string) => void;
  onConvince: (targetId: string) => void;
  /** Companheiro do jogador, se ele tiver um. */
  companion: { name: string; inScene: boolean; hp: string } | null;
  /** Chama o companheiro ou, fora de combate, manda descansar. */
  onCompanion: () => void;
}) {
  const [wanted, setView] = useState<View>("");
  const waiting = fighting && !actor;
  // A vez passou ou voltou: começa dos botões principais. Só um teste em andamento continua.
  const turnKey = `${fighting}|${actor?.id ?? ""}`;
  useEffect(() => setView((v) => (v === "test" ? v : "")), [turnKey]);
  // Testar vale a qualquer hora; o resto fecha sozinho quando a vez passa.
  const view: View =
    wanted === "test" || (wanted === "use" && !waiting) || (wanted === "more" && fighting && actor)
      ? wanted
      : "";
  // O botão tocado some ao trocar de painel: o foco do teclado vai para o título novo.
  const heading = useRef<HTMLHeadingElement>(null);
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [view]);
  const usable = backpack.filter(isUsable);
  const blocked = actor?.blocked ?? null;
  const steps = actor?.stepsLeft ?? null;
  const visibleTargets = attack?.targets.length ?? 0;
  const act = (run: () => void) => () => {
    setView("");
    run();
  };

  const companionHp = fighting && companion?.inScene && (
    <p className="flex items-center gap-1 text-sm text-muted-foreground">
      <PawPrint className="size-4 text-primary" /> {companion.name}: {companion.hp}
    </p>
  );

  const page = (title: string, children: ReactNode) => (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-11"
          aria-label="Voltar"
          onClick={() => setView("")}
        >
          <ArrowLeft />
        </Button>
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display text-2xl font-semibold outline-none"
        >
          {title}
        </h2>
      </div>
      {view === "test" && fighting && actor && (
        <Button type="button" className="h-11 w-full" role="status" onClick={() => setView("")}>
          <Swords /> {actor.isSelf ? "É a sua vez" : `Vez de ${actor.name}`}: ver ações
        </Button>
      )}
      {children}
    </section>
  );

  if (view === "test")
    return page("Testar", <QuickRollPanel group={group} characterId={characterId} simple />);

  if (view === "use")
    return page(
      "Usar item",
      <div className="space-y-2">
        {fighting && <p className="text-sm text-muted-foreground">Usar um item gasta a sua vez.</p>}
        {usable.map((item) => {
          const useless =
            !inScene && onlyHelpsInScene(item) && !(wounded && (item.heal_hp ?? 0) > 0);
          return (
            <Row
              key={item.id}
              icon={Backpack}
              title={`${item.name} ×${item.quantity}`}
              hint={useless ? `${usableText(item)} · só funciona em cena` : usableText(item)}
              disabled={useless || !!blocked}
              onClick={act(() => onUse(item))}
            />
          );
        })}
        {usable.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nada para usar agora. Comida, água e remédios da Mochila aparecem aqui.
          </p>
        )}
      </div>,
    );

  if (view === "more" && attack)
    return page(
      "Outras ações",
      <div className="space-y-2">
        <Row
          icon={Shield}
          title="Defender"
          hint="+2 na defesa e na esquiva até a próxima vez"
          disabled={!!blocked}
          onClick={act(attack.onDefend)}
        />
        {actor?.isSelf && (
          <>
            {companion && !companion.inScene && (
              <Row
                icon={PawPrint}
                title={`Chamar ${companion.name}`}
                hint="Gasta a vez · age logo depois de você"
                disabled={!!blocked || !actor.onMap}
                onClick={act(onCompanion)}
              />
            )}
            <Row
              icon={Wind}
              title="Recuperar fôlego"
              hint={`+${breath} de energia · gasta a vez`}
              disabled={!!blocked}
              onClick={act(onBreathe)}
            />
            <IntimidateDialog
              attackerName={actor.name}
              targets={intimidationTargets}
              disabled={!!blocked}
              onIntimidate={(id) => act(() => onIntimidate(id))()}
              trigger={
                <Row
                  icon={Skull}
                  title="Intimidar"
                  hint="1 de energia · até 6 casas"
                  disabled={!!blocked}
                />
              }
            />
            <ConvinceDialog
              attackerName={actor.name}
              targets={intimidationTargets}
              disabled={!!blocked}
              onConvince={(id) => act(() => onConvince(id))()}
              trigger={
                <Row
                  icon={MessageCircle}
                  title="Convencer"
                  hint="2 de energia · deixa o alvo Hesitante"
                  disabled={!!blocked}
                />
              }
            />
            <Row
              icon={Search}
              title="Investigar"
              hint="Olhar o que há por perto"
              disabled={!actor.onMap}
              onClick={act(onInvestigate)}
            />
            <Row
              icon={Dices}
              title="Testar"
              hint="Rolar uma perícia"
              onClick={() => setView("test")}
            />
          </>
        )}
      </div>,
    );

  if (waiting)
    return (
      <section className="space-y-3" aria-live="polite">
        <div>
          <h2
            ref={heading}
            tabIndex={-1}
            className="font-display text-2xl font-semibold outline-none"
          >
            {turnText}
          </h2>
          <p className="text-sm text-muted-foreground">
            Rodada {round}.{" "}
            {inScene ? "Seus botões voltam quando chegar a sua vez." : "Você não está nesta cena."}
          </p>
          {companionHp}
        </div>
        <Button type="button" variant="outline" className="h-11" onClick={() => setView("test")}>
          <Dices /> Testar perícia
        </Button>
      </section>
    );

  const move = (
    <BigButton
      icon={Footprints}
      title="Mover"
      hint={
        !actor
          ? "Você não está no mapa"
          : !actor.onMap
            ? "Entrar no mapa"
            : steps === 0
              ? "Já andou tudo"
              : steps !== null
                ? `Ainda anda ${steps} casa${steps === 1 ? "" : "s"}`
                : "Ir para o mapa"
      }
      disabled={!actor || (actor.onMap && steps === 0)}
      onClick={onMove}
    />
  );
  const use = (
    <BigButton
      icon={Backpack}
      title="Usar"
      hint={usable.length === 1 ? "1 item" : `${usable.length} itens`}
      onClick={() => setView("use")}
    />
  );

  if (fighting && actor && attack)
    return (
      <section className="space-y-3">
        <div aria-live="polite">
          <h2
            ref={heading}
            tabIndex={-1}
            className="font-display text-2xl font-semibold outline-none text-primary"
          >
            {actor.isSelf ? "É a sua vez" : `Vez de ${actor.name}, seu aliado`}
          </h2>
          <p className="text-sm text-muted-foreground">Rodada {round}</p>
          {companionHp}
          {blocked && <p className="text-sm text-muted-foreground">{blocked}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <AttackDialog
            {...attack}
            simple
            trigger={
              <BigButton
                icon={Swords}
                title="Atacar"
                hint={
                  visibleTargets === 0
                    ? "Ninguém à vista"
                    : `${visibleTargets} alvo${visibleTargets === 1 ? "" : "s"} à vista`
                }
                className="border-primary/60"
              />
            }
          />
          {move}
          {actor.isSelf && use}
          <BigButton
            icon={Ellipsis}
            title="Outras"
            hint={actor.isSelf ? "Defender, intimidar…" : "Defender"}
            onClick={() => setView("more")}
          />
        </div>
      </section>
    );

  return (
    <section className="space-y-3">
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold outline-none">
        O que você faz?
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <BigButton
          icon={Search}
          title="Investigar"
          hint={actor?.onMap ? "O que há por perto" : "Precisa estar no mapa"}
          disabled={!actor?.onMap}
          onClick={onInvestigate}
        />
        <BigButton
          icon={Dices}
          title="Testar"
          hint="Rolar uma perícia"
          onClick={() => setView("test")}
        />
        {move}
        {use}
      </div>
      {actor?.isSelf && tired && (
        <Row
          icon={Wind}
          title="Recuperar fôlego"
          hint={`+${breath} de energia`}
          disabled={!!blocked}
          onClick={onBreathe}
        />
      )}
      {companion && actor?.isSelf && (
        <Row
          icon={PawPrint}
          title={
            companion.inScene ? `Mandar ${companion.name} descansar` : `Chamar ${companion.name}`
          }
          hint={
            companion.inScene
              ? `${companion.hp} · sai da cena e recupera a vida`
              : actor.onMap
                ? "Entra no mapa ao seu lado"
                : "Você precisa estar no mapa"
          }
          disabled={!companion.inScene && !actor.onMap}
          onClick={onCompanion}
        />
      )}
    </section>
  );
}
