/** Qual desenho e qual cor representam um item, a partir do que está escrito nele. */
export type ItemShape =
  | "knife"
  | "gun"
  | "ammo"
  | "bar"
  | "bow"
  | "vial"
  | "bandage"
  | "pill"
  | "food"
  | "water"
  | "key"
  | "paper"
  | "light"
  | "armor"
  | "helmet"
  | "radio"
  | "money"
  | "rope"
  | "tool"
  | "part"
  | "mushroom"
  | "box";

export type ItemArtInput = {
  name: string;
  description?: string | null;
  notes?: string | null;
  category?: string | null;
};

// A ordem vale: o primeiro grupo que aparecer decide.
const SHAPE_WORDS: [ItemShape, string][] = [
  ["ammo", "municao|cartucho|carregador|balas?\\b|projet"],
  ["bandage", "curativo|bandagem|band.?aid|atadura|gaze|primeiros socorros"],
  ["vial", "antifungic|ampola|seringa|injecao|frasco|vacina|soro|elixir"],
  ["pill", "capsula|comprimido|pilula|analgesic|remedio|medicamento|kretek|cigarro"],
  ["water", "agua|cantil|garrafa|bebida|cafe\\b"],
  ["food", "racao|comida|arroz|marmita|biscoito|lata\\b|fruta|carne"],
  ["helmet", "capacete|mascara"],
  ["armor", "colete|bracadeira|caneleira|armadura|escudo|jaqueta|luvas?\\b|botas?\\b|casaco"],
  ["part", "mira|supressor|silenciador|fio\\b|cano longo|peca|gatilho|empunhadura|bateria|circuito"],
  ["knife", "faca|lamina|facao|punhal|canivete|parang|keris|espada|machadinha|lanca"],
  ["gun", "pistola|revolver|rifle|espingarda|fuzil|arma de fogo|taser|submetralhadora"],
  ["bow", "arco\\b|besta|flecha|estilingue|zarabatana"],
  ["bar", "barra|pe de cabra|cano|bastao|porrete|martelo|marreta|taco|machado|tubo"],
  ["key", "chave\\b|cartao de acesso|cracha|lockpick|gazua"],
  [
    "paper",
    "papel|documento|carta\\b|bilhete|diario|caderno|foto|mapa|relatorio|arquivo|jornal|livro",
  ],
  ["light", "lanterna|isqueiro|fosforo|vela|tocha|sinalizador|lampiao"],
  ["radio", "radio|celular|telefone|gravador|camera|pendrive|computador"],
  ["money", "dinheiro|rupia|moeda|carteira"],
  ["rope", "corda|cabo|corrente|algema|arame"],
  ["tool", "ferramenta|alicate|chave de fenda|kit\\b|maleta|serra\\b"],
  ["mushroom", "fungo|fungic|micelio|esporo|cogumelo|raiz viva"],
];

const TINTS: [string, string][] = [
  ["fung|micelio|esporo", "#8fbf73"],
  ["sangue|vermelh", "#c25450"],
  ["ambar|cobre|bronze|dourad|ouro", "#d99a3d"],
  ["enferruj|ferrugem|couro|madeira", "#b07048"],
  ["prata|aco|metal|cromad|ferro|militar", "#aab6c0"],
  ["azul|agua|vidro", "#6fb3c9"],
  ["verde", "#7ea96b"],
];

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");

const find = <T>(table: [T, string][] | [string, T][], text: string, wordFirst: boolean) => {
  for (const row of table as [unknown, unknown][]) {
    const [value, words] = wordFirst ? [row[1], row[0]] : [row[0], row[1]];
    if (new RegExp(`\\b(?:${words as string})`).test(text)) return value as T;
  }
  return null;
};

/** O nome manda; a descrição só decide quando o nome não diz nada. */
export function itemShape(item: ItemArtInput): ItemShape {
  const rest = plain(item.description ?? item.notes ?? "");
  return (
    find<ItemShape>(SHAPE_WORDS, plain(item.name), false) ??
    find<ItemShape>(SHAPE_WORDS, rest, false) ??
    (item.category === "weapon" ? "knife" : "box")
  );
}

export function itemTint(item: ItemArtInput): string {
  const text = plain(`${item.name} ${item.description ?? item.notes ?? ""}`);
  return find<string>(TINTS, text, true) ?? "#d8c9a8";
}
