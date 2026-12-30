import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PinAuthResult, PinAccessOptions } from "./pin-auth.types";

const pinSchema = z.string().trim().min(3).max(128);

export const getPinAccessOptions = createServerFn({ method: "GET" }).handler(
  async (): Promise<PinAccessOptions> => {
    const { getPinAccessOptions: readOptions } = await import("./pin-auth.server");
    return readOptions();
  },
);

export const loginMasterWithPin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ pin: pinSchema }))
  .handler(async ({ data }): Promise<PinAuthResult> => {
    const { loginMaster } = await import("./pin-auth.server");
    return loginMaster(data.pin);
  });

export const setupMasterWithPin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ pin: pinSchema }))
  .handler(async ({ data }): Promise<PinAuthResult> => {
    const { setupMaster } = await import("./pin-auth.server");
    return setupMaster(data.pin);
  });

export const changeMasterWithPin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ currentPin: pinSchema, newPin: pinSchema }))
  .handler(async ({ data }): Promise<PinAuthResult> => {
    const { changeMaster } = await import("./pin-auth.server");
    return changeMaster(data.currentPin, data.newPin);
  });

export const loginCharacterWithPin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ characterId: z.string().uuid(), pin: pinSchema }))
  .handler(async ({ data }): Promise<PinAuthResult> => {
    const { loginCharacter } = await import("./pin-auth.server");
    return loginCharacter(data.characterId, data.pin);
  });

export const setCharacterPin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ characterId: z.string().uuid(), pin: pinSchema }))
  .handler(async ({ data, context }) => {
    const { data: allowed, error } = await context.supabase.rpc("can_edit_character", {
      _character_id: data.characterId,
    });
    if (error || !allowed) {
      return { success: false, error: "Sem permissão para alterar esta ficha." };
    }
    const { setCharacterPin: savePin } = await import("./pin-auth.server");
    return savePin(data.characterId, data.pin);
  });
