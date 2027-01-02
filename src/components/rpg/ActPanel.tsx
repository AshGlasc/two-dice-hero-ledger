import {
  ArrowLeft,
  Backpack,
  Dices,
  Droplet,
  Ellipsis,
  Footprints,
  HeartPulse,
  Hourglass,
  MessageCircle,
  PawPrint,
  RotateCw,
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
import { ItemLore } from "@/components/rpg/ItemLore";
import { isUsable, onlyHelpsInScene, usableText } from "@/lib/act";
import { ANTIFUNGAL, fungalEffectOf } from "@/lib/infection";
import { loreBlocksUse, loreState, type LoreItem } from "@/lib/item-lore";
import { SAVE_DIFFICULTY } from "@/lib/downed";
import type { BackpackItem, CombatGroupData, Weapon } from "@/lib/rpg-queries";
import { BLOOD_HP, bloodReload, modEffects, reloadName } from "@/lib/weapon-mods";
import { cn } from "@/lib/utils";

type View = "" | "test" | "use" | "more" | "save";

/** Aliado caído, visto por quem pode socorrer. */
export type Fallen = {
  id: string;
  name: string;
  text: string;
  /** Já teve a rolagem arriscada desta rodada. */
  tried: boolean;
  near: boolean;
};

/** Quem este jogador comanda agora: o próprio personagem ou um aliado na vez dele. */
export type Actor = {
  id: string;
  name: string;
  isSelf: boolean;
  onMap: boolean;
  stepsLeft: number | null;
  /** Agarrado: não anda, mesmo sem ter andado. */
  held?: boolean;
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
  catalog,
  allies,
  onBreathe,
  weapons,
  hp,
  onReload,
  onBlood,
  onIntimidate,
  onConvince,
  companion,
  onCompanion,
  down: ownDown,
  fallen,
  onResist,
  onRescue,
  onPass,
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
  onUse: (item: BackpackItem, allyId?: string) => void;
  catalog: LoreItem[];
  /** Aliados ao lado, que podem receber curativo ou remédio. */
  allies: { id: string; name: string }[];
  onBreathe: () => void;
  /** Armas em mãos sem a carga cheia. */
  weapons: Weapon[];
  hp: number;
  onReload: (weapon: Weapon) => void;
  /** Carregador de Sangue: PV por munição. */
  onBlood: (weapon: Weapon) => void;
  onIntimidate: (targetId: string) => void;
  onConvince: (targetId: string) => void;
  /** Companheiro do jogador, se ele tiver um. */
  companion: { name: string; inScene: boolean; hp: string } | null;
  /** Chama o companheiro ou, fora de combate, manda descansar. */
  onCompanion: () => void;
  /** O próprio personagem está em 0 PV. */
  down: { text: string; tried: boolean; dead: boolean } | null;
  fallen: Fallen[];
  /** Rolagem arriscada do próprio caído. */
  onResist: () => void;
  /** Socorre com um item de cura ou, sem item, com a rolagem arriscada. */
  onRescue: (fallenId: string, item: BackpackItem | null) => void;
  onPass: () => void;
}) {
  const [wanted, setView] = useState<View>("");
  const waiting = fighting && !actor;
  // A vez passou ou voltou: começa dos botões principais. Só um teste em andamento continua.
  const turnKey = `${fighting}|${actor?.id ?? ""}`;
  useEffect(() => setView((v) => (v === "test" ? v : "")), [turnKey]);
  // Testar vale a qualquer hora; o resto fecha sozinho quando a vez passa.
  const view: View =
    wanted === "test" ||
    (wanted === "use" && !waiting) ||
    (wanted === "more" && fighting && actor) ||
    (wanted === "save" && !waiting && fallen.length > 0)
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
  // Na vez de um aliado comandado, quem age é ele: o dono no chão não atrapalha.
  const down = actor && !actor.isSelf ? null : ownDown;
  const me = group.characters.find((c) => c.id === characterId);
  const catalogOf = (item: BackpackItem) => catalog.find((c) => c.id === item.catalog_item_id);
  const unknown = (item: BackpackItem) => loreState(me, catalogOf(item)) !== "known";
  const effectHint = (item: BackpackItem) =>
    unknown(item) ? "Efeito desconhecido" : usableText(item);
  const healing = backpack.filter(
    (item) => isUsable(item) && (item.heal_hp ?? 0) > 0 && !loreBlocksUse(me, catalogOf(item)),
  );
  // Caído só tem força para um curativo.
  const usable = down ? healing : backpack.filter(isUsable);
  // Quem está no chão tem as próprias ações, já limitadas.
  const blocked = down ? null : (actor?.blocked ?? null);
  const steps = actor?.stepsLeft ?? null;
  const held = !!actor?.held;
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
          <Swords /> {actor.isSelf ? "Turno ativo" : `Turno de ${actor.name}`}: ver ações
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
        {fighting && <p className="text-sm text-muted-foreground">Usar um item consome o turno.</p>}
        {usable.map((item) => {
          const useless =
            !inScene && onlyHelpsInScene(item) && !(wounded && (item.heal_hp ?? 0) > 0);
          const locked = loreBlocksUse(me, catalogOf(item));
          // Curativo e antifúngico também servem em quem está ao lado.
          const shareable =
            !down && !locked && ((item.heal_hp ?? 0) > 0 || fungalEffectOf(item) === ANTIFUNGAL);
          return (
            <div key={item.id} className="space-y-2">
              <Row
                icon={Backpack}
                title={`${item.name} ×${item.quantity}`}
                hint={
                  locked
                    ? "Item difícil: reconhecer antes de usar"
                    : useless
                      ? `${effectHint(item)} · só funciona em cena`
                      : effectHint(item)
                }
                disabled={locked || useless || !!blocked}
                onClick={act(() => onUse(item))}
              />
              {unknown(item) && <ItemLore item={catalogOf(item)} characterId={characterId} />}
              {shareable &&
                allies.map((ally) => (
                  <Button
                    key={ally.id}
                    type="button"
                    variant="outline"
                    className="h-11 w-full"
                    disabled={!!blocked}
                    onClick={act(() => onUse(item, ally.id))}
                  >
                    <HeartPulse /> Usar em {ally.name}
                  </Button>
                ))}
            </div>
          );
        })}
        {usable.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum consumível. Comida, água e remédios da Mochila ficam nesta lista.
          </p>
        )}
      </div>,
    );

  if (view === "save")
    return page(
      "Socorrer",
      <div className="space-y-4">
        {fallen.map((f) => (
          <div key={f.id} className="space-y-2">
            <p className="font-semibold">
              {f.name} <span className="text-sm text-destructive">{f.text}</span>
            </p>
            {!f.near && (
              <p className="text-sm text-muted-foreground">
                Longe demais. Socorrer exige estar ao lado.
              </p>
            )}
            {healing.map((item) => (
              <Row
                key={item.id}
                icon={Backpack}
                title={`${item.name} ×${item.quantity}`}
                hint={`${effectHint(item)} · sucesso garantido`}
                disabled={!f.near || !!blocked}
                onClick={act(() => onRescue(f.id, item))}
              />
            ))}
            <Row
              icon={Dices}
              title="Primeiros socorros"
              hint={
                f.tried
                  ? "Rolagem já feita nesta rodada"
                  : `2d6 + Técnica contra ${SAVE_DIFFICULTY}${fighting ? " · duplo 1 tira uma rodada" : ""}`
              }
              disabled={f.tried || !f.near || !!blocked}
              onClick={act(() => onRescue(f.id, null))}
            />
          </div>
        ))}
        <p className="text-sm text-muted-foreground">Quem volta do chão carrega uma sequela.</p>
      </div>,
    );

  if (down?.dead)
    return (
      <section className="space-y-2" aria-live="polite">
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display text-2xl font-semibold text-destructive outline-none"
        >
          Morto
        </h2>
        <p className="text-sm text-muted-foreground">A história continua sem este personagem.</p>
      </section>
    );

  if (down && !waiting)
    return (
      <section className="space-y-3">
        <div aria-live="polite">
          <h2
            ref={heading}
            tabIndex={-1}
            className="font-display text-2xl font-semibold text-destructive outline-none"
          >
            {down.text}
          </h2>
          <p className="text-sm text-muted-foreground">
            {fighting
              ? "Sem socorro até o fim do prazo, a morte é permanente."
              : "Fora de combate, o prazo não corre."}
          </p>
        </div>
        <Row
          icon={HeartPulse}
          title="Resistir"
          hint={
            down.tried
              ? "Rolagem já feita nesta rodada"
              : `2d6 + Limiar da Dor contra ${SAVE_DIFFICULTY}${fighting ? " · duplo 1 tira uma rodada" : ""}`
          }
          disabled={down.tried}
          onClick={onResist}
        />
        <Row
          icon={Backpack}
          title="Usar item de cura"
          hint={
            usable.length === 0
              ? "Nenhum na mochila"
              : usable.length === 1
                ? "1 item"
                : `${usable.length} itens`
          }
          disabled={usable.length === 0}
          onClick={() => setView("use")}
        />
        {fighting && (
          <Row icon={Hourglass} title="Aguentar" hint="Encerra o turno" onClick={onPass} />
        )}
      </section>
    );

  const rescue = !down && fallen.length > 0 && (
    <Row
      icon={HeartPulse}
      title={fallen.length === 1 ? `Socorrer ${fallen[0]!.name}` : "Socorrer aliados"}
      hint={fallen.map((f) => (fallen.length === 1 ? f.text : `${f.name}: ${f.text}`)).join(" / ")}
      disabled={!!blocked}
      onClick={() => setView("save")}
    />
  );

  if (view === "more" && attack)
    return page(
      "Outras ações finais",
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
                hint="Consome o turno · age logo após o personagem"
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
            {weapons.map((w) => (
              <Row
                key={w.id}
                icon={RotateCw}
                title={`${reloadName(w)} ${w.name}`}
                hint={`${w.uses_current}/${modEffects(w).usesMax} · consome o turno`}
                disabled={!!blocked}
                onClick={act(() => onReload(w))}
              />
            ))}
            {weapons
              .filter((w) => bloodReload(w, Infinity) !== null)
              .map((w) => (
                <Row
                  key={w.id}
                  icon={Droplet}
                  title={`Dar sangue a ${w.name}`}
                  hint={
                    bloodReload(w, hp) === null
                      ? "PV no limite: a arma passaria do ponto"
                      : `−${BLOOD_HP} PV · +${bloodReload(w, hp)! - w.uses_current} de munição · não gasta o turno`
                  }
                  disabled={!!blocked || bloodReload(w, hp) === null}
                  onClick={() => onBlood(w)}
                />
              ))}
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
            {inScene
              ? "Ações liberadas no próximo turno do personagem."
              : "Personagem fora desta cena."}
          </p>
          {down && <p className="font-semibold text-destructive">{down.text}</p>}
          {companionHp}
        </div>
        <Button type="button" variant="outline" className="h-11" onClick={() => setView("test")}>
          <Dices /> Testar perícia
        </Button>
      </section>
    );

  const turnGroup = (title: string, hint: string) => (
    <h3 className="pt-1 font-display text-lg font-semibold">
      {title} <span className="text-sm font-normal text-muted-foreground">· {hint}</span>
    </h3>
  );
  const move = (
    <BigButton
      icon={Footprints}
      title="Mover"
      hint={
        !actor
          ? "Fora do mapa"
          : !actor.onMap
            ? "Entrar no mapa"
            : steps === 0
              ? held
                ? "Agarrado, sem movimento"
                : "Já andou tudo"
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
            {actor.isSelf ? "Turno ativo" : `Turno de ${actor.name}, aliado`}
          </h2>
          <p className="text-sm text-muted-foreground">Rodada {round}</p>
          {companionHp}
          {blocked && <p className="text-sm text-muted-foreground">{blocked}</p>}
        </div>
        {turnGroup("Ação final", "encerra a vez")}
        {actor.isSelf && rescue}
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
          {actor.isSelf && use}
          <BigButton
            icon={Ellipsis}
            title="Outras"
            hint={actor.isSelf ? "Defender, intimidar…" : "Defender"}
            onClick={() => setView("more")}
          />
        </div>
        {turnGroup("Ação contínua", "não gasta a vez")}
        <div className="grid grid-cols-2 gap-2">
          {move}
          {actor.isSelf && (
            <>
              <BigButton
                icon={Search}
                title="Investigar"
                hint={actor.onMap ? "O que há por perto" : "Precisa estar no mapa"}
                disabled={!actor.onMap}
                onClick={act(onInvestigate)}
              />
              <BigButton
                icon={Dices}
                title="Testar"
                hint="Rolar uma perícia"
                onClick={() => setView("test")}
              />
            </>
          )}
        </div>
      </section>
    );

  return (
    <section className="space-y-3">
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold outline-none">
        Ações
      </h2>
      {rescue}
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
                ? "Entra no mapa ao lado do personagem"
                : "Exige estar no mapa"
          }
          disabled={!companion.inScene && !actor.onMap}
          onClick={onCompanion}
        />
      )}
    </section>
  );
}
