import { describe, expect, it } from "vitest";
import { canMoveTo, MAP_LIMITS, type Terrain, type TileImages } from "./combat";
import {
  CATALOG, floorKey, lightSources, parsePiece, pieceOf, PIECES, pieceValue, placePiece, placeRoom,
  searchPieces, toggleObject, type Piece,
} from "./map-pieces";
import { READY_SCENES, SCENES } from "./map-scenes";

const empty = () => ({ terrain: {} as Terrain, tile_images: {} as TileImages });

describe("peças do mapa", () => {
  it("toda peça tem desenho válido e todo estado aponta para peças que existem", () => {
    for (const [id, piece] of Object.entries(PIECES) as [string, Piece][]) {
      const doc = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${piece.art}</svg>`, "image/svg+xml");
      expect(doc.querySelector("parsererror"), id).toBeNull();
      expect(piece.art, id).not.toMatch(/NaN|undefined/);
      if (piece.next) expect(pieceOf(piece.next), id).toBeDefined();
      if (piece.looksLike) expect(pieceOf(piece.looksLike), id).toBeDefined();
    }
  });
  it("guarda e lê a peça com o ângulo; imagem enviada não é peça", () => {
    expect(parsePiece(pieceValue("mesa", 450))).toMatchObject({ id: "mesa", angle: 90 });
    expect(parsePiece("data:image/png;base64,xx")).toBeNull();
    expect(parsePiece("piece:constructor:0")).toBeNull();
  });
  it("busca sem acento, em todos os grupos, e não mostra estados", () => {
    expect(searchPieces("luminaria", "Rua").map((x) => x.id)).toContain("luminaria");
    expect(CATALOG.some((x) => x.id === "porta_aberta")).toBe(false);
  });
  it("porta fechada bloqueia, aberta deixa passar, e fecha de novo com o mesmo ângulo", () => {
    const tiles = empty();
    placePiece(tiles, "1,1", "piso_madeira");
    placePiece(tiles, "1,1", "porta", 90);
    const walk = (t: Terrain) => canMoveTo(1, 1, 5, 5, t, new Set());
    expect(walk(tiles.terrain)).toBe(false);
    const open = toggleObject(tiles, "1,1", false);
    if (!open || !("tiles" in open)) throw new Error("não abriu");
    expect(walk(open.tiles.terrain)).toBe(true);
    expect(walk(tiles.terrain)).toBe(false); // não mexeu no original
    expect(open.tiles.tile_images[floorKey("1,1")]).toBe("piece:piso_madeira:0");
    const shut = toggleObject(open.tiles, "1,1", false);
    expect(shut && "tiles" in shut && shut.tiles.tile_images["1,1"]).toBe("piece:porta:90");
  });
  it("jogador não abre o que está trancado; o mestre destranca", () => {
    const tiles = empty();
    placePiece(tiles, "0,0", "porta_trancada");
    expect(toggleObject(tiles, "0,0", false)).toEqual({ blocked: "Está trancada." });
    const r = toggleObject(tiles, "0,0", true);
    expect(r && "tiles" in r && parsePiece(r.tiles.tile_images["0,0"])?.id).toBe("porta");
  });
  it("trocar o piso não apaga a regra do objeto em cima", () => {
    const tiles = empty();
    placePiece(tiles, "0,0", "parede");
    placePiece(tiles, "0,0", "piso_madeira");
    expect(tiles.terrain["0,0"]).toBe("wall");
  });
  it("sala tem parede em volta e chão livre dentro, em qualquer direção do arrasto", () => {
    const tiles = empty();
    placeRoom(tiles, { x: 4, y: 4 }, { x: 1, y: 1 }, "parede", "piso_madeira");
    expect(tiles.terrain["1,1"]).toBe("wall");
    expect(tiles.terrain["2,2"]).toBeUndefined();
    expect(tiles.tile_images["4,4/piso"]).toBe("piece:piso_madeira:0");
  });
  it("só luz acesa ilumina", () => {
    const tiles = empty();
    placePiece(tiles, "2,3", "luminaria");
    placePiece(tiles, "5,3", "luminaria_apagada");
    expect(lightSources({ ...tiles.tile_images, "@luz": "noite" })).toEqual([{ x: 2, y: 3, radius: 3 }]);
  });
});

describe("cenários prontos", () => {
  it.each(READY_SCENES)("$name cabe no mapa e tem linhas iguais", (s) => {
    expect(s.cols).toBeLessThanOrEqual(MAP_LIMITS.max);
    expect(s.rows).toBeLessThanOrEqual(MAP_LIMITS.max);
    expect(Math.min(s.cols, s.rows)).toBeGreaterThanOrEqual(MAP_LIMITS.min);
    const floors = Object.keys(s.tile_images).filter((k) => k.endsWith("/piso"));
    expect(floors).toHaveLength(s.cols * s.rows);
  });
  it("todo desenho só usa letras da legenda", () => {
    for (const s of SCENES)
      for (const letter of s.rows.join(""))
        expect(letter === "." || letter in s.legend, `${s.name}: ${letter}`).toBe(true);
  });
  it("todo interior é alcançável abrindo portas", () => {
    for (const s of READY_SCENES) {
      const pass = (k: string) => {
        const found = parsePiece(s.tile_images[k]);
        const door = found?.piece.next && pieceOf(found.piece.next)?.terrain !== "wall";
        return s.terrain[k] !== "wall" || door || found?.id === "porta_trancada";
      };
      const open = Object.keys(s.tile_images).filter((k) => k.endsWith("/piso")).map((k) => k.slice(0, -5)).filter(pass);
      const seen = new Set([open[0]!]);
      const todo = [open[0]!];
      while (todo.length) {
        const [x, y] = todo.pop()!.split(",").map(Number) as [number, number];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
          const k = `${x + dx},${y + dy}`;
          if (!seen.has(k) && open.includes(k)) { seen.add(k); todo.push(k); }
        }
      }
      expect(open.filter((k) => !seen.has(k)), s.name).toEqual([]);
    }
  });
});
