import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, LogIn } from "lucide-react";
import { useState, type FormEvent } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { loginCharacterWithPin, setCharacterPin } from "@/lib/pin-auth.functions";
import { setPlayerCharacterId } from "@/lib/player-character";

export type CharacterLoginOption = {
  id: string;
  name: string;
  pin_hash?: string;
  hasPin?: boolean;
};

/** Abre o próprio personagem em outro aparelho digitando o PIN dele. */
export function PinLoginDialog({ characters }: { characters: CharacterLoginOption[] }) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [pin, setPin] = useState("");
  const navigate = useNavigate();
  const login = useServerFn(loginCharacterWithPin);
  const withPin = characters.filter((character) => character.hasPin ?? Boolean(character.pin_hash));

  const mutation = useMutation({
    mutationFn: async ({ characterId, pin: value }: { characterId: string; pin: string }) => {
      const result = await login({ data: { characterId, pin: value } });
      if (!result.success) throw new Error(result.error);
      // Antes da sessão: abrir a sessão já troca de tela, e a tela nova precisa saber de quem é.
      if (result.characterId) setPlayerCharacterId(result.characterId);
      const { error } = await supabase.auth.setSession({
        access_token: result.session.accessToken,
        refresh_token: result.session.refreshToken,
      });
      if (error) throw new Error("Não foi possível abrir a sessão.");
      return result;
    },
    onSuccess: (result) => {
      if (!result.characterId) return;
      setPlayerCharacterId(result.characterId);
      setOpen(false);
      setPin("");
      toast.success("Personagem liberado neste aparelho.");
      void navigate({ to: "/personagem/$id", params: { id: result.characterId } });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (id) mutation.mutate({ characterId: id, pin });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <LogIn /> Entrar com PIN
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Retomar personagem</DialogTitle>
          <DialogDescription>O PIN do personagem libera a ficha neste aparelho.</DialogDescription>
        </DialogHeader>
        {withPin.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum personagem com PIN. O PIN nasce junto com a ficha, em Novo personagem.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <select
              className="h-10 w-full rounded-md border border-border bg-card px-2 text-sm"
              value={id}
              onChange={(event) => setId(event.target.value)}
              required
              aria-label="Personagem"
            >
              <option value="">Personagem</option>
              {withPin.map((character) => (
                <option key={character.id} value={character.id}>
                  {character.name}
                </option>
              ))}
            </select>
            <Input
              type="password"
              inputMode="numeric"
              placeholder="PIN"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              required
            />
            <Button type="submit" variant="paint" className="w-full" disabled={mutation.isPending || !id}>
              {mutation.isPending ? "Verificando..." : "Entrar"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Criar ou trocar o PIN do personagem (dono ou mestre). */
export function SetPinDialog({ characterId, hasPin }: { characterId: string; hasPin: boolean }) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const savePin = useServerFn(setCharacterPin);

  const mutation = useMutation({
    mutationFn: async (value: string) => {
      const result = await savePin({ data: { characterId, pin: value } });
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      toast.success("PIN salvo. A ficha abre em qualquer aparelho.");
      setPin("");
      setOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate(pin);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={hasPin ? "outline" : "paint"} size="sm">
          <KeyRound /> {hasPin ? "Trocar PIN" : "Criar PIN"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{hasPin ? "Trocar PIN" : "Criar PIN"} do personagem</DialogTitle>
          <DialogDescription>
            O PIN abre este personagem no celular, no computador ou em qualquer aparelho.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input
            type="password"
            inputMode="numeric"
            placeholder="Novo PIN (mínimo 4)"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            minLength={4}
            required
          />
          <Button type="submit" variant="paint" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? "Salvando..." : "Salvar PIN"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
