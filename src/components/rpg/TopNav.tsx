import { Link, useLocation } from "@tanstack/react-router";
import {
  Backpack,
  Crown,
  Lock,
  LogOut,
  Map as MapIcon,
  Package,
  Play,
  Radio,
  Skull,
  Smartphone,
  Theater,
  Users,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { RollDrawer } from "@/components/rpg/RollDrawer";
import { MasterUnlockModal } from "@/components/rpg/MasterUnlockModal";
import { ChangePinDialog } from "@/components/rpg/ChangePinDialog";
import { useMasterAuth } from "@/context/MasterAuthContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { messagesQuery } from "@/lib/rpg-queries";
import { usePlayerCharacterId } from "@/lib/player-character";
import { unreadPhoneMessages } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { setSessionMode, useSessionMode } from "@/lib/session-mode";
import { AudioControlPill } from "@/components/rpg/AudioSyncGlobal";

const LINKS = [
  { to: "/", label: "Personagens", short: "Fichas", icon: Users, exact: true, restricted: false },
  {
    to: "/bestiario",
    label: "Bestiário",
    short: "Monstros",
    icon: Skull,
    exact: false,
    restricted: false,
  },
  {
    to: "/combate",
    label: "Combate",
    short: "Combate",
    icon: MapIcon,
    exact: false,
    restricted: false,
  },
  {
    to: "/celular",
    label: "Linha",
    short: "Linha",
    icon: Smartphone,
    exact: false,
    restricted: false,
  },
  {
    to: "/itens",
    label: "Itens",
    short: "Itens",
    icon: Package,
    exact: false,
    restricted: true,
  },
  {
    to: "/mestre",
    label: "Mestre",
    short: "Mestre",
    icon: Theater,
    exact: false,
    restricted: true,
  },
] as const;

const linkClass =
  "font-display text-lg font-semibold text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary flex items-center gap-1.5";

const playerLinkClass =
  "font-display text-lg font-semibold text-muted-foreground transition-colors hover:text-foreground flex items-center gap-1.5";

export function TopNav() {
  const { isMaster, lock } = useMasterAuth();
  const location = useLocation();
  const { data: messages } = useQuery(messagesQuery);
  const characterId = usePlayerCharacterId();
  const session = useSessionMode() && isMaster;
  useEffect(() => {
    document.documentElement.toggleAttribute("data-session", session);
  }, [session]);
  const [lastReadAt, setLastReadAt] = useState<string | null>(null);

  useEffect(() => {
    setLastReadAt(
      characterId ? localStorage.getItem(`eco_caidos_phone_read_${characterId}`) : null,
    );
  }, [characterId, location.pathname]);

  useEffect(() => {
    if (!characterId || !messages) return;
    const key = `eco_caidos_phone_read_${characterId}`;
    if (!localStorage.getItem(key)) {
      const latest = messages.reduce(
        (time, message) => Math.max(time, Date.parse(message.created_at) || 0),
        0,
      );
      const initialReadAt = new Date(Math.max(Date.now(), latest)).toISOString();
      localStorage.setItem(key, initialReadAt);
      setLastReadAt(initialReadAt);
    }
  }, [characterId, messages]);

  useEffect(() => {
    if (location.pathname !== "/celular" || !characterId) return;
    const readAt = new Date().toISOString();
    localStorage.setItem(`eco_caidos_phone_read_${characterId}`, readAt);
    setLastReadAt(readAt);
  }, [characterId, location.pathname]);

  const unreadCount = unreadPhoneMessages(messages ?? [], characterId, lastReadAt);

  const characterLink = characterId ? `/personagem/${characterId}` : "/";
  const onBackpack = (location.search as { aba?: string }).aba === "mochila";
  const onSheet = location.pathname === characterLink;

  // Mestre vê todas as abas; jogador vê Agir, Ficha, Mochila e Linha.
  const navLinks: {
    to: string;
    search?: { aba: "mochila" };
    /** Ficha e Mochila moram no mesmo endereço, então o jogador marca a aba atual à mão. */
    active?: boolean;
    label: string;
    short: string;
    icon: typeof Users;
    exact: boolean;
    restricted: boolean;
  }[] = isMaster
    ? [
        { to: "/", label: "Fichas", short: "Fichas", icon: Users, exact: true, restricted: false },
        { to: "/bestiario", label: "Bestiário", short: "Monstros", icon: Skull, exact: false, restricted: true },
        { to: "/combate", label: "Combate", short: "Combate", icon: MapIcon, exact: false, restricted: false },
        { to: "/celular", label: "Linha", short: "Linha", icon: Smartphone, exact: false, restricted: false },
        { to: "/itens", label: "Itens", short: "Itens", icon: Package, exact: false, restricted: true },
        { to: "/mestre", label: "Mestre", short: "Mestre", icon: Theater, exact: false, restricted: true },
      ]
    : [
        { to: "/combate", active: location.pathname === "/combate", label: "Agir", short: "Agir", icon: Zap, exact: false, restricted: false },
        { to: characterLink, active: onSheet && !onBackpack, label: "Ficha", short: "Ficha", icon: Users, exact: true, restricted: false },
        // Sem personagem neste aparelho não há mochila para abrir.
        ...(characterId
          ? [{ to: characterLink, search: { aba: "mochila" as const }, active: onSheet && onBackpack, label: "Mochila", short: "Mochila", icon: Backpack, exact: true, restricted: false }]
          : []),
        { to: "/celular", active: location.pathname === "/celular", label: "Linha", short: "Linha", icon: Smartphone, exact: false, restricted: false },
      ];

  // Bestiário e Itens são preparo: saem das duas barras no Modo Sessão.
  const shownLinks = session
    ? navLinks.filter((l) => l.to !== "/bestiario" && l.to !== "/itens")
    : navLinks;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 md:gap-4 md:px-6">
          <Link to="/" className="whitespace-nowrap font-display text-xl font-bold uppercase sm:text-2xl">
            Eco dos <span className="text-primary">Caídos</span>
          </Link>

          <nav className="hidden items-center gap-5 md:flex">
            {shownLinks.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                {...(l.search ? { search: l.search } : {})}
                className={isMaster ? linkClass : cn(playerLinkClass, l.active && "text-primary")}
                activeOptions={{ exact: l.exact }}
                aria-current={isMaster ? undefined : l.active ? "page" : false}
              >
                <span>{l.label}</span>
                {l.to === "/celular" && unreadCount > 0 && (
                  <span className="rounded-full bg-destructive px-1.5 text-[10px] leading-4 text-destructive-foreground">
                    {unreadCount}
                  </span>
                )}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {/* Controle de Volume Pessoal */}
            <AudioControlPill />

            {isMaster && (
              <Button
                variant={session ? "default" : "outline"}
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold uppercase"
                aria-pressed={session}
                title="Modo Sessão: esconde o preparo durante o jogo"
                onClick={() => setSessionMode(!session)}
              >
                <Play className="size-3.5" /> Sessão
              </Button>
            )}

            {/* Status do Mestre */}
            {isMaster ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 border-primary/40 bg-primary/10 text-xs font-semibold uppercase text-primary hover:bg-primary/20"
                  >
                    <Crown className="size-3.5" />
                    <span className="sr-only sm:not-sr-only">Mestre Ativo</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-display text-xs uppercase tracking-wider text-muted-foreground">
                    Controle de Acesso
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link to="/mestre" className="cursor-pointer font-medium">
                      <Theater className="mr-2 size-4" /> Painel do Mestre
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <div className="p-1">
                    <ChangePinDialog
                      trigger={
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start text-xs font-normal"
                        >
                          Alterar PIN de Acesso
                        </Button>
                      }
                    />
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={lock}
                    className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <LogOut className="mr-2 size-4" /> Bloquear Modo Mestre
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <MasterUnlockModal
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 text-xs text-muted-foreground hover:border hover:border-border hover:text-foreground"
                    title="Acesso exclusivo do mestre"
                  >
                    <Lock className="size-3.5" /> Acesso Mestre
                  </Button>
                }
              />
            )}

            <span
              className="hidden items-center gap-1.5 whitespace-nowrap text-xs text-success xl:flex"
              title="Tudo atualiza ao vivo para todos"
            >
              <Radio className="size-3.5" /> Ao vivo
            </span>
            <RollDrawer />
          </div>
        </div>
      </header>

      {/* Barra de baixo no celular */}
      <nav
        aria-label="Navegação"
        className={`fixed inset-x-0 bottom-0 z-40 grid ${
          isMaster ? (session ? "grid-cols-4" : "grid-cols-6") : navLinks.length === 4 ? "grid-cols-4" : "grid-cols-3"
        } border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden`}
      >
        {shownLinks.map((l) => (
          <Link
            key={l.label}
            to={l.to}
            {...(l.search ? { search: l.search } : {})}
            activeOptions={{ exact: l.exact }}
            aria-current={isMaster ? undefined : l.active ? "page" : false}
            className={cn(
              "relative flex flex-col items-center gap-0.5 py-2 font-display text-xs font-semibold text-muted-foreground",
              isMaster ? "data-[status=active]:text-primary" : l.active && "text-primary",
            )}
          >
            <div className="relative">
              <l.icon className="size-5" />
              {l.to === "/celular" && unreadCount > 0 && (
                <span className="absolute -right-2 -top-2 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] leading-4 text-destructive-foreground">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </div>
            {l.short}
          </Link>
        ))}
      </nav>
    </>
  );
}
