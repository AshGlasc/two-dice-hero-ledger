import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Lock, User, UserPlus } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { Stepper } from "@/components/rpg/Stepper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SANITY_MAX_FREE } from "@/lib/sanity";
import { ATTRIBUTE_THEME } from "@/lib/attribute-theme";
import { hasInfection } from "@/lib/infection";
import { createCharacterWithPin } from "@/lib/pin-auth.functions";
import { checkCanCreateCharacter, setPlayerCharacterId } from "@/lib/player-character";
import { charactersQuery } from "@/lib/rpg-queries";
import { ATTRIBUTES, ATTRIBUTE_MIN, type AttributeKey } from "@/lib/skills";
import { ATTRIBUTE_POOL, attributeMaxFor, attributePoolUsed } from "@/lib/progression";
import { cn } from "@/lib/utils";

/** Mensagem do servidor, pronta para a tela. */
class EntryError extends Error {}

const START: Record<AttributeKey, number> = { intelecto: 2, psique: 2, fisico: 2, motor: 2 };
const INDONESIAN_NAME_SUGGESTIONS = [
  "Siti Aminah",
  "Budi Santoso",
  "Dewi Lestari",
  "Agus Pratama",
  "Made Suryani",
  "Wayan Putra",
  "Ratna Wibowo",
  "Slamet Riyadi",
  "Nyoman Kartika",
  "Rudi Hartono",
];

const FUNGUS_CHOICES = [
  {
    free: false,
    name: "Nicles Base",
    text: "O fungo comum vive no corpo e fala com aparelhos e pessoas.",
  },
  {
    free: true,
    name: "Sem Fungo",
    text: "+20% de PV e sanidade, +2 para achar contaminação.",
  },
];

/** `withPin`: na tela de entrada, quem ainda não tem ficha cria uma já com PIN e entra com ela. */
export function NewCharacterDialog({ withPin = false }: { withPin?: boolean }) {
  const [pin, setPin] = useState("");
  const createWithPin = useServerFn(createCharacterWithPin);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [player, setPlayer] = useState("");
  const [concept, setConcept] = useState("");
  const [attrs, setAttrs] = useState(START);
  const [fungusFree, setFungusFree] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { isMaster } = useMasterAuth();
  const { data: characters = [] } = useQuery({ ...charactersQuery, enabled: !withPin });
  // Antes da migração 0038 a escolha não tem onde ser gravada.
  const { data: columnReady = false } = useQuery({
    queryKey: ["fungus-column"],
    enabled: open && !withPin && characters.length === 0,
    queryFn: async () =>
      !(await supabase.from("characters").select("fungus").limit(1)).error,
  });
  const canChooseFungus =
    withPin ||
    (characters.length > 0 ? characters.every(hasInfection) : columnReady);
  const check: ReturnType<typeof checkCanCreateCharacter> = withPin
    ? { allowed: true }
    : checkCanCreateCharacter(characters, isMaster);

  const reset = () => {
    setOpen(false);
    setName("");
    setPlayer("");
    setConcept("");
    setAttrs(START);
    setFungusFree(false);
    setPin("");
  };
  /** Trava na hora: dois cliques no mesmo instante não criam duas fichas. */
  const sending = useRef(false);
  const create = useMutation({
    onSettled: () => {
      sending.current = false;
    },
    mutationFn: async () => {
      if (withPin) {
        const result = await createWithPin({
          data: {
            name: name.trim(),
            playerName: player.trim(),
            concept: concept.trim(),
            attributes: attrs,
            noFungus: fungusFree,
            pin: pin.trim(),
          },
        });
        if (!result.success) {
          // A ficha já existe: outro envio do formulário criaria uma segunda.
          if (result.characterId) reset();
          throw new EntryError(result.error);
        }
        // Antes da sessão: abrir a sessão já troca de tela, e a tela nova precisa saber de quem é.
        if (result.characterId) setPlayerCharacterId(result.characterId);
        const { error } = await supabase.auth.setSession({
          access_token: result.session.accessToken,
          refresh_token: result.session.refreshToken,
        });
        if (error || !result.characterId) {
          reset();
          throw new EntryError("Ficha criada. Falta entrar: botão Entrar com PIN.");
        }
        return result.characterId;
      }
      const { data, error } = await supabase
        .from("characters")
        .insert({
          name: name.trim(),
          player_name: player.trim(),
          concept: concept.trim(),
          energia_atual: 10 + 2 * attrs.fisico + 2 * attrs.psique,
          energia_maxima: 10 + 2 * attrs.fisico + 2 * attrs.psique,
          ...attrs,
          ...(fungusFree
            ? { fungus: "none", sanity_current: SANITY_MAX_FREE, sanity_max: SANITY_MAX_FREE }
            : {}),
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => {
      if (!isMaster) {
        setPlayerCharacterId(id);
      }
      await qc.invalidateQueries({ queryKey: ["characters"] });
      qc.invalidateQueries({ queryKey: ["group"] });
      reset();
      navigate({ to: "/personagem/$id", params: { id } });
    },
    onError: (e) => {
      console.error(e);
      toast.error(e instanceof EntryError ? e.message : "Não foi possível criar o personagem.");
      if (withPin) void qc.invalidateQueries({ queryKey: ["pin-access-options"] });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || sending.current) return;
    sending.current = true;
    create.mutate();
  };

  // Se o jogador comum já possui um personagem ativo
  if (!check.allowed && check.existingCharacter) {
    const existing = check.existingCharacter;
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="paint" size="lg" className="gap-2">
            <User className="size-5" /> Personagem: {existing.name}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-2 text-warning">
              <Lock className="size-5" />
              <DialogTitle className="font-display text-2xl uppercase">
                Limite de Personagem
              </DialogTitle>
            </div>
            <DialogDescription asChild>
              <div className="space-y-2 pt-2 text-sm text-foreground/90">
              <p>
                Jogadores podem criar apenas <strong>1 personagem por vez</strong> nesta mesa. O
                mestre da mesa não possui essa restrição.
              </p>
              <div className="rounded-lg border border-border bg-card p-3">
                <span className="text-xs uppercase text-muted-foreground">
                  Personagem ativo:
                </span>
                <p className="font-display text-xl font-bold uppercase text-primary">
                  {existing.name}
                </p>
                {existing.concept && (
                  <p className="text-xs italic text-muted-foreground">{existing.concept}</p>
                )}
              </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Fechar
            </Button>
            <Button asChild variant="paint" onClick={() => setOpen(false)}>
              <Link to="/personagem/$id" params={{ id: existing.id }}>
                Abrir Ficha
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="paint" size="lg" className="gap-2">
          {isMaster ? <Crown className="size-5 text-warning" /> : <UserPlus className="size-5" />}
          Novo personagem {isMaster && "(Mestre)"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="font-display text-3xl uppercase">Novo personagem</DialogTitle>
              {isMaster && (
                <span className="flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs font-bold uppercase text-primary">
                  <Crown className="size-3" /> Mestre (Sem limites)
                </span>
              )}
            </div>
            <DialogDescription>
              Cada perícia começa com o valor do atributo e evolui com pontos.
              {!isMaster && " (Jogadores possuem 1 personagem por vez)."}
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5">
            <span className="label-caps text-muted-foreground">Nome do personagem · Indonésia</span>
            <Input
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Siti Aminah, Budi Santoso, Made Suryani"
              required
              autoFocus
            />
            <button
              type="button"
              className="text-xs text-primary underline-offset-2 hover:underline"
              onClick={() =>
                setName(
                  INDONESIAN_NAME_SUGGESTIONS[
                    Math.floor(Math.random() * INDONESIAN_NAME_SUGGESTIONS.length)
                  ]!,
                )
              }
            >
              Sugerir nome local
            </button>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="label-caps text-muted-foreground">Jogador</span>
              <Input value={player} maxLength={80} onChange={(e) => setPlayer(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="label-caps text-muted-foreground">Conceito</span>
              <Input
                placeholder="Ex.: investigador de Djakarta, ex-estudante de Yogyakarta"
                value={concept}
                maxLength={200}
                onChange={(e) => setConcept(e.target.value)}
              />
            </label>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Restam {ATTRIBUTE_POOL - attributePoolUsed(attrs)} de {ATTRIBUTE_POOL} pontos · máximo 7
              por atributo
            </p>
            {ATTRIBUTES.map((a) => {
              const theme = ATTRIBUTE_THEME[a.key];
              return (
                <div
                  key={a.key}
                  className={cn(
                    "flex items-center justify-between rounded-md border px-4 py-2",
                    theme.border,
                    theme.soft,
                  )}
                >
                  <span className={cn("font-display text-xl font-bold uppercase", theme.text)}>
                    {a.name}
                  </span>
                  <Stepper
                    label={a.name}
                    value={attrs[a.key]}
                    min={ATTRIBUTE_MIN}
                    max={attributeMaxFor(attrs, a.key)}
                    onChange={(v) => setAttrs((s) => ({ ...s, [a.key]: v }))}
                  />
                </div>
              );
            })}
          </div>
          {canChooseFungus && (
            <fieldset className="space-y-2">
              <legend className="label-caps text-muted-foreground">Fungo</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {FUNGUS_CHOICES.map((choice) => (
                  <button
                    key={choice.name}
                    type="button"
                    aria-pressed={fungusFree === choice.free}
                    onClick={() => setFungusFree(choice.free)}
                    className={cn(
                      "rounded-md border p-3 text-left",
                      fungusFree === choice.free
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card",
                    )}
                  >
                    <span className="block font-display text-xl font-bold">{choice.name}</span>
                    <span className="block text-sm text-muted-foreground">{choice.text}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {withPin && (
            <label className="block space-y-1.5">
              <span className="label-caps text-muted-foreground">PIN do personagem</span>
              <Input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                placeholder="Mínimo de 4 números"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                minLength={4}
                maxLength={128}
                required
              />
              <span className="block text-xs text-muted-foreground">
                O PIN abre esta ficha em qualquer aparelho. Sem ele, só o mestre libera a entrada.
              </span>
            </label>
          )}
          <DialogFooter>
            <Button
              type="submit"
              variant="paint"
              disabled={create.isPending || !name.trim() || (withPin && pin.trim().length < 4)}
            >
              Criar ficha
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
