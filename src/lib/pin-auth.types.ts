export type PinSession = {
  accessToken: string;
  refreshToken: string;
  userId: string;
};

export type PinAuthResult =
  | { success: true; session: PinSession; characterId?: string }
  | { success: false; error: string };

export type PinAccessOptions = {
  masterConfigured: boolean;
  characters: { id: string; name: string; hasPin: true }[];
};
