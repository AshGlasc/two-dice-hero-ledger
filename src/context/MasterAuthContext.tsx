import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import {
  changeMasterWithPin,
  getPinAccessOptions,
  loginMasterWithPin,
  setupMasterWithPin,
} from "@/lib/pin-auth.functions";
import type { MasterConfig } from "@/lib/master-auth";
import type { PinAuthResult } from "@/lib/pin-auth.types";

interface MasterAuthContextType {
  isMaster: boolean;
  isConfigured: boolean | null;
  isLoading: boolean;
  config: MasterConfig | null;
  unlock: (pin: string, remember?: boolean) => Promise<{ success: boolean; error?: string }>;
  lock: () => void;
  setupPin: (pin: string, remember?: boolean) => Promise<{ success: boolean; error?: string }>;
  changePin: (currentPin: string, newPin: string) => Promise<{ success: boolean; error?: string }>;
  refresh: () => Promise<void>;
}

const MasterAuthContext = createContext<MasterAuthContextType | undefined>(undefined);

async function storeSession(result: PinAuthResult) {
  if (!result.success) return result;
  const { error } = await supabase.auth.setSession({
    access_token: result.session.accessToken,
    refresh_token: result.session.refreshToken,
  });
  if (error) return { success: false as const, error: "Não foi possível abrir a sessão." };
  return result;
}

export function MasterAuthProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<MasterConfig | null>(null);
  const [isMaster, setIsMaster] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const readOptions = useServerFn(getPinAccessOptions);
  const loginMaster = useServerFn(loginMasterWithPin);
  const setupMaster = useServerFn(setupMasterWithPin);
  const changeMaster = useServerFn(changeMasterWithPin);

  const loadConfig = useCallback(async () => {
    setIsLoading(true);
    try {
      const options = await readOptions();
      setConfig({ configured: options.masterConfigured });
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setIsMaster(false);
        return;
      }
      const { data: role } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userData.user.id)
        .eq("role", "master")
        .maybeSingle();
      setIsMaster(role?.role === "master");
    } catch (error) {
      console.error("Não foi possível verificar a sessão da mesa.", error);
      setIsMaster(false);
    } finally {
      setIsLoading(false);
    }
  }, [readOptions]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const unlock = async (pin: string, _remember = false) => {
    const result = await storeSession(await loginMaster({ data: { pin } }));
    if (result.success) setIsMaster(true);
    return result.success
      ? { success: true }
      : { success: false, error: result.error };
  };

  const setupPin = async (pin: string, _remember = false) => {
    const result = await storeSession(await setupMaster({ data: { pin } }));
    if (result.success) {
      setConfig({ configured: true });
      setIsMaster(true);
    }
    return result.success
      ? { success: true }
      : { success: false, error: result.error };
  };

  const lock = () => {
    setIsMaster(false);
    void supabase.auth.signOut();
  };

  const handleChangePin = async (currentPin: string, newPin: string) => {
    const result = await storeSession(await changeMaster({ data: { currentPin, newPin } }));
    if (result.success) {
      setConfig({ configured: true });
      setIsMaster(true);
    }
    return result.success
      ? { success: true }
      : { success: false, error: result.error };
  };

  return (
    <MasterAuthContext.Provider
      value={{
        isMaster,
        isConfigured: config ? config.configured : null,
        isLoading,
        config,
        unlock,
        lock,
        setupPin,
        changePin: handleChangePin,
        refresh: loadConfig,
      }}
    >
      {children}
    </MasterAuthContext.Provider>
  );
}

export function useMasterAuth() {
  const context = useContext(MasterAuthContext);
  if (!context) {
    throw new Error("useMasterAuth deve ser utilizado dentro de um MasterAuthProvider");
  }
  return context;
}
