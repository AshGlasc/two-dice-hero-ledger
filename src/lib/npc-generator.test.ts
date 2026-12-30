import { describe, expect, it } from "vitest";
import { attackOptionsForMonster, commandedBy, sameSide } from "./combat";
import { changeRole, emptyNpc, jobTitle, publicDescription, npcAttacks, npcRow, NPC_ROLES, ROLE_NAMES, rollNpc, THREATS } from "./npc-generator";
import { npcPortrait } from "./npc-portrait";

describe("gerador de NPC", () => {
  it("campos travados não mudam ao rolar tudo", () => {
    const first = rollNpc(emptyNpc(), new Set());
    const next = rollNpc(first, new Set(["name", "occupation"]));
    expect(next.name).toBe(first.name);
    expect(next.occupation).toBe(first.occupation);
  });
  it.each(ROLE_NAMES)("%s: ofício e segredo do papel, números válidos e ataques que o combate lê", (role) => {
    for (const threat of THREATS) {
      const npc = rollNpc(emptyNpc(role, threat), new Set());
      expect(NPC_ROLES[role]!.jobs.map((j) => jobTitle(j, npc.female))).toContain(npc.occupation);
      expect(npc.occupation).not.toContain("|");
      expect(npc.stats.hp).toBeGreaterThan(0);
      // 1 no banco quer dizer "não definido".
      expect(npc.stats.mental).toBeGreaterThan(1);
      const options = attackOptionsForMonster("m1", npcAttacks(npc), npc.stats.attack);
      expect(options).toHaveLength(NPC_ROLES[role]!.attacks.length);
      for (const [i, o] of options.entries()) {
        expect(o.range).toBe(NPC_ROLES[role]!.attacks[i]!.range);
        expect(o.damage.sides).toBe(Number(NPC_ROLES[role]!.attacks[i]!.damage.split("d")[1]));
        expect(o.damage.bonus).toBe(Math.max(0, THREATS.indexOf(threat) - 1));
      }
    }
  });
  it("ofício concorda com a pessoa", () => {
    expect(jobTitle("Dono|Dona de warung", false)).toBe("Dono de warung");
    expect(jobTitle("Dono|Dona de warung", true)).toBe("Dona de warung");
    expect(jobTitle("Editor falido|Editora falida", false)).toBe("Editor falido");
    expect(jobTitle("Escrivão|Escrivã", false)).toBe("Escrivão");
    expect(jobTitle("Imame|Professora de religião do bairro", false)).toBe("Imame");
    expect(jobTitle("Micologista", true)).toBe("Micologista");
  });
  it("trocar o papel preserva o que não depende dele e o que está travado", () => {
    const a = rollNpc(emptyNpc("Capanga"), new Set());
    const b = changeRole(a, "Pesquisador", new Set(["secret"]));
    for (const f of ["name", "appearance", "trait", "voice", "secret", "female"] as const) expect(b[f]).toBe(a[f]);
    expect(NPC_ROLES["Pesquisador"]!.wants).toContain(b.want);
  });
  it("jogador não lê o segredo nem o objetivo", () => {
    expect(publicDescription("Capanga: Cobrador\nJeito: Calmo\nO que quer: Fugir\nSegredo (mestre): Mentiu\ne roubou o cofre")).toBe("Cobrador\nJeito: Calmo");
    const agent = npcRow(rollNpc(emptyNpc("Agente infiltrado"), new Set())).description;
    expect(agent).toContain("Agente infiltrado");
    expect(publicDescription(agent)).not.toContain("infiltrado");
  });
  it("travar o nome mantém a mesma pessoa", () => {
    const first = rollNpc(emptyNpc(), new Set());
    for (let i = 0; i < 20; i++) expect(rollNpc(first, new Set(["name"])).female).toBe(first.female);
  });
  it("perigo maior dá mais vida e defesa", () => {
    const mid = () => 0.5;
    const weak = rollNpc(emptyNpc("Capanga", "Frágil"), new Set(), mid).stats;
    const deadly = rollNpc(emptyNpc("Capanga", "Letal"), new Set(), mid).stats;
    expect(deadly.hp).toBeGreaterThan(weak.hp);
    expect(deadly.defense).toBeGreaterThan(weak.defense);
  });
  it("retrato é sempre um SVG válido", () => {
    for (const role of ROLE_NAMES)
      for (let i = 0; i < 20; i++) {
        const svg = decodeURIComponent(npcPortrait(role, i % 2 === 0).slice("data:image/svg+xml,".length));
        const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
        expect(doc.querySelector("parsererror")).toBeNull();
        expect(svg).not.toMatch(/undefined|NaN/);
      }
  });
});

describe("NPC entregue a um jogador", () => {
  const hero = { kind: "character", character_id: "a", controller_id: null };
  const ally = { kind: "monster", character_id: null, controller_id: "a" };
  const foe = { kind: "monster", character_id: null, controller_id: null };
  it("luta do lado dos jogadores e contra os monstros", () => {
    expect(sameSide(hero, ally)).toBe(true);
    expect(sameSide(ally, foe)).toBe(false);
    expect(sameSide(foe, { kind: "monster" })).toBe(true);
  });
  it("só obedece a quem recebeu", () => {
    expect(commandedBy(ally, "a")).toBe(true);
    expect(commandedBy(ally, "b")).toBe(false);
    expect(commandedBy(foe, null)).toBe(false);
  });
});
