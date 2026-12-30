export type PinSession = {
  accessToken: string;
  refreshToken: string;
  userId: string;
};

export type NewCharacter = {
  name: string;
  playerName: string;
  concept: string;
  attributes: Record<"intelecto" | "psique" | "fisico" | "motor", number>;
  noFungus: boolean;
  pin: string;
};

export type PinAuthResult =
  | { success: true; session: PinSession; characterId?: string }
  /** Com `characterId`, a ficha nasceu e só a entrada falhou. */
  | { success: false; error: string; characterId?: string };

export type PinAccessOptions = {
  masterConfigured: boolean;
  characters: { id: string; name: string; hasPin: true }[];
};
