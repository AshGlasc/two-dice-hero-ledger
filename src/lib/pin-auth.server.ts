import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ATTRIBUTE_POOL, attributePoolUsed } from "@/lib/progression";
import { SANITY_MAX_FREE } from "@/lib/sanity";
import type { NewCharacter, PinAccessOptions, PinAuthResult, PinSession } from "./pin-auth.types";

const MASTER_CONFIG_ID = 2;
const CREATED_ONLY = "Ficha criada. Falta entrar: botão Entrar com PIN.";
const MASTER_EMAIL = "master@eco-caidos.local";

type MasterConfig = { hash: string; salt: string; updated_at?: string };
type AuthUser = { id: string; email: string };

/** A senha da conta depende de um segredo do servidor: quem lê o hash do PIN no banco não entra. */
async function accountPassword(text: string) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Servidor sem a configuração de acesso.");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign("HMAC", key, encoder.encode(text));
  return Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const masterPassword = (hash: string) => accountPassword(`eco-master-${hash}`);
const characterPassword = (hash: string) => accountPassword(`eco-character-${hash}`);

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
    // Uma ficha adulterada pode apontar para a conta do mestre: nunca mexer na conta de outro.
    if (current.user.email !== email) throw new Error("Esta ficha aponta para outra conta.");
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

/**
 * Entra direto pela API, nunca por `supabaseAdmin.auth`: aquele cliente é um só para todos, e depois
 * de um login ele passaria a ler o banco como o jogador que entrou. null = senha não confere.
 */
async function signIn(email: string, password: string): Promise<PinSession | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Servidor sem a configuração de acesso.");
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (response.status === 400) return null;
  if (!response.ok) throw new Error("Não foi possível abrir a sessão.");
  const data = (await response.json()) as {
    access_token: string;
    refresh_token: string;
    user: { id: string };
  };
  return { accessToken: data.access_token, refreshToken: data.refresh_token, userId: data.user.id };
}

/** Só regrava a senha quando ela não serve: regravar derruba os outros aparelhos da mesma pessoa. */
async function openSession(email: string, password: string, userId?: string): Promise<PinSession> {
  const direct = await signIn(email, password);
  if (direct) return direct;
  const user = await ensureUser(email, password, userId);
  const session = await signIn(user.email, password);
  if (!session) throw new Error("Não foi possível abrir a sessão.");
  return session;
}

async function openMasterSession(password: string): Promise<PinSession> {
  const { data: settings, error } = await supabaseAdmin
    .from("app_settings")
    .select("master_user_id")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  const session = await openSession(MASTER_EMAIL, password, settings?.master_user_id ?? undefined);
  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: session.userId, role: "master" }, { onConflict: "user_id,role" });
  if (roleError) throw roleError;
  if (settings?.master_user_id !== session.userId) {
    const { error: saveError } = await supabaseAdmin
      .from("app_settings")
      .upsert({ id: 1, master_user_id: session.userId });
    if (saveError) throw saveError;
  }
  return session;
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
  return { success: true, session: await openMasterSession(await masterPassword(config.hash)) };
}

export async function setupMaster(pin: string): Promise<PinAuthResult> {
  if (await readMasterConfig()) {
    return { success: false, error: "Já existe um PIN de mestre. PIN atual obrigatório." };
  }
  const salt = makeSalt();
  const hash = await hashPin(pin, salt);
  const password = await masterPassword(hash);
  const session = await openMasterSession(password);
  const { error } = await supabaseAdmin.from("gm_notes").upsert({
    id: MASTER_CONFIG_ID,
    content: JSON.stringify({ hash, salt, created_at: new Date().toISOString() }),
  });
  if (error) throw error;
  return { success: true, session };
}

export async function changeMaster(pin: string, newPin: string): Promise<PinAuthResult> {
  const config = await readMasterConfig();
  if (!config) return { success: false, error: "PIN do mestre ainda não foi configurado." };
  if ((await hashPin(pin, config.salt)) !== config.hash) {
    return { success: false, error: "PIN atual incorreto." };
  }
  const salt = makeSalt();
  const hash = await hashPin(newPin, salt);
  const password = await masterPassword(hash);
  const session = await openMasterSession(password);
  const { error } = await supabaseAdmin
    .from("gm_notes")
    .update({ content: JSON.stringify({ hash, salt, created_at: new Date().toISOString() }) })
    .eq("id", MASTER_CONFIG_ID);
  if (error) throw error;
  return { success: true, session };
}

const characterEmail = (characterId: string) => `character-${characterId}@eco-caidos.local`;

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
  const session = await openSession(
    characterEmail(character.id),
    await characterPassword(character.pin_hash),
    character.auth_user_id ?? undefined,
  );
  const { error: linkError } = await supabaseAdmin
    .from("characters")
    .update({ auth_user_id: session.userId, owner_id: character.owner_id ?? session.userId })
    .eq("id", character.id);
  if (linkError) throw linkError;
  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: session.userId, role: "player" }, { onConflict: "user_id,role" });
  if (roleError) throw roleError;
  return { success: true, session, characterId: character.id };
}

/** Jogador novo: a ficha nasce já com PIN, e o aparelho entra com ela. */
export async function createCharacter(input: NewCharacter): Promise<PinAuthResult> {
  const { attributes, pin, noFungus, name, playerName, concept } = input;
  if (attributePoolUsed(attributes) > ATTRIBUTE_POOL) {
    return { success: false, error: "Os atributos passam do limite de pontos." };
  }
  // Banco ainda sem as colunas de acesso: a ficha nasceria sem ninguém conseguir entrar nela.
  const ready = await supabaseAdmin.from("characters").select("auth_user_id, owner_id").limit(1);
  if (ready.error) {
    console.error(ready.error);
    return { success: false, error: "A mesa ainda não aceita fichas novas. O mestre resolve." };
  }
  const salt = makeSalt();
  const energy = 10 + 2 * attributes.fisico + 2 * attributes.psique;
  const { data, error } = await supabaseAdmin
    .from("characters")
    .insert({
      name,
      player_name: playerName,
      concept,
      energia_atual: energy,
      energia_maxima: energy,
      ...attributes,
      ...(noFungus
        ? { fungus: "none", sanity_current: SANITY_MAX_FREE, sanity_max: SANITY_MAX_FREE }
        : {}),
      pin_salt: salt,
      pin_hash: await hashPin(pin, salt),
    })
    .select("id")
    .single();
  if (error) {
    console.error(error);
    return { success: false, error: "Não foi possível criar o personagem." };
  }
  try {
    return await loginCharacter(data.id, pin);
  } catch (cause) {
    console.error(cause);
    return { success: false, characterId: data.id, error: CREATED_ONLY };
  }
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
  const password = await characterPassword(hash);
  const user = await ensureUser(
    characterEmail(character.id),
    password,
    character.auth_user_id ?? undefined,
  );
  const { error: saveError } = await supabaseAdmin
    .from("characters")
    .update({ pin_hash: hash, pin_salt: salt, auth_user_id: user.id })
    .eq("id", characterId);
  if (saveError) throw saveError;
  return { success: true };
}
