import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PinAccessOptions, PinAuthResult, PinSession } from "./pin-auth.types";

const MASTER_CONFIG_ID = 2;
const MASTER_EMAIL = "master@eco-caidos.local";

type MasterConfig = { hash: string; salt: string; updated_at?: string };
type AuthUser = { id: string; email: string };

function masterPassword(hash: string) {
  return `eco-master-${hash}`;
}

function characterPassword(hash: string) {
  return `eco-character-${hash}`;
}

export async function hashPin(pin: string, salt: string) {
  const bytes = new TextEncoder().encode(`${salt}:${pin.trim()}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function makeSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readMasterConfig(): Promise<MasterConfig | null> {
  const { data, error } = await supabaseAdmin
    .from("gm_notes")
    .select("content, updated_at")
    .eq("id", MASTER_CONFIG_ID)
    .maybeSingle();
  if (error) throw error;
  if (!data?.content) return null;
  try {
    const parsed = JSON.parse(data.content) as { hash?: string; salt?: string };
    if (!parsed.hash || !parsed.salt) return null;
    return { hash: parsed.hash, salt: parsed.salt, updated_at: data.updated_at };
  } catch {
    return null;
  }
}

async function findUserByEmail(email: string): Promise<AuthUser | null> {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  const user = data.users.find((candidate) => candidate.email === email);
  return user?.email ? { id: user.id, email: user.email } : null;
}

async function ensureUser(email: string, password: string, userId?: string): Promise<AuthUser> {
  if (userId) {
    const { data: current, error: readError } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (readError || !current.user) throw new Error("Conta de acesso não encontrada.");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password });
    if (error) throw error;
    return { id: userId, email: current.user.email ?? email };
  }

  const existing = await findUserByEmail(email);
  if (existing) return ensureUser(email, password, existing.id);

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("Não foi possível criar o acesso.");
  return { id: data.user.id, email };
}

async function createSession(user: AuthUser, password: string): Promise<PinSession> {
  const { data, error } = await supabaseAdmin.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (error || !data.session || !data.user) {
    throw new Error("Não foi possível abrir a sessão.");
  }
  return {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    userId: data.user.id,
  };
}

async function ensureMasterUser(password: string): Promise<AuthUser> {
  const { data: settings, error } = await supabaseAdmin
    .from("app_settings")
    .select("master_user_id")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  const user = await ensureUser(MASTER_EMAIL, password, settings?.master_user_id ?? undefined);
  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: user.id, role: "master" }, { onConflict: "user_id,role" });
  if (roleError) throw roleError;
  if (settings?.master_user_id !== user.id) {
    const { error: saveError } = await supabaseAdmin
      .from("app_settings")
      .upsert({ id: 1, master_user_id: user.id });
    if (saveError) throw saveError;
  }
  return user;
}

export async function getPinAccessOptions(): Promise<PinAccessOptions> {
  const [config, characters] = await Promise.all([
    readMasterConfig(),
    supabaseAdmin
      .from("characters")
      .select("id, name")
      .neq("pin_hash", "")
      .order("name", { ascending: true }),
  ]);
  if (characters.error) throw characters.error;
  return {
    masterConfigured: Boolean(config),
    characters: (characters.data ?? []).map((character) => ({
      id: character.id,
      name: character.name,
      hasPin: true,
    })),
  };
}

export async function loginMaster(pin: string): Promise<PinAuthResult> {
  const config = await readMasterConfig();
  if (!config) return { success: false, error: "PIN do mestre ainda não foi configurado." };
  if ((await hashPin(pin, config.salt)) !== config.hash) {
    return { success: false, error: "PIN incorreto." };
  }
  const password = masterPassword(config.hash);
  const user = await ensureMasterUser(password);
  return { success: true, session: await createSession(user, password) };
}

export async function setupMaster(pin: string): Promise<PinAuthResult> {
  if (await readMasterConfig()) {
    return { success: false, error: "Já existe um PIN de mestre. PIN atual obrigatório." };
  }
  const salt = makeSalt();
  const hash = await hashPin(pin, salt);
  const password = masterPassword(hash);
  const user = await ensureMasterUser(password);
  const { error } = await supabaseAdmin.from("gm_notes").upsert({
    id: MASTER_CONFIG_ID,
    content: JSON.stringify({ hash, salt, created_at: new Date().toISOString() }),
  });
  if (error) throw error;
  return { success: true, session: await createSession(user, password) };
}

export async function changeMaster(pin: string, newPin: string): Promise<PinAuthResult> {
  const config = await readMasterConfig();
  if (!config) return { success: false, error: "PIN do mestre ainda não foi configurado." };
  if ((await hashPin(pin, config.salt)) !== config.hash) {
    return { success: false, error: "PIN atual incorreto." };
  }
  const salt = makeSalt();
  const hash = await hashPin(newPin, salt);
  const password = masterPassword(hash);
  const user = await ensureMasterUser(password);
  const { error } = await supabaseAdmin
    .from("gm_notes")
    .update({ content: JSON.stringify({ hash, salt, created_at: new Date().toISOString() }) })
    .eq("id", MASTER_CONFIG_ID);
  if (error) throw error;
  return { success: true, session: await createSession(user, password) };
}

async function ensureCharacterUser(
  characterId: string,
  authUserId: string | null,
  password: string,
): Promise<AuthUser> {
  return ensureUser(`character-${characterId}@eco-caidos.local`, password, authUserId ?? undefined);
}

export async function loginCharacter(characterId: string, pin: string): Promise<PinAuthResult> {
  const { data: character, error } = await supabaseAdmin
    .from("characters")
    .select("id, pin_hash, pin_salt, auth_user_id, owner_id")
    .eq("id", characterId)
    .maybeSingle();
  if (error) throw error;
  if (!character?.pin_hash || !character.pin_salt) {
    return { success: false, error: "Esta ficha ainda não tem PIN." };
  }
  if ((await hashPin(pin, character.pin_salt)) !== character.pin_hash) {
    return { success: false, error: "PIN incorreto." };
  }
  const password = characterPassword(character.pin_hash);
  const user = await ensureCharacterUser(character.id, character.auth_user_id, password);
  const { error: linkError } = await supabaseAdmin
    .from("characters")
    .update({ auth_user_id: user.id, owner_id: character.owner_id ?? user.id })
    .eq("id", character.id);
  if (linkError) throw linkError;
  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: user.id, role: "player" }, { onConflict: "user_id,role" });
  if (roleError) throw roleError;
  return { success: true, session: await createSession(user, password), characterId: character.id };
}

export async function setCharacterPin(characterId: string, pin: string) {
  const { data: character, error } = await supabaseAdmin
    .from("characters")
    .select("id, auth_user_id")
    .eq("id", characterId)
    .maybeSingle();
  if (error) throw error;
  if (!character) return { success: false, error: "Personagem não encontrado." };
  const salt = makeSalt();
  const hash = await hashPin(pin, salt);
  const password = characterPassword(hash);
  const user = await ensureCharacterUser(character.id, character.auth_user_id, password);
  const { error: saveError } = await supabaseAdmin
    .from("characters")
    .update({ pin_hash: hash, pin_salt: salt, auth_user_id: user.id })
    .eq("id", characterId);
  if (saveError) throw saveError;
  return { success: true };
}
