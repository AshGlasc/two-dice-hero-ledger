import type { TerrainKey, Terrain, TileImages } from "@/lib/combat";

// Peças do mapa: desenhos próprios (vista de cima, casa de 56×56) guardados no `tile_images` da
// casa como "piece:<id>:<ângulo>". O piso fica na chave "<x>,<y>/piso", embaixo do objeto.

export type PieceGroup =
  | "Piso"
  | "Estrutura"
  | "Móveis"
  | "Cozinha e banho"
  | "Luz"
  | "Rua"
  | "Porto"
  | "Natureza"
  | "Corporação"
  | "Investigação";

export type Piece = {
  name: string;
  group: PieceGroup;
  art: string;
  /** Regra da casa ao colocar a peça (parede bloqueia, cobertura é obstáculo baixo…). */
  terrain?: TerrainKey;
  /** Peça que assume o lugar quando alguém mexe nela. */
  next?: string;
  /** Só o mestre consegue mexer; o jogador recebe este aviso. */
  locked?: string;
  /** Desenho mostrado ao jogador, para não entregar o segredo. */
  looksLike?: string;
  /** Raio de luz em casas, para cenas escuras. */
  light?: number;
  /** Outras palavras para achar na busca. */
  tags?: string;
  /** Estado alternativo (porta aberta…): não aparece no catálogo. */
  state?: boolean;
};

const r = (x: number, y: number, w: number, h: number, fill: string, more = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const c = (x: number, y: number, q: number, fill: string, more = "") =>
  `<circle cx="${x}" cy="${y}" r="${q}" fill="${fill}" ${more}/>`;
const p = (d: string, fill = "none", more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, color: string, w = 2) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const rx = (n: number) => `rx="${n}"`;
const each = <T,>(list: T[], draw: (item: T, i: number) => string) => list.map(draw).join("");
const base = (fill: string) => r(0, 0, 56, 56, fill);
const glow = (q: number) => c(28, 28, q, "#f0c04a", 'opacity=".2"');
const leaves = (n: number, a: string, b: string, ry = 14) =>
  each([...Array(n).keys()], (i) =>
    `<ellipse cx="28" cy="13" rx="6" ry="${ry}" fill="${i % 2 ? a : b}" transform="rotate(${(360 / n) * i} 28 28)"/>`,
  );
const text = (s: string, y: number, size: number, fill: string) =>
  `<text x="28" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="${size}" font-weight="700" fill="${fill}">${s}</text>`;

const doorShut = r(0, 20, 56, 16, "#9b6b3a") + r(4, 23, 48, 10, "#7a5029") + c(46, 28, 3, "#f0c04a");
const doorOpen =
  r(0, 20, 5, 16, "#5c4326") + r(51, 20, 5, 16, "#5c4326") + r(3, 28, 9, 28, "#9b6b3a") + c(8, 50, 2.5, "#f0c04a");
const fridge = r(9, 7, 38, 42, "#d7dddb", rx(3)) + line("M9 22H47", "#94a09d") + r(13, 11, 3, 8, "#7d8986") + r(13, 26, 3, 12, "#7d8986");
const wardrobe = r(4, 14, 48, 30, "#6d4727") + line("M28 14V44", "#3f2814", 2.5) + c(24, 29, 2, "#f0c04a") + c(32, 29, 2, "#f0c04a");
const crate = r(8, 8, 40, 40, "#a87a45") + line("M8 8L48 48M48 8L8 48", "#7a552c", 4) + r(8, 8, 40, 40, "none", 'stroke="#6a4824" stroke-width="4"');
const lampOff = c(28, 28, 11, "#4c5552") + c(28, 28, 7, "#7a8380");
const lampOn = glow(24) + c(28, 28, 11, "#4c5552") + c(28, 28, 7, "#ffe7a3");
const safe = r(8, 8, 40, 40, "#48555b", 'stroke="#2c373b" stroke-width="3"') + c(28, 28, 9, "#a9b3b1") + line("M28 21V35M21 28H35", "#2c373b");
const monitor = (screen: string) =>
  r(6, 14, 44, 30, "#59656a") + r(14, 17, 28, 14, "#1a2528") + r(16, 19, 24, 10, screen) + r(16, 34, 24, 6, "#c8d0ce");
const car = (body: string) =>
  r(13, 3, 30, 50, body, rx(8)) + r(17, 14, 22, 9, "#1d2b30", rx(2)) + r(17, 38, 22, 7, "#1d2b30", rx(2)) + r(16, 4, 7, 3, "#ffe7a3") + r(33, 4, 7, 3, "#ffe7a3") + r(10, 11, 4, 9, "#101618") + r(42, 11, 4, 9, "#101618") + r(10, 37, 4, 9, "#101618") + r(42, 37, 4, 9, "#101618");
const fire =
  p("M12 44Q8 26 24 14Q23 4 34 1Q32 14 42 22Q50 36 41 46Q28 54 12 44Z", "#e0532a") + p("M19 44Q17 32 28 22Q37 34 36 44Q28 50 19 44Z", "#ffc94d");

export const PIECES = {
  // ---------- Piso ----------
  piso_madeira: { name: "Madeira", group: "Piso", art: base("#6b4e34") + line("M0 14H56M0 28H56M0 42H56", "#543c27") + line("M18 0V14M40 14V28M12 28V42M34 42V56", "#543c27", 1.5), tags: "tabua assoalho" },
  piso_concreto: { name: "Concreto", group: "Piso", art: base("#59635f") + line("M0 0H56V56", "#4b5451", 1.5) + p("M12 18L20 24L17 33", "none", 'stroke="#4b5451"') },
  piso_azulejo: { name: "Azulejo", group: "Piso", art: base("#b9c4bd") + r(0, 0, 28, 28, "#8fa7a3") + r(28, 28, 28, 28, "#8fa7a3"), tags: "ceramica banheiro cozinha" },
  piso_batik: { name: "Ladrilho batik", group: "Piso", art: base("#2f4a63") + p("M28 4L52 28L28 52L4 28Z", "#c8a25a") + p("M28 14L42 28L28 42L14 28Z", "#2f4a63") + c(28, 28, 5, "#e8dcb8") + each([[0, 0], [56, 0], [0, 56], [56, 56]], ([x, y]) => c(x!, y!, 9, "#c8a25a")), tags: "indonesia padrao" },
  piso_metal: { name: "Chapa de metal", group: "Piso", art: base("#66737a") + each([10, 28, 46], (y) => each([10, 28, 46], (x) => line(`M${x - 4} ${y + 3}L${x + 4} ${y - 3}`, "#87959b"))) },
  piso_asfalto: { name: "Asfalto", group: "Piso", art: base("#30383a") + each([[9, 12], [31, 7], [46, 22], [18, 34], [38, 45], [8, 49]], ([x, y]) => c(x!, y!, 1.3, "#4a5456")), tags: "rua" },
  piso_faixa: { name: "Asfalto com faixa", group: "Piso", art: base("#30383a") + r(25, 6, 6, 44, "#d9c36a"), tags: "rua estrada" },
  piso_calcada: { name: "Calçada", group: "Piso", art: base("#7c8580") + line("M0 28H56M28 0V28M14 28V56M42 28V56", "#636c68") },
  piso_terra: { name: "Terra", group: "Piso", art: base("#6e5136") + each([[12, 14], [38, 10], [24, 32], [46, 40], [10, 46]], ([x, y]) => c(x!, y!, 2.5, "#5a4029")) },
  piso_grama: { name: "Grama", group: "Piso", art: base("#3d6a43") + line("M10 20l3-7 3 7M34 14l3-7 3 7M22 44l3-7 3 7M42 40l3-7 3 7", "#58895a") },
  piso_areia: { name: "Areia", group: "Piso", art: base("#c0a673") + line("M4 16Q16 10 28 16T52 16M4 38Q16 32 28 38T52 38", "#a88f5e", 1.5), tags: "praia" },
  piso_agua: { name: "Água", group: "Piso", terrain: "water", art: base("#28566a") + line("M4 16Q12 10 20 16T36 16T52 16M4 38Q12 32 20 38T36 38T52 38", "#4c8297", 2.5), tags: "mar rio porto" },
  piso_deck: { name: "Deck do cais", group: "Piso", art: base("#7d6a50") + line("M14 0V56M28 0V56M42 0V56", "#5c4d39", 3), tags: "porto pier madeira" },
  piso_carpete: { name: "Carpete", group: "Piso", art: base("#6a2f35") + r(4, 4, 48, 48, "none", 'stroke="#8d4a4a" stroke-width="2"') },
  piso_arrozal: { name: "Arrozal", group: "Piso", terrain: "water", art: base("#3f6b6a") + each([10, 24, 38, 50], (x) => each([12, 30, 48], (y) => line(`M${x} ${y}l-3-8M${x} ${y}l3-8`, "#8bbf5a"))), tags: "campo sawah" },

  // ---------- Estrutura ----------
  parede: { name: "Parede de pedra", group: "Estrutura", terrain: "wall", art: base("#6b7470") + r(0, 0, 56, 8, "#8b958f") + line("M0 30H56M28 8V30M14 30V56M42 30V56", "#4c5552"), tags: "muro" },
  parede_madeira: { name: "Parede de madeira", group: "Estrutura", terrain: "wall", art: base("#6e5138") + line("M0 14H56M0 28H56M0 42H56", "#4a3524", 3) },
  parede_tijolo: { name: "Parede de tijolo", group: "Estrutura", terrain: "wall", art: base("#93503a") + line("M0 14H56M0 28H56M0 42H56M20 0V14M42 14V28M14 28V42M36 42V56", "#d3b49c") },
  parede_bambu: { name: "Parede de bambu", group: "Estrutura", terrain: "wall", art: base("#8a7a3c") + each([4, 15, 26, 37, 48], (x) => r(x, 0, 7, 56, "#b9a65a") + r(x, 26, 7, 3, "#8a7a3c")), tags: "indonesia" },
  parede_zinco: { name: "Parede de zinco", group: "Estrutura", terrain: "wall", art: base("#7d8b90") + each([4, 14, 24, 34, 44], (x) => r(x, 0, 4, 56, "#a5b1b5")) + c(12, 44, 5, "#8c5a3c"), tags: "galpao telha" },
  parede_vidro: { name: "Divisória de vidro", group: "Estrutura", terrain: "wall", art: r(0, 18, 56, 20, "#4b5a60") + r(3, 22, 50, 12, "#a8d8e2") + line("M14 33L22 23M32 33L40 23", "#e6f7fa") },
  coluna: { name: "Coluna", group: "Estrutura", terrain: "wall", art: r(8, 8, 40, 40, "#59635f") + c(28, 28, 17, "#8b958f") + c(28, 28, 11, "#a5aea9") },
  porta: { name: "Porta", group: "Estrutura", terrain: "wall", next: "porta_aberta", art: doorShut },
  porta_aberta: { name: "Porta aberta", group: "Estrutura", state: true, next: "porta", art: doorOpen },
  porta_trancada: { name: "Porta trancada", group: "Estrutura", terrain: "wall", next: "porta", locked: "Está trancada.", looksLike: "porta", art: doorShut + r(20, 26, 16, 13, "#f0c04a", rx(2)) + p("M23 26V22a5 5 0 0 1 10 0V26", "none", 'stroke="#f0c04a" stroke-width="3"'), tags: "cadeado chave" },
  portao: { name: "Portão de ferro", group: "Estrutura", terrain: "wall", next: "portao_aberto", art: r(0, 24, 56, 8, "#3c484c") + each([4, 13, 22, 31, 40, 49], (x) => r(x, 16, 4, 24, "#6f7d82")) },
  portao_aberto: { name: "Portão aberto", group: "Estrutura", state: true, next: "portao", art: r(0, 0, 6, 56, "#3c484c") + r(50, 0, 6, 56, "#3c484c") + each([6, 20, 34, 48], (y) => r(0, y, 12, 3, "#6f7d82") + r(44, y, 12, 3, "#6f7d82")) },
  janela: { name: "Janela", group: "Estrutura", terrain: "wall", next: "janela_quebrada", art: r(0, 20, 56, 16, "#6b7470") + r(5, 24, 46, 8, "#9fd0dc") },
  janela_quebrada: { name: "Janela quebrada", group: "Estrutura", state: true, terrain: "cover", art: r(0, 20, 5, 16, "#6b7470") + r(51, 20, 5, 16, "#6b7470") + p("M5 24L14 24L9 32ZM51 24L40 32L51 32Z", "#9fd0dc") + p("M18 42l5-3 1 5zM32 45l6-2-2 5zM26 14l4-4 2 5z", "#cdeaf0") },
  escada: { name: "Escada", group: "Estrutura", art: each([0, 1, 2, 3, 4, 5], (i) => r(6, 4 + i * 8, 44, 7, `rgb(${90 + i * 14},${98 + i * 14},${98 + i * 13})`)) },
  cerca: { name: "Cerca", group: "Estrutura", terrain: "cover", art: r(0, 25, 56, 6, "#8a6a42") + each([4, 18, 32, 46], (x) => r(x, 16, 6, 24, "#a88556")) },
  arame: { name: "Arame farpado", group: "Estrutura", terrain: "danger", art: line("M0 22H56M0 34H56", "#9aa5a4") + line("M8 17L16 27M16 17L8 27M36 17L44 27M44 17L36 27M22 29L30 39M30 29L22 39", "#c3cccb") },

  // ---------- Móveis ----------
  mesa: { name: "Mesa", group: "Móveis", terrain: "cover", art: r(6, 12, 44, 32, "#8a5d36", rx(2)) + line("M10 22H46M10 33H46", "#6d4727", 1.5) },
  mesa_redonda: { name: "Mesa redonda", group: "Móveis", terrain: "cover", art: c(28, 28, 22, "#8a5d36") + c(28, 28, 17, "#9a6b41") + c(22, 24, 4, "#e6e0cc") + c(35, 32, 4, "#e6e0cc"), tags: "bar" },
  cadeira: { name: "Cadeira", group: "Móveis", art: r(15, 17, 26, 26, "#3f7d78", rx(3)) + r(13, 11, 30, 8, "#2c5b57", rx(3)) },
  banco: { name: "Banco comprido", group: "Móveis", art: r(3, 20, 50, 16, "#a87444", rx(2)) + line("M3 28H53", "#7f5530") },
  balcao: { name: "Balcão", group: "Móveis", terrain: "cover", art: r(0, 14, 56, 30, "#744b2c") + r(0, 14, 56, 8, "#a87444"), tags: "bar loja" },
  cama: { name: "Cama", group: "Móveis", terrain: "cover", art: r(10, 3, 36, 50, "#dcd8c6", rx(2)) + r(10, 20, 36, 33, "#4d6f91") + r(14, 6, 28, 11, "#f6f3e6", rx(2)) },
  esteira: { name: "Esteira de palha", group: "Móveis", art: r(12, 4, 32, 48, "#c5a964") + line("M12 14H44M12 24H44M12 34H44M12 44H44", "#a3884a"), tags: "tikar cama" },
  estante: { name: "Estante de livros", group: "Móveis", terrain: "cover", art: r(3, 16, 50, 24, "#5d4029") + each(["#b0413a", "#d2a23c", "#47736f", "#8b9aa8", "#b0413a", "#47736f"], (f, i) => r(6 + i * 7.5, 19, 5.5, 18, f)) },
  sofa: { name: "Sofá", group: "Móveis", terrain: "cover", art: r(4, 14, 48, 30, "#7b3b3b", rx(4)) + r(10, 23, 17, 18, "#9a5050") + r(29, 23, 17, 18, "#9a5050") },
  armario: { name: "Armário", group: "Móveis", terrain: "cover", next: "armario_aberto", art: wardrobe, tags: "guarda-roupa" },
  armario_aberto: { name: "Armário aberto", group: "Móveis", state: true, terrain: "cover", next: "armario", art: r(4, 14, 48, 30, "#2d1c0f") + r(9, 18, 7, 22, "#47736f") + r(18, 18, 7, 22, "#b0413a") + r(27, 18, 7, 22, "#d2a23c") + r(0, 40, 5, 15, "#6d4727") + r(51, 40, 5, 15, "#6d4727") },
  tv: { name: "Televisão", group: "Móveis", terrain: "cover", next: "tv_ligada", art: r(4, 30, 48, 14, "#5d4029") + r(8, 16, 40, 16, "#161e21") },
  tv_ligada: { name: "Televisão ligada", group: "Móveis", state: true, terrain: "cover", next: "tv", light: 1.5, art: r(4, 30, 48, 14, "#5d4029") + r(8, 16, 40, 16, "#161e21") + r(10, 18, 36, 12, "#7fb6d8") + r(10, 22, 36, 2, "#d3ecf7") },
  radio: { name: "Rádio", group: "Móveis", art: r(10, 18, 36, 22, "#8a4b2f", rx(3)) + c(20, 29, 7, "#2b1a12") + r(31, 23, 11, 5, "#f0c04a") + line("M42 18L50 6", "#a9b3b1") },
  relogio: { name: "Relógio de pé", group: "Móveis", terrain: "cover", art: r(14, 6, 28, 44, "#5d4029", rx(2)) + c(28, 20, 9, "#efe8d0") + line("M28 20V14M28 20L33 22", "#1b1b1b") + c(28, 40, 4, "#f0c04a") },

  // ---------- Cozinha e banho ----------
  geladeira: { name: "Geladeira", group: "Cozinha e banho", terrain: "cover", next: "geladeira_aberta", art: fridge },
  geladeira_aberta: { name: "Geladeira aberta", group: "Cozinha e banho", state: true, terrain: "cover", next: "geladeira", light: 1, art: r(9, 7, 38, 32, "#eef6f4", rx(3)) + r(13, 12, 8, 10, "#7fc48b") + r(24, 12, 8, 10, "#d6453d") + r(35, 12, 8, 10, "#f0c04a") + line("M11 26H45", "#94a09d") + r(9, 39, 6, 16, "#d7dddb") },
  fogao: { name: "Fogão", group: "Cozinha e banho", terrain: "cover", next: "fogao_aceso", art: r(8, 8, 40, 40, "#3f484b", rx(2)) + each([[19, 19], [37, 19], [19, 37], [37, 37]], ([x, y]) => c(x!, y!, 7, "#1c2224") + c(x!, y!, 3, "#59656a")) },
  fogao_aceso: { name: "Fogão aceso", group: "Cozinha e banho", state: true, terrain: "danger", next: "fogao", light: 1, art: r(8, 8, 40, 40, "#3f484b", rx(2)) + each([[19, 19], [37, 19], [19, 37], [37, 37]], ([x, y]) => c(x!, y!, 7, "#3f7fd0") + c(x!, y!, 4, "#a9d2ff")) },
  wok: { name: "Panela wok", group: "Cozinha e banho", art: c(28, 28, 18, "#2a3133") + c(28, 28, 14, "#b5602c") + each([[22, 24], [33, 22], [30, 33], [22, 34]], ([x, y]) => c(x!, y!, 2.5, "#7fc48b")) + r(44, 25, 12, 6, "#6d4727"), tags: "comida cozinha" },
  pia: { name: "Pia", group: "Cozinha e banho", terrain: "cover", art: r(6, 10, 44, 34, "#c9d2cf", rx(2)) + r(12, 18, 32, 21, "#8f9f9c", rx(5)) + r(26, 10, 4, 14, "#59656a") },
  vaso_sanitario: { name: "Vaso sanitário", group: "Cozinha e banho", art: r(14, 4, 28, 12, "#dfe5e2", rx(2)) + `<ellipse cx="28" cy="32" rx="14" ry="18" fill="#dfe5e2"/><ellipse cx="28" cy="33" rx="8" ry="11" fill="#8fb7c0"/>`, tags: "banheiro privada" },
  mandi: { name: "Tanque de banho", group: "Cozinha e banho", terrain: "cover", art: r(4, 4, 48, 48, "#8fa7a3") + r(10, 10, 36, 36, "#3d7f95") + c(38, 38, 8, "#d6453d") + c(38, 38, 5, "#4f94aa"), tags: "mandi banheiro indonesia" },
  galao: { name: "Galão de água", group: "Cozinha e banho", art: c(28, 28, 17, "#5fa3c7") + c(28, 28, 11, "#8cc4e0") + c(28, 28, 5, "#2f6f96"), tags: "bebedouro" },

  // ---------- Luz ----------
  luminaria: { name: "Luminária", group: "Luz", next: "luminaria_apagada", light: 3, art: lampOn, tags: "lampada" },
  luminaria_apagada: { name: "Luminária apagada", group: "Luz", state: true, next: "luminaria", art: lampOff },
  poste: { name: "Poste de luz", group: "Luz", terrain: "cover", next: "poste_apagado", light: 4, art: glow(27) + r(25, 26, 6, 28, "#4c5552") + c(28, 24, 10, "#4c5552") + c(28, 24, 6, "#ffe7a3"), tags: "rua" },
  poste_apagado: { name: "Poste apagado", group: "Luz", state: true, terrain: "cover", next: "poste", art: r(25, 26, 6, 28, "#4c5552") + c(28, 24, 10, "#4c5552") + c(28, 24, 6, "#7a8380") },
  lanterna: { name: "Lampião", group: "Luz", next: "lanterna_apagada", light: 2, art: glow(20) + r(18, 16, 20, 26, "#8c3d20", rx(3)) + r(22, 20, 12, 18, "#ffd879") + line("M20 16Q28 4 36 16", "#a9b3b1"), tags: "querosene" },
  lanterna_apagada: { name: "Lampião apagado", group: "Luz", state: true, next: "lanterna", art: r(18, 16, 20, 26, "#8c3d20", rx(3)) + r(22, 20, 12, 18, "#3a3f3e") + line("M20 16Q28 4 36 16", "#a9b3b1") },
  neon: { name: "Letreiro neon", group: "Luz", next: "neon_apagado", light: 2.5, art: r(2, 16, 52, 24, "#1a1420", rx(3)) + text("BAR", 35, 19, "#ff7ab8") + r(5, 19, 46, 18, "none", 'stroke="#6fe0e8" stroke-width="2" rx="2"') },
  neon_apagado: { name: "Letreiro apagado", group: "Luz", state: true, next: "neon", art: r(2, 16, 52, 24, "#1a1420", rx(3)) + text("BAR", 35, 19, "#4a3d4c") + r(5, 19, 46, 18, "none", 'stroke="#3f5254" stroke-width="2" rx="2"') },
  fogueira: { name: "Fogueira", group: "Luz", terrain: "danger", next: "fogueira_apagada", light: 3, art: glow(26) + line("M12 44L44 34M12 34L44 44", "#6a4824", 6) + `<g transform="translate(10 8) scale(.64)">${fire}</g>`, tags: "fogo" },
  fogueira_apagada: { name: "Fogueira apagada", group: "Luz", state: true, next: "fogueira", art: c(28, 34, 15, "#26231f") + line("M12 44L44 34M12 34L44 44", "#4a3a2a", 6) },
  vela: { name: "Velas", group: "Luz", next: "vela_apagada", light: 1.5, art: glow(18) + each([[18, 26], [30, 20], [38, 30]], ([x, y]) => r(x! - 3, y!, 6, 18, "#efe6c8") + c(x!, y! - 4, 3.5, "#ffb93d")) },
  vela_apagada: { name: "Velas apagadas", group: "Luz", state: true, next: "vela", art: each([[18, 26], [30, 20], [38, 30]], ([x, y]) => r(x! - 3, y!, 6, 18, "#c9c1a6") + r(x! - 0.5, y! - 4, 1.5, 4, "#2b2b2b")) },
  incendio: { name: "Incêndio", group: "Luz", terrain: "danger", light: 2.5, art: fire, tags: "fogo chamas" },

  // ---------- Rua ----------
  moto: { name: "Moto", group: "Rua", terrain: "cover", art: r(24, 4, 8, 14, "#15191a", rx(3)) + r(24, 38, 8, 14, "#15191a", rx(3)) + r(21, 16, 14, 25, "#c33c34", rx(6)) + r(12, 14, 32, 4, "#9ba6a5", rx(2)), tags: "scooter ojek" },
  becak: { name: "Becak", group: "Rua", terrain: "cover", art: r(14, 5, 28, 26, "#2f8a68", rx(6)) + r(18, 16, 20, 12, "#e0c25a") + r(26, 31, 4, 20, "#a9b3b1") + r(8, 12, 5, 18, "#15191a") + r(43, 12, 5, 18, "#15191a"), tags: "triciclo riquixa" },
  carro: { name: "Carro", group: "Rua", terrain: "wall", art: car("#38618c"), tags: "veiculo" },
  taxi: { name: "Táxi", group: "Rua", terrain: "wall", art: car("#d9a92f") + r(22, 27, 12, 6, "#f7f2dc"), tags: "carro" },
  viatura: { name: "Viatura", group: "Rua", terrain: "wall", art: car("#e4e8e7") + r(18, 27, 10, 5, "#d6453d") + r(28, 27, 10, 5, "#3f7fd0"), tags: "carro policia" },
  carrinho: { name: "Carrinho de comida", group: "Rua", terrain: "cover", art: r(8, 14, 40, 28, "#d8ceb0") + each([0, 1, 2, 3, 4], (i) => r(8 + i * 8, 6, 8, 12, i % 2 ? "#f5f0df" : "#c33c34")) + c(28, 31, 7, "#4c5552"), tags: "kaki lima satay" },
  barraca: { name: "Barraca de feira", group: "Rua", terrain: "cover", art: each([0, 1, 2, 3, 4, 5, 6], (i) => r(i * 8, 4, 8, 48, i % 2 ? "#efe8d0" : "#2f7f86")) + line("M0 28H56", "#1f5a60"), tags: "mercado pasar" },
  lixo: { name: "Lixo", group: "Rua", art: c(22, 30, 13, "#28302f") + c(35, 26, 12, "#38423f") + c(31, 37, 10, "#1f2625") },
  cacamba: { name: "Caçamba", group: "Rua", terrain: "cover", art: r(4, 12, 48, 32, "#3a6b4a", rx(2)) + r(8, 16, 40, 24, "#22402d") + c(20, 27, 7, "#38423f") + c(34, 30, 8, "#28302f") },
  cone: { name: "Cone", group: "Rua", art: r(12, 12, 32, 32, "#c4541f", rx(3)) + c(28, 28, 12, "#e8702f") + c(28, 28, 8, "#f5f0df") + c(28, 28, 4, "#e8702f") },
  bueiro: { name: "Bueiro", group: "Rua", next: "bueiro_aberto", art: c(28, 28, 19, "#4a5456") + line("M16 22H40M14 28H42M16 34H40", "#2a3234", 3) },
  bueiro_aberto: { name: "Bueiro aberto", group: "Rua", state: true, terrain: "danger", next: "bueiro", art: c(24, 28, 17, "#07090a") + c(24, 28, 17, "none", 'stroke="#4a5456" stroke-width="4"') + c(47, 41, 13, "#4a5456") },
  placa: { name: "Placa", group: "Rua", art: r(25, 26, 6, 28, "#6f7d82") + r(6, 8, 44, 22, "#2f6b4a", rx(2)) + line("M12 16H44M12 23H34", "#e6ebe4", 2.5) },

  // ---------- Porto ----------
  caixote: { name: "Caixote", group: "Porto", terrain: "cover", next: "caixote_aberto", art: crate, tags: "caixa" },
  caixote_aberto: { name: "Caixote aberto", group: "Porto", state: true, terrain: "cover", next: "caixote", art: r(8, 8, 40, 40, "#3b2814", 'stroke="#6a4824" stroke-width="4"') + line("M14 20l10 6M20 38l12-8M32 16l8 10M36 40l6-8", "#d8bf7c", 3) },
  pilha_caixotes: { name: "Pilha de caixotes", group: "Porto", terrain: "wall", art: `<g transform="translate(0 0) scale(.55)">${crate}</g><g transform="translate(25 2) scale(.55)">${crate}</g><g transform="translate(12 24) scale(.58)">${crate}</g>` },
  barril: { name: "Barril", group: "Porto", terrain: "cover", art: c(28, 28, 20, "#3e6c8c") + c(28, 28, 15, "#4f83a6") + c(36, 21, 3, "#1b2b35") },
  tambor: { name: "Tambor inflamável", group: "Porto", terrain: "cover", next: "incendio", locked: "Cheira a gasolina. Melhor não mexer.", art: c(28, 28, 20, "#a5342d") + c(28, 28, 15, "#c9473e") + p("M28 18L37 35H19Z", "#f0c04a"), tags: "explosivo barril" },
  conteiner: { name: "Contêiner", group: "Porto", terrain: "wall", art: r(0, 4, 56, 48, "#b5542f") + each([6, 16, 26, 36, 46], (x) => r(x, 4, 4, 48, "#8c3d20")) },
  conteiner_azul: { name: "Contêiner azul", group: "Porto", terrain: "wall", art: r(0, 4, 56, 48, "#2f6488") + each([6, 16, 26, 36, 46], (x) => r(x, 4, 4, 48, "#204a67")) },
  palete: { name: "Palete", group: "Porto", art: each([6, 16, 26, 36, 46], (y) => r(6, y, 44, 6, "#a88556")) + r(8, 6, 5, 46, "#7a5c36") + r(43, 6, 5, 46, "#7a5c36") },
  sacos: { name: "Sacos de arroz", group: "Porto", terrain: "cover", art: each([[4, 8], [28, 6], [14, 28]], ([x, y]) => r(x!, y!, 25, 20, "#d8cba4", rx(7)) + line(`M${x! + 7} ${y! + 10}H${x! + 18}`, "#8f3f35")), tags: "barricada" },
  empilhadeira: { name: "Empilhadeira", group: "Porto", terrain: "wall", art: r(14, 20, 28, 32, "#e0a52c", rx(3)) + r(19, 28, 18, 14, "#2a3133") + r(17, 2, 5, 20, "#7d8b90") + r(34, 2, 5, 20, "#7d8b90") },
  corda: { name: "Corda", group: "Porto", art: each([20, 14, 8], (q) => c(28, 28, q, "none", 'stroke="#c5a56a" stroke-width="4"')) },
  barco: { name: "Barco", group: "Porto", terrain: "cover", art: p("M28 1Q46 16 42 48Q28 58 14 48Q10 16 28 1Z", "#7a5029") + p("M28 9Q39 20 36 44Q28 50 20 44Q17 20 28 9Z", "#a87a45") + r(17, 22, 22, 4, "#5c3c1f") + r(17, 35, 22, 4, "#5c3c1f"), tags: "canoa perahu" },
  ancora: { name: "Âncora", group: "Porto", art: c(28, 11, 5, "none", 'stroke="#8d999c" stroke-width="4"') + line("M28 16V48M17 23H39M10 34Q14 48 28 48Q42 48 46 34", "#8d999c", 5) },

  // ---------- Natureza ----------
  palmeira: { name: "Palmeira", group: "Natureza", terrain: "cover", art: leaves(6, "#2f7a4a", "#3f9159") + c(28, 28, 5, "#7a5029"), tags: "arvore coqueiro" },
  bananeira: { name: "Bananeira", group: "Natureza", terrain: "cover", art: leaves(8, "#4c9a3f", "#6cb84f", 15) + c(28, 28, 6, "#d9c23a") },
  arvore: { name: "Árvore", group: "Natureza", terrain: "wall", art: c(20, 22, 17, "#2c5f3a") + c(37, 21, 16, "#357045") + c(28, 36, 18, "#3f8252") + c(24, 25, 6, "#58a06a") },
  mato: { name: "Mato alto", group: "Natureza", terrain: "grass", art: each([8, 18, 28, 38, 46], (x, i) => p(`M${x} 50Q${x - 4} 26 ${x + (i % 2 ? 7 : -3)} 8Q${x + 6} 28 ${x + 5} 50Z`, i % 2 ? "#3f9159" : "#2f7a4a")) },
  pedra: { name: "Pedra", group: "Natureza", terrain: "cover", art: p("M8 36L14 16L32 8L48 22L46 42L24 50Z", "#7a8380") + p("M14 16L32 8L30 26L18 30Z", "#99a29e") },
  poca: { name: "Poça", group: "Natureza", art: p("M10 30Q8 16 24 16Q42 10 48 26Q52 42 32 44Q12 46 10 30Z", "#3a6b7a", 'opacity=".85"') + line("M20 26Q28 22 36 27", "#7fb0bf"), tags: "agua" },
  flores: { name: "Flores", group: "Natureza", art: each([[15, 18, "#e07a9a"], [38, 14, "#f0c04a"], [28, 32, "#e8e2f0"], [14, 42, "#f0c04a"], [42, 40, "#e07a9a"]] as [number, number, string][], ([x, y, f]) => each([0, 72, 144, 216, 288], (a) => c(x + Math.cos((a * Math.PI) / 180) * 4, y + Math.sin((a * Math.PI) / 180) * 4, 3, f)) + c(x, y, 2, "#6d4727")) },
  cogumelos: { name: "Cogumelos", group: "Natureza", art: each([[18, 20, 10], [38, 26, 8], [24, 41, 7]] as [number, number, number][], ([x, y, q]) => c(x, y, q, "#a83f36") + c(x - 3, y - 2, 2, "#f2e8d5") + c(x + 3, y + 2, 1.6, "#f2e8d5")), tags: "fungo esporo" },
  buraco: { name: "Buraco", group: "Natureza", terrain: "danger", art: p("M8 28Q8 10 28 9Q50 10 48 30Q46 48 27 48Q8 46 8 28Z", "#4a3524") + p("M14 29Q14 16 28 15Q43 16 42 30Q40 42 27 42Q14 41 14 29Z", "#0a0806"), tags: "cova" },

  // ---------- Corporação ----------
  mesa_executiva: { name: "Mesa executiva", group: "Corporação", terrain: "cover", art: r(2, 14, 52, 28, "#3d2417", rx(2)) + r(6, 18, 44, 20, "#54331f") + r(20, 21, 16, 12, "#efe8d0") + c(44, 24, 3.5, "#d6453d"), tags: "chefe escritorio" },
  poltrona: { name: "Cadeira de chefe", group: "Corporação", art: c(28, 30, 17, "#1f2528") + r(12, 8, 32, 12, "#2e373b", rx(5)) + c(28, 30, 10, "#39444a"), tags: "escritorio" },
  pc: { name: "Computador", group: "Corporação", terrain: "cover", next: "pc_ligado", art: monitor("#24343a"), tags: "escritorio" },
  pc_ligado: { name: "Computador ligado", group: "Corporação", state: true, terrain: "cover", next: "pc", light: 1, art: monitor("#7fd0b2") },
  servidor: { name: "Servidor", group: "Corporação", terrain: "wall", art: r(12, 5, 32, 46, "#1f2a2e") + each([0, 1, 2, 3, 4], (i) => r(16, 9 + i * 8, 24, 5, "#36474d") + c(37, 11.5 + i * 8, 1.5, i % 2 ? "#7fc48b" : "#f0c04a")) },
  arquivo: { name: "Arquivo de pastas", group: "Corporação", terrain: "cover", next: "arquivo_aberto", art: r(10, 10, 36, 36, "#7d8b86", rx(1)) + line("M10 22H46M10 34H46", "#55605c") + each([16, 28, 40], (y) => r(24, y - 2, 8, 3, "#3b4442")) },
  arquivo_aberto: { name: "Arquivo aberto", group: "Corporação", state: true, terrain: "cover", next: "arquivo", art: r(10, 4, 36, 30, "#7d8b86") + r(12, 30, 32, 24, "#3b4442") + each([16, 22, 28, 34, 39], (x) => r(x, 32, 3, 19, "#e0cf98")) },
  copiadora: { name: "Copiadora", group: "Corporação", terrain: "cover", art: r(6, 10, 44, 36, "#c4cdca", rx(3)) + r(11, 15, 26, 20, "#7f9b9c") + r(40, 15, 7, 12, "#3b4a4c") + c(43.5, 31, 2, "#7fc48b") },
  cofre: { name: "Cofre", group: "Corporação", terrain: "cover", next: "cofre_aberto", locked: "O cofre pede uma senha.", art: safe },
  cofre_aberto: { name: "Cofre aberto", group: "Corporação", state: true, terrain: "cover", next: "cofre", art: r(8, 8, 40, 40, "#0f1517", 'stroke="#48555b" stroke-width="5"') + r(15, 30, 13, 12, "#e0c25a") + r(30, 24, 12, 18, "#e6e0cc") + r(48, 6, 7, 44, "#59676d") },
  camera: { name: "Câmera de segurança", group: "Corporação", next: "camera_desligada", art: p("M28 30L6 56H50Z", "#d6453d", 'opacity=".22"') + r(20, 8, 16, 24, "#dfe5e2", rx(3)) + c(28, 28, 5, "#1a2528") + c(33, 13, 2, "#ff4d42"), tags: "vigilancia" },
  camera_desligada: { name: "Câmera desligada", group: "Corporação", state: true, next: "camera", art: r(20, 8, 16, 24, "#dfe5e2", rx(3)) + c(28, 28, 5, "#1a2528") + c(33, 13, 2, "#59656a") },
  maca: { name: "Maca", group: "Corporação", terrain: "cover", art: r(12, 3, 32, 50, "#8d999c", rx(2)) + r(15, 6, 26, 44, "#dfe9e6") + r(18, 8, 20, 9, "#f7fbfa") + line("M15 26H41M15 38H41", "#5c4a36", 3), tags: "hospital laboratorio" },
  tubo: { name: "Tanque de laboratório", group: "Corporação", terrain: "wall", light: 1, art: c(28, 28, 23, "#48555b") + c(28, 28, 18, "#6fd08a") + c(22, 23, 4, "#a9efbb") + c(33, 34, 3, "#a9efbb") + c(34, 21, 2, "#a9efbb"), tags: "experimento fungo" },
  bancada: { name: "Bancada de laboratório", group: "Corporação", terrain: "cover", art: r(2, 14, 52, 28, "#c4cdca") + c(14, 27, 6, "#8fd8ff") + c(28, 25, 5, "#6fd08a") + r(38, 20, 5, 15, "#d6453d", rx(2)) + r(45, 20, 5, 15, "#f0c04a", rx(2)) },

  // ---------- Investigação ----------
  sangue: { name: "Sangue", group: "Investigação", art: p("M14 28Q16 12 30 18Q46 14 42 30Q46 44 28 40Q12 44 14 28Z", "#8f1f1c") + c(47, 16, 3, "#8f1f1c") + c(10, 43, 4, "#8f1f1c") },
  rastro: { name: "Rastro de sangue", group: "Investigação", art: p("M22 0Q18 20 24 30T22 56H34Q38 40 32 28T34 0Z", "#8f1f1c", 'opacity=".85"') + c(42, 18, 3, "#8f1f1c") + c(13, 40, 3, "#8f1f1c") },
  pegadas: { name: "Pegadas", group: "Investigação", art: each([[18, 44], [34, 32], [18, 18]], ([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="8" fill="#241d17"/>` + c(x!, y! + 11, 3.5, "#241d17")) },
  prova: { name: "Marcador de prova", group: "Investigação", art: p("M28 10L46 44H10Z", "#f0c04a") + text("1", 39, 18, "#17150c") },
  contorno: { name: "Contorno do corpo", group: "Investigação", art: p("M28 4a6 6 0 0 1 3 11l3 3 14 2v6l-13 0-1 9 6 16-6 2-7-15-6 15-6-2 4-17-1-8-12-3 1-6 13 1 4-3a6 6 0 0 1 4-11Z", "none", 'stroke="#f2f1e8" stroke-width="2.5" stroke-dasharray="5 3"') },
  corpo: { name: "Corpo coberto", group: "Investigação", art: p("M20 4Q28 0 36 4L40 20L38 50Q28 56 18 50L16 20Z", "#dcdccf") + line("M22 16Q28 22 34 16M20 34Q28 40 36 34", "#b5b5a8") + p("M30 24Q38 22 37 31Q30 34 30 24Z", "#8f1f1c") },
  papeis: { name: "Documentos", group: "Investigação", art: r(12, 14, 24, 30, "#cfcab5", 'transform="rotate(-10 24 29)"') + r(22, 14, 24, 30, "#f1eddb", 'transform="rotate(8 34 29)"') + line("M27 22L42 24M26 28L41 30M25 34L36 35", "#7b8582") },
  fotos: { name: "Fotografias", group: "Investigação", art: each([[8, 10, -8], [26, 8, 10], [16, 28, 4]] as [number, number, number][], ([x, y, a]) => `<g transform="rotate(${a} ${x + 11} ${y + 12})">${r(x, y, 21, 24, "#f1eddb") + r(x + 3, y + 3, 15, 14, "#47575c")}</g>`) },
  mural: { name: "Mural de pistas", group: "Investigação", terrain: "cover", art: r(1, 12, 54, 32, "#6d4727") + r(4, 15, 48, 26, "#a87a45") + r(8, 18, 10, 9, "#f1eddb") + r(24, 27, 10, 9, "#f1eddb") + r(38, 17, 10, 9, "#f1eddb") + line("M13 22L29 31L43 21", "#d6453d", 1.8), tags: "quadro" },
  fita: { name: "Fita da polícia", group: "Investigação", terrain: "cover", next: "fita_cortada", art: r(0, 22, 56, 12, "#f0c04a") + each([4, 18, 32, 46], (x) => p(`M${x} 22h6l-6 12h-6z`, "#17150c")) },
  fita_cortada: { name: "Fita cortada", group: "Investigação", state: true, next: "fita", art: r(0, 22, 16, 12, "#f0c04a") + r(42, 24, 14, 12, "#f0c04a", 'transform="rotate(24 49 30)"') },
  mala: { name: "Mala", group: "Investigação", next: "mala_aberta", art: r(8, 16, 40, 28, "#5d4029", rx(3)) + r(8, 28, 40, 3, "#3f2814") + r(22, 10, 12, 6, "none", 'stroke="#3f2814" stroke-width="3"') + c(18, 29, 2.5, "#f0c04a") + c(38, 29, 2.5, "#f0c04a") },
  mala_aberta: { name: "Mala aberta", group: "Investigação", state: true, next: "mala", art: r(8, 4, 40, 22, "#5d4029", rx(3)) + r(8, 28, 40, 24, "#5d4029", rx(3)) + r(12, 31, 32, 18, "#201309") + each([14, 24, 34], (x) => r(x, 34, 8, 12, "#6f9a72")) },
  arma_caida: { name: "Arma caída", group: "Investigação", art: r(10, 20, 34, 9, "#2a3133", rx(1)) + p("M32 29H43L48 45H38Z", "#4b3a2a") + r(28, 29, 6, 7, "none", 'stroke="#2a3133" stroke-width="2"'), tags: "pistola" },
  telefone: { name: "Telefone público", group: "Investigação", terrain: "cover", art: r(10, 6, 36, 44, "#2f6488", rx(3)) + r(15, 11, 26, 14, "#c4d8e2") + r(15, 29, 7, 17, "#17150c", rx(3)) + each([0, 1, 2], (i) => each([0, 1, 2], (j) => r(27 + i * 5, 30 + j * 5, 3.5, 3.5, "#dfe9e6"))) },
  altar: { name: "Altar", group: "Investigação", terrain: "cover", art: r(6, 12, 44, 32, "#7b2f2a") + r(10, 16, 36, 24, "#c8a25a") + c(28, 28, 8, "#7b2f2a") + c(28, 28, 4, "#f0c04a") + each([13, 43], (x) => c(x, 22, 3, "#ffb93d")), tags: "ritual oferenda templo" },
  simbolo: { name: "Símbolo no chão", group: "Investigação", art: c(28, 28, 22, "none", 'stroke="#b0372f" stroke-width="2.5"') + line("M28 6L41 46L7 21H49L15 46Z", "#b0372f", 2.5), tags: "ritual marca" },
} satisfies Record<string, Piece>;

export type PieceId = keyof typeof PIECES;
export const pieceOf = (id: string): Piece | undefined =>
  Object.hasOwn(PIECES, id) ? (PIECES as Record<string, Piece>)[id] : undefined;

export const PIECE_GROUPS = [...new Set(Object.values(PIECES).map((x) => x.group))];
/** O que aparece no catálogo (sem os estados "aberto", "apagado"…). */
export const CATALOG = (Object.entries(PIECES) as [PieceId, Piece][])
  .filter(([, x]) => !x.state)
  .map(([id, x]) => ({ id, ...x }));

const plain = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function searchPieces(query: string, group: PieceGroup | null) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  // Quem digita está procurando em tudo, não só na aba aberta.
  if (words.length === 0) return CATALOG.filter((x) => !group || x.group === group);
  return CATALOG.filter((x) => {
    const hay = plain(`${x.name} ${x.group} ${x.tags ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
}

export const pieceValue = (id: string, angle = 0) => `piece:${id}:${((angle % 360) + 360) % 360}`;

export function parsePiece(value: string | undefined) {
  if (!value?.startsWith("piece:")) return null;
  const [, id = "", angle = "0"] = value.split(":");
  const piece = pieceOf(id);
  return piece ? { id, piece, angle: Number(angle) || 0 } : null;
}

export const floorKey = (key: string) => `${key}/piso`;

type Tiles = { terrain: Terrain; tile_images: TileImages };

/** Coloca a peça na casa e ajusta a regra dela (altera os objetos recebidos). */
export function placePiece(tiles: Tiles, key: string, id: string, angle = 0) {
  const piece = pieceOf(id);
  if (!piece) return;
  const isFloor = piece.group === "Piso";
  tiles.tile_images[isFloor ? floorKey(key) : key] = pieceValue(id, angle);
  // Trocar o piso embaixo de um objeto não muda a regra que o objeto deu à casa.
  if (isFloor && tiles.tile_images[key]) return;
  const under = isFloor ? undefined : parsePiece(tiles.tile_images[floorKey(key)])?.piece.terrain;
  const rule = piece.terrain ?? under;
  if (rule) tiles.terrain[key] = rule;
  else delete tiles.terrain[key];
}

/** Desenha uma sala: paredes na borda e piso em toda a área. */
export function placeRoom(
  tiles: Tiles,
  a: { x: number; y: number },
  b: { x: number; y: number },
  wall: string,
  floor: string,
) {
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const key = `${x},${y}`;
      placePiece(tiles, key, floor);
      if (x === x0 || x === x1 || y === y0 || y === y1) placePiece(tiles, key, wall);
    }
}

/** Texto do botão: "Abrir porta", "Apagar luminária"… */
export function actionName(piece: Piece) {
  const next = pieceOf(piece.next ?? "")?.name ?? "";
  const what = (piece.state && next ? next : piece.name).toLowerCase();
  const to = (word: RegExp) => word.test(next.toLowerCase());
  const from = (word: RegExp) => !!piece.state && word.test(piece.name.toLowerCase());
  const verb = to(/quebrad/) ? "Quebrar"
    : to(/cortad/) ? "Cortar"
    : from(/cortad/) ? "Refazer"
    : from(/abert/) ? "Fechar"
    : to(/abert/) ? "Abrir"
    : from(/apagad/) || to(/aces/) ? "Acender"
    : to(/apagad/) || from(/aces/) ? "Apagar"
    : from(/desligad/) ? "Ligar"
    : to(/desligad/) || from(/ligad/) ? "Desligar"
    : to(/ligad/) ? "Ligar"
    : "Mexer em";
  return `${verb} ${what}`;
}

/** Mexe no objeto da casa (abre, acende, quebra). Não altera o que recebeu. */
export function toggleObject(
  tiles: Tiles,
  key: string,
  isMaster: boolean,
): { tiles: Tiles; name: string } | { blocked: string } | null {
  const found = parsePiece(tiles.tile_images[key]);
  if (!found?.piece.next) return null;
  if (found.piece.locked && !isMaster) return { blocked: found.piece.locked };
  const next = {
    terrain: { ...tiles.terrain },
    tile_images: { ...tiles.tile_images },
  };
  placePiece(next, key, found.piece.next, found.angle);
  return { tiles: next, name: pieceOf(found.piece.next)!.name };
}

// ---------- Luz da cena ----------

/** A luz fica junto das imagens da casa para ser salva e carregada com o cenário. */
export const LIGHT_KEY = "@luz";
export const SCENE_LIGHTS = [
  { key: "dia", name: "Claro", dark: 0 },
  { key: "tarde", name: "Fim de tarde", dark: 0.35 },
  { key: "noite", name: "Noite", dark: 0.72 },
  { key: "breu", name: "Breu", dark: 0.92 },
] as const;

export const sceneDarkness = (images: TileImages) =>
  SCENE_LIGHTS.find((l) => l.key === images[LIGHT_KEY])?.dark ?? 0;

/** Fontes de luz acesas no mapa, em casas. */
export function lightSources(images: TileImages) {
  return Object.entries(images).flatMap(([key, value]) => {
    const radius = parsePiece(value)?.piece.light;
    const [x, y] = key.split(",").map(Number);
    return radius && Number.isInteger(x) && Number.isInteger(y) ? [{ x: x!, y: y!, radius }] : [];
  });
}
