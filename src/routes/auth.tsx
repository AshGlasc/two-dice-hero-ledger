import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { PinLoginDialog } from "@/components/rpg/CharacterPinDialogs";
import { NewCharacterDialog } from "@/components/rpg/NewCharacterDialog";
import { MasterLockScreen } from "@/components/rpg/MasterLockScreen";
import { supabase } from "@/integrations/supabase/client";
import { getPinAccessOptions } from "@/lib/pin-auth.functions";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    // Conta de jogador vai direto para a ficha dela (e-mail montado em pin-auth.server.ts).
    const id = /^character-(.+)@eco-caidos\.local$/.exec(data.user.email ?? "")?.[1];
    if (id) throw redirect({ to: "/personagem/$id", params: { id } });
    throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Entrar na mesa — Eco dos Caídos" },
      { name: "description", content: "Acesso por PIN às fichas e aos bastidores da mesa." },
      { property: "og:title", content: "Entrar na mesa — Eco dos Caídos" },
      { property: "og:description", content: "Acesso por PIN às fichas e aos bastidores da mesa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const readOptions = useServerFn(getPinAccessOptions);
  const { data: options } = useQuery({
    queryKey: ["pin-access-options"],
    queryFn: () => readOptions(),
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <header className="mb-8 text-center">
        <p className="label-caps text-primary">Mesa protegida</p>
        <h1 className="mt-2 font-display text-5xl font-bold uppercase">Eco dos Caídos</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Personagem novo, retorno com o PIN da ficha ou bastidores com o PIN do mestre.
        </p>
      </header>
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        <NewCharacterDialog withPin />
        <PinLoginDialog characters={options?.characters ?? []} />
      </div>
      <MasterLockScreen onSuccess={() => void navigate({ to: "/" })} />
    </main>
  );
}
