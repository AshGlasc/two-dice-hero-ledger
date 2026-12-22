import { beforeEach, describe, expect, it, vi } from "vitest";

import { removeChestEntry, type ChestEntry } from "@/lib/passives";

// Banco de mentira com um baú só; cada chamada cede a vez, como na rede.
const db = vi.hoisted(() => ({ items: [] as unknown[] }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { chest_items: structuredClone(db.items) },
            error: null,
          }),
        }),
      }),
      update: (patch: { chest_items: unknown[] }) => ({
        eq: () => ({
          eq: (_column: string, expected: string) => ({
            select: async () => {
              await Promise.resolve();
              if (JSON.stringify(db.items) !== expected) return { data: [], error: null };
              db.items = patch.chest_items;
              return { data: [{ id: "bau" }], error: null };
            },
          }),
        }),
      }),
    }),
  },
}));

import { updateChest } from "@/lib/chest";

const entry = (uid: string): ChestEntry => ({ uid, catalog_item_id: `c-${uid}`, name: uid });
const take = (uid: string) =>
  updateChest("bau", (list) =>
    list.some((x) => x.uid === uid) ? removeChestEntry(list, uid) : null,
  );

describe("updateChest", () => {
  beforeEach(() => {
    db.items = [entry("a"), entry("b"), entry("c")];
  });

  it("entrega o mesmo item só uma vez quando duas pessoas clicam juntas", async () => {
    const results = await Promise.all([take("a"), take("a")]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(db.items).toEqual([entry("b"), entry("c")]);
  });

  it("não traz de volta um item quando duas pessoas pegam itens diferentes", async () => {
    expect(await Promise.all([take("a"), take("b")])).toEqual([true, true]);
    expect(db.items).toEqual([entry("c")]);
  });

  it("devolve false sem gravar quando o item já saiu", async () => {
    await take("a");
    expect(await take("a")).toBe(false);
  });
});
