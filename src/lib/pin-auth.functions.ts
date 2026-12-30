import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLAYER_ATTRIBUTE_MAX } from "@/lib/progression";
import { ATTRIBUTE_MIN } from "@/lib/skills";
import type { PinAuthResult, PinAccessOptions } from "./pin-auth.types";

/** Entrar aceita os PINs antigos, de 3; PIN novo pede 4. */
const pinSchema = z.string().trim().min(3).max(128);
const newPinSchema = pinSchema.min(4);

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
  .inputValidator(z.object({ pin: newPinSchema }))
  .handler(async ({ data }): Promise<PinAuthResult> => {
    const { setupMaster } = await import("./pin-auth.server");
    return setupMaster(data.pin);
  });

export const changeMasterWithPin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ currentPin: pinSchema, newPin: newPinSchema }))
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

const attribute = z.number().int().min(ATTRIBUTE_MIN).max(PLAYER_ATTRIBUTE_MAX);

export const createCharacterWithPin = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(80),
      playerName: z.string().trim().max(80),
      concept: z.string().trim().max(200),
      attributes: z.object({
        intelecto: attribute,
        psique: attribute,
        fisico: attribute,
        motor: attribute,
      }),
      noFungus: z.boolean(),
      pin: newPinSchema,
    }),
  )
  .handler(async ({ data }): Promise<PinAuthResult> => {
    const { createCharacter } = await import("./pin-auth.server");
    return createCharacter(data);
  });

export const setCharacterPin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ characterId: z.string().uuid(), pin: newPinSchema }))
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
