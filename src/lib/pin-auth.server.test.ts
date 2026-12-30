import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const fake = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  users: new Map<string, { id: string; password: string }>(),
  resets: 0,
  /** null = banco sem a migração 0046. */
  vault: null as Map<string, Record<string, unknown>> | null,
  tries: new Map<string, number>(),
}));

vi.mock("@/integrations/supabase/client.server", () => {
  // Imita o gatilho characters_store_pin.
  const store = (r: Row) => {
    if (!fake.vault || !r["pin_salt"]) return;
    fake.vault.set(String(r["id"]), { pin_hash: r["pin_hash"], pin_salt: r["pin_salt"] });
    Object.assign(r, { pin_hash: "sim", pin_salt: "" });
  };
  const from = (table: string) => {
    let row: Row | undefined;
    let patch: Row | null = null;
    const api = {
      select: () => api,
      limit: async () => ({ error: null }),
      insert: (values: Row) => {
        row = {
          id: `ficha-${fake.rows.length + 1}`,
          auth_user_id: null,
          owner_id: null,
          ...values,
        };
        fake.rows.push(row);
        store(row);
        return api;
      },
      update: (values: Row) => ((patch = values), api),
      upsert: async () => ({ error: null }),
      eq: (key: string, value: unknown) => {
        row = table === "characters" ? fake.rows.find((r) => r[key] === value) : undefined;
        if (table === "character_pins") row = fake.vault?.get(String(value));
        if (table === "pin_attempts") fake.tries.delete(String(value));
        if (patch && row) store(Object.assign(row, patch));
        return api;
      },
      single: async () => ({ data: row, error: null }),
      delete: () => api,
      maybeSingle: async () =>
        table === "character_pins" && !fake.vault
          ? { data: null, error: { code: "PGRST205" } }
          : { data: row ?? null, error: null },
      then: (done: (value: unknown) => void) => done({ error: null }),
    };
    return api;
  };
  const admin = {
    listUsers: async () => ({
      data: { users: [...fake.users].map(([email, u]) => ({ id: u.id, email })) },
      error: null,
    }),
    createUser: async ({ email, password }: { email: string; password: string }) => {
      const user = { id: `conta-${fake.users.size + 1}`, password };
      fake.users.set(email, user);
      return { data: { user }, error: null };
    },
    getUserById: async (id: string) => {
      const found = [...fake.users].find(([, u]) => u.id === id);
      return { data: { user: found ? { id, email: found[0] } : null }, error: null };
    },
    updateUserById: async (id: string, { password }: { password: string }) => {
      fake.resets++;
      for (const u of fake.users.values()) if (u.id === id) u.password = password;
      return { error: null };
    },
  };
  const rpc = async (_name: string, { _key, _max }: { _key: string; _max: number }) => {
    if (!fake.vault) return { data: null, error: { code: "PGRST202" } };
    fake.tries.set(_key, (fake.tries.get(_key) ?? 0) + 1);
    return { data: fake.tries.get(_key)! <= _max, error: null };
  };
  return { supabaseAdmin: { from, rpc, auth: { admin } } };
});

const request = vi.hoisted(() => ({ from: "1.1.1.1" }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => request.from }));

import { createCharacter, loginCharacter, placeOf, setCharacterPin } from "@/lib/pin-auth.server";

const input = {
  name: "Siti",
  playerName: "Ana",
  concept: "",
  attributes: { intelecto: 5, psique: 5, fisico: 5, motor: 5 },
  noFungus: false,
  pin: "1234",
};

describe.each([true, false])("entrada por PIN (cofre no banco: %s)", (vault) => {
  beforeEach(() => {
    fake.rows.length = 0;
    fake.users.clear();
    fake.resets = 0;
    fake.vault = vault ? new Map() : null;
    fake.tries.clear();
    request.from = "1.1.1.1";
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "segredo");
    vi.stubEnv("SUPABASE_URL", "http://banco");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "publica");
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const { email, password } = JSON.parse(init.body) as { email: string; password: string };
      const user = fake.users.get(email);
      return user?.password === password
        ? Response.json({ access_token: "a", refresh_token: "r", user: { id: user.id } })
        : Response.json({}, { status: 400 });
    });
  });

  it("jogador sem ficha cria uma e já entra como dono dela", async () => {
    const result = await createCharacter(input);
    expect(result).toMatchObject({ success: true, characterId: "ficha-1" });
    expect(fake.rows[0]).toMatchObject({
      name: "Siti",
      owner_id: "conta-1",
      auth_user_id: "conta-1",
    });
    expect(fake.rows[0]!["energia_maxima"]).toBe(30);
    // O PIN nunca fica legível no banco.
    expect(JSON.stringify(fake.rows[0])).not.toContain("1234");
  });

  it("atributos acima do limite são recusados e nada é criado", async () => {
    const attributes = { ...input.attributes, motor: 6 };
    expect(await createCharacter({ ...input, attributes })).toMatchObject({ success: false });
    expect(fake.rows).toHaveLength(0);
  });

  it("entrar de novo não regrava a senha, para não derrubar o outro aparelho", async () => {
    await createCharacter(input);
    expect(await loginCharacter("ficha-1", "1234")).toMatchObject({ success: true });
    expect(await loginCharacter("ficha-1", "9999")).toEqual({
      success: false,
      error: "PIN incorreto.",
    });
    expect(fake.resets).toBe(0);
  });

  it("depois de trocar o PIN, só o novo entra", async () => {
    await createCharacter(input);
    await setCharacterPin("ficha-1", "4321");
    expect(await loginCharacter("ficha-1", "1234")).toMatchObject({ success: false });
    expect(await loginCharacter("ficha-1", "4321")).toMatchObject({ success: true });
  });

  it("ficha adulterada para apontar a outra conta não toma a conta", async () => {
    await createCharacter(input);
    await createCharacter({ ...input, name: "Intruso", pin: "777" });
    fake.rows[1]!["auth_user_id"] = "conta-1";
    fake.users.delete("character-ficha-2@eco-caidos.local");
    await expect(loginCharacter("ficha-2", "777")).rejects.toThrow("outra conta");
    expect(await loginCharacter("ficha-1", "1234")).toMatchObject({ success: true });
    expect(fake.resets).toBe(0);
  });

  it("o hash guardado no banco não serve de senha", async () => {
    await createCharacter(input);
    const hash = String((fake.vault?.get("ficha-1") ?? fake.rows[0]!)["pin_hash"]);
    if (vault) expect(fake.rows[0]).toMatchObject({ pin_hash: "sim", pin_salt: "" });
    expect([...fake.users.values()][0]!.password).not.toContain(hash);
  });

  it.runIf(vault)("dez erros seguidos fecham a entrada; acertar antes zera a conta", async () => {
    await createCharacter(input);
    for (let i = 0; i < 9; i++) await loginCharacter("ficha-1", "0000");
    expect(await loginCharacter("ficha-1", "1234")).toMatchObject({ success: true });
    for (let i = 0; i < 10; i++) await loginCharacter("ficha-1", "0000");
    const blocked = await loginCharacter("ficha-1", "1234");
    expect(blocked).toMatchObject({ success: false });
    expect(blocked.success || blocked.error).toContain("Muitas tentativas");
    // Quem erra de propósito não tranca o dono, que está em outro lugar.
    request.from = "2.2.2.2";
    expect(await loginCharacter("ficha-1", "1234")).toMatchObject({ success: true });
  });
});

it("a mesma casa em IPv6 é um lugar só", () => {
  expect(placeOf("2804:14d:0010:2::1")).toBe("2804:14d:10:2");
  expect(placeOf("2804:14d:10:2:aaaa:bbbb:cccc:dddd")).toBe("2804:14d:10:2");
  expect(placeOf("2804::1")).toBe("2804:0:0:0");
  expect(placeOf("::ffff:189.1.2.3")).toBe("189.1.2.3");
  expect(placeOf("189.1.2.3")).toBe("189.1.2.3");
  expect(placeOf("")).toBe("");
});
