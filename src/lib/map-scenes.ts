import type { Terrain, TileImages } from "@/lib/combat";
import { LIGHT_KEY, PIECES, placePiece, type PieceId } from "@/lib/map-pieces";

// Cenários prontos escritos como desenho: cada letra é uma peça, "." é só o piso.
type SceneDef = {
  name: string;
  about: string;
  floor: PieceId;
  light: "dia" | "tarde" | "noite" | "breu";
  legend: Record<string, PieceId | [PieceId, number]>;
  rows: string[];
};

export const SCENES: SceneDef[] = [
  {
    name: "Warung na esquina",
    about: "Bar pequeno com balcão, cozinha e rua na frente",
    floor: "piso_madeira",
    light: "tarde",
    legend: { "#": "parede_madeira", D: ["porta", 0], B: "balcao", G: "geladeira", F: "fogao", E: "estante", O: "mesa_redonda", c: "cadeira", R: "radio", L: "luminaria", "-": "piso_calcada", "=": "piso_asfalto", C: "carrinho", M: "moto", P: "poste", X: "lixo", T: "palmeira", N: "neon" },
    rows: [
      "################",
      "#G.F.E.E.#..c..#",
      "#........D.cOc.#",
      "#BBBBBB..#..c..#",
      "#........#######",
      "#.c...c....c...#",
      "#cOc.cOc..cOcL.#",
      "#.c...c....c..R#",
      "######D####N####",
      "-C---------P--T-",
      "---M-M------X---",
      "================",
    ],
  },
  {
    name: "Galpão no porto",
    about: "Contêineres, caixotes e o cais do lado de fora",
    floor: "piso_concreto",
    light: "noite",
    legend: { "#": "parede_zinco", D: "portao", K: "conteiner", k: "conteiner_azul", C: "caixote", P: "pilha_caixotes", b: "barril", t: "tambor", E: "empilhadeira", p: "palete", S: "sacos", L: "luminaria", m: "mesa", r: "corda", "=": "piso_deck", "~": "piso_agua", B: "barco", A: "ancora", O: "poste" },
    rows: [
      "################",
      "#KK..kk...C..bb#",
      "#KK..kk..P...bt#",
      "#..............#",
      "#..C...L....p..#",
      "D......m....p.E#",
      "#..SS..........#",
      "#..SS...C..KK..#",
      "#.r......L.KK..#",
      "#######DD#######",
      "=O====A======O==",
      "~~~~B~~~~~~~~~~~",
    ],
  },
  {
    name: "Escritório da corporação",
    about: "Sala do chefe, estações de trabalho e servidores",
    floor: "piso_carpete",
    light: "dia",
    legend: { "#": "parede", V: "parede_vidro", D: "porta", T: "porta_trancada", X: "mesa_executiva", q: ["poltrona", 0], S: "cofre", w: "pc", c: ["cadeira", 180], A: "arquivo", R: "servidor", Y: "copiadora", G: "galao", Z: "sofa", K: "camera", L: "luminaria", J: "janela" },
    rows: [
      "##JJJ#####JJJJ##",
      "#..q..#RR#K...A#",
      "#..X..#RR#w.w.A#",
      "#S...L#..#c.c..#",
      "##VDV##T##.....#",
      "#...........w.w#",
      "#Z......L...c.c#",
      "#Z.............#",
      "#..Y.G.....L..K#",
      "#######DD#######",
    ],
  },
  {
    name: "Mercado de rua",
    about: "Barracas apertadas, motos e becos para correr",
    floor: "piso_calcada",
    light: "dia",
    legend: { "=": "piso_asfalto", B: "barraca", C: "carrinho", c: "caixote", S: "sacos", M: "moto", K: "becak", X: "lixo", W: "parede_tijolo", P: "placa", T: "taxi", b: "bueiro", O: "poste", R: "cacamba" },
    rows: [
      "WWWW.WWWWWW.WWWW",
      "X...........R..X",
      ".BB.BB..BB.BB.O.",
      "..c...S....c....",
      ".BB.BB..BB.BB...",
      "................",
      ".C...M.M..C...S.",
      "O.....P.....K...",
      "=======b========",
      "==T=========T===",
    ],
  },
  {
    name: "Laboratório escondido",
    about: "Tanques, bancadas e algo que não devia estar ali",
    floor: "piso_metal",
    light: "noite",
    legend: { "#": "parede", D: "porta", T: "porta_trancada", o: "tubo", M: "maca", B: "bancada", R: "servidor", w: "pc", c: ["cadeira", 180], S: "simbolo", v: "vela", s: "sangue", r: "rastro", g: "cogumelos", L: "luminaria_apagada", A: "arquivo" },
    rows: [
      "##############",
      "#o.o.o.#.v.v.#",
      "#......#..g..#",
      "#.BB...T.vSv.#",
      "#....L.#.g...#",
      "#w.....#..v..#",
      "#c...s.#######",
      "#...r..D..A.R#",
      "#.M.M..#..A.R#",
      "####D#########",
    ],
  },
  {
    name: "Cena do crime",
    about: "Apartamento simples com pistas espalhadas",
    floor: "piso_azulejo",
    light: "tarde",
    legend: { "#": "parede_tijolo", D: "porta", f: "fita", J: "janela_quebrada", C: "cama", A: "armario", c: "cadeira", m: "mesa", O: "contorno", s: "sangue", r: "rastro", p: "prova", d: "papeis", h: "fotos", a: "arma_caida", V: "vaso_sanitario", W: "pia", F: "fogao", G: "geladeira", t: "tv", Z: "sofa", L: "luminaria", M: "mala" },
    rows: [
      "####J#########",
      "#C...A#V.W#FG#",
      "#C.M..#...#..#",
      "#....d##D##D##",
      "##D###.......#",
      "#...p..s.O...#",
      "#t..r...a..p.#",
      "#..Z....L..mc#",
      "#..Z..h....m.#",
      "######f#######",
    ],
  },
  {
    name: "Vila no arrozal",
    about: "Casas de bambu, templo e água dos dois lados",
    floor: "piso_grama",
    light: "dia",
    legend: { "~": "piso_arrozal", "-": "piso_terra", "#": "parede_bambu", D: "porta", e: "esteira", w: "wok", T: "palmeira", N: "bananeira", A: "arvore", a: "altar", f: "flores", p: "pedra", F: "fogueira", L: "lanterna", m: "mato" },
    rows: [
      "~~~~~~~-~~~~~~~~",
      "~~~~~~~-~~~~~~~~",
      "####.T.-..N.####",
      "#e.#...-....#.w#",
      "#e.D-------DL.e#",
      "####.m.-.m..####",
      "..N....-..fff..A",
      ".T..p.F-..faf..A",
      "..m....-..f.f.A.",
      "~~~~~~~-~~~~~~~~",
    ],
  },
];

export type BuiltScene = {
  name: string;
  about: string;
  cols: number;
  rows: number;
  terrain: Terrain;
  tile_images: TileImages;
};

export const READY_SCENES: BuiltScene[] = SCENES.map((s) => {
  const tiles = { terrain: {} as Terrain, tile_images: { [LIGHT_KEY]: s.light } as TileImages };
  s.rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      const key = `${x},${y}`;
      const entry = s.legend[letter];
      const [id, angle] = Array.isArray(entry) ? entry : [entry, 0];
      if (id && PIECES[id].group === "Piso") return placePiece(tiles, key, id);
      placePiece(tiles, key, s.floor);
      if (id) placePiece(tiles, key, id, angle);
    }),
  );
  return { name: s.name, about: s.about, cols: s.rows[0]!.length, rows: s.rows.length, ...tiles };
});
