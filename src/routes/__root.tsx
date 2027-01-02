import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { MasterAuthProvider } from "@/context/MasterAuthContext";
import { SilentRollToggle } from "@/components/rpg/SilentRollToggle";
import { RollBurst } from "@/components/rpg/RollBurst";
import { SceneReveal } from "@/components/rpg/SceneReveal";
import { XpCelebration } from "@/components/rpg/XpCelebration";
import { FallWatcher } from "@/components/rpg/FallWatcher";
import { DilemmaOverlay } from "@/components/rpg/DilemmaOverlay";
import { DocumentOverlay } from "@/components/rpg/ItemDocument";
import { SkillWhisperOverlay } from "@/components/rpg/SkillWhisperOverlay";
import { AudioSyncGlobal } from "@/components/rpg/AudioSyncGlobal";
import { TopNav } from "@/components/rpg/TopNav";
import { Toaster } from "@/components/ui/sonner";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Essa página não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Essa página não carregou
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A conexão com a cena se perdeu. Recarregar ou voltar ao início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar de novo
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Eco dos Caídos — Fichas de RPG" },
      { name: "description", content: "Eco dos Caídos: fichas de RPG no estilo Disco Elysium." },
      { property: "og:title", content: "Eco dos Caídos — Fichas de RPG" },
      { property: "og:description", content: "Eco dos Caídos: fichas de RPG no estilo Disco Elysium." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Barlow:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RealtimeSync() {
  useRealtimeSync();
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const location = useLocation();
  const isAuthPage = location.pathname === "/auth";

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => subscription.unsubscribe();
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <MasterAuthProvider>
        {!isAuthPage && <RealtimeSync />}
        {!isAuthPage && <TopNav />}
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <div className={isAuthPage ? "" : "pb-20 md:pb-0"}>
          <Outlet />
        </div>
        {!isAuthPage && (
          <>
            <SceneReveal />
            <XpCelebration />
            <FallWatcher />
            <RollBurst />
            <SkillWhisperOverlay />
            <DocumentOverlay />
            <DilemmaOverlay />
            <AudioSyncGlobal />
            <SilentRollToggle />
          </>
        )}
        <Toaster position="top-center" theme="dark" />
      </MasterAuthProvider>
    </QueryClientProvider>
  );
}
