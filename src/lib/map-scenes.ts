import type { Terrain, TileImages } from "@/lib/combat";
import type { CluePoint, CluePoints, ClueReading } from "@/lib/clues";
import { WEATHER_KEY, type Weather } from "@/lib/scene-effects";
import { LIGHT_KEY, PIECES, placePiece, type PieceId } from "@/lib/map-pieces";

// Cenários prontos escritos como desenho: cada letra é uma peça, "." é só o piso.
type SceneDef = {
  name: string;
  about: string;
  floor: PieceId;
  light: "dia" | "tarde" | "noite" | "breu";
  weather?: Weather;
  legend: Record<string, PieceId | [PieceId, number]>;
  rows: string[];
  /** Pontos de investigação que já vêm no cenário, por casa. */
  clues?: Record<string, SceneClue>;
};
type SceneClue = Pick<CluePoint, "title" | "about"> & { readings: Omit<ClueReading, "id">[] };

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
      "######D#########",
      "-C--------NP--T-",
      "---M-M------X---",
      "================",
    ],
  },
  {
    name: "Bar na quarentena",
    about: "Bar do porto com câmara fria trancada e bloqueio na rua",
    floor: "piso_madeira",
    light: "noite",
    legend: { "#": "parede_tijolo", D: "porta", T: "porta_trancada", K: "caixote", s: "sangue", r: "rastro", E: "estante", G: "geladeira", F: "fogao", W: "pia", A: "armario", m: "mesa", B: "balcao", R: "radio", p: "telefone", c: "cadeira", O: "mesa_redonda", L: "luminaria", S: "sofa", j: "janela", N: "neon", "-": "piso_calcada", "=": "piso_asfalto", P: "poste", X: "arame", V: "viatura" },
    rows: [
      "################",
      "#K.s#EGFW#..A..#",
      "#..r#....#.m..K#",
      "#.K.T....D...K.#",
      "#####BBB.B######",
      "#R...........p.#",
      "#..c....c...c..#",
      "#.cOc..cOc.cOcL#",
      "#..c....c...c..#",
      "#L..........SS.#",
      "##j###DD###j####",
      "-P----------NP--",
      "-X-XX------XX-V-",
      "================",
    ],
    clues: {
      "1,5": {
        title: "O rádio",
        about: "O aviso da quarentena se repete. Entre uma vez e outra, há um chiado.",
        readings: [
          { skill: "enciclopedia", difficulty: 10, passive: true, text: "Não é chiado: é código militar. Uma lista de ruas. A desta noite é a do bar." },
          { skill: "calafrios", difficulty: 10, passive: false, text: "O chiado sobe e desce como quem respira. Mais alguém no bar respira junto." },
        ],
      },
      "13,5": {
        title: "O telefone",
        about: "Aparelho preto, fio remendado. O fone está morno.",
        readings: [
          { skill: "logica", difficulty: 10, passive: false, text: "O fio foi cortado na parede faz dias. E o telefone toca." },
          { skill: "mao_leve", difficulty: 8, passive: false, text: "Atrás do aparelho, um cartão: 'W. Hale, ADB', com um número de três algarismos." },
        ],
      },
      "4,3": {
        title: "A câmara fria",
        about: "Cadeado novo numa porta velha. O frio escapa por baixo, com cheiro de terra molhada.",
        readings: [
          { skill: "percepcao", difficulty: 8, passive: true, key: true, text: "Três batidas, pausa, três batidas. Há alguém vivo lá dentro.", extra: "As batidas param sempre que o rádio fica mais alto. Ele segue o som." },
          { skill: "tecnica", difficulty: 10, passive: false, text: "O cadeado tranca por fora, mas a dobradiça está solta. Não aguenta mais uma noite." },
        ],
      },
      "11,2": {
        title: "A mesa do depósito",
        about: "Notas de peixe, um copo virado e uma maleta que não combina com o lugar.",
        readings: [
          { skill: "percepcao", difficulty: 10, passive: false, key: true, text: "Uma ficha médica da ADB: 'Paciente 002. Transferido de Kalimantan.' O campo do óbito está em branco.", extra: "No verso, a lápis: 'Ele ainda responde quando os outros são tocados.'" },
        ],
      },
    },
  },
  {
    name: "Galpão no porto",
    about: "Contêineres, caixotes e o cais do lado de fora",
    floor: "piso_concreto",
    light: "noite",
    weather: "neblina",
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
    name: "Escritório da ADB",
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
    weather: "chuva",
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
  clues: NonNullable<SceneDef["clues"]>;
};

/** Piso debaixo de uma peça: o mesmo da casa livre mais perto na linha. Poste na calçada, barco na água. */
function floorUnder(s: SceneDef, row: string, x: number): PieceId {
  for (const step of [-1, 1])
    for (let i = x + step; row[i]; i += step) {
      if (row[i] === ".") return s.floor;
      const entry = s.legend[row[i]!];
      const id = Array.isArray(entry) ? entry[0] : entry;
      if (id && PIECES[id].group === "Piso") return id;
    }
  return s.floor;
}

export const READY_SCENES: BuiltScene[] = SCENES.map((s) => {
  const tiles = { terrain: {} as Terrain, tile_images: { [LIGHT_KEY]: s.light, [WEATHER_KEY]: s.weather ?? "limpo" } as TileImages };
  s.rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      const key = `${x},${y}`;
      const entry = s.legend[letter];
      const [id, angle] = Array.isArray(entry) ? entry : [entry, 0];
      if (id && PIECES[id].group === "Piso") return placePiece(tiles, key, id);
      placePiece(tiles, key, floorUnder(s, row, x));
      if (id) placePiece(tiles, key, id, angle);
    }),
  );
  return { name: s.name, about: s.about, cols: s.rows[0]!.length, rows: s.rows.length, clues: s.clues ?? {}, ...tiles };
});

/** O que muda no mapa ao montar um cenário. Pontos com id novo: ninguém os descobriu ainda. */
export function scenePatch(scene: BuiltScene) {
  const clue_points: CluePoints = Object.fromEntries(
    Object.entries(scene.clues).map(([cell, clue]) => [
      cell,
      {
        id: crypto.randomUUID(),
        title: clue.title,
        about: clue.about,
        visible: true,
        range: 1,
        readings: clue.readings.map((reading) => ({ id: crypto.randomUUID(), ...reading })),
      },
    ]),
  );
  return {
    cols: scene.cols,
    rows: scene.rows,
    background_url: "",
    terrain: scene.terrain,
    tile_images: scene.tile_images,
    fog: {},
    gm_tile_notes: {},
    clue_points,
  };
}
