import type { TablesInsert } from "@/integrations/supabase/types";
import type { DilemmaOption, DilemmaOutcome } from "@/lib/dilemmas";
import { npcRow, type Npc } from "@/lib/npc-generator";
import { npcPortrait } from "@/lib/npc-portrait";
import type { SideKey } from "@/lib/sides";

// Começo da campanha: um bar no porto, na última noite antes de o portão da quarentena fechar.

export const OPENING_NAME = "A Última Rodada";
export const OPENING_SCENE = "Bar na quarentena";

export const OPENING_READ = [
  "Fim de setembro de 1965. O porto está fechado há três dias, e o rádio do Bar Teluk repete o mesmo aviso: a quarentena não tem mais data para acabar. O portão da rua fecha às dez. Quem estiver dentro, fica dentro.",
  "Três mesas, meia dúzia de fregueses, cheiro de kretek e peixe seco. Uma viatura parada na calçada. Atrás do balcão, uma porta de câmara fria com um cadeado novo demais para o resto do bar.",
];

export const OPENING_BEATS = [
  "Uma pergunta para cada personagem: o que faz no Bar Teluk na última noite? Dívida, recado, bebida ou esconderijo.",
  "Surya, o estivador da mesa do canto, não para de coçar a nuca e pede água pela quarta vez. É contaminação inicial.",
  "O telefone toca. Quem atende ouve a própria voz, com meio segundo de atraso.",
  "Três batidas dentro da câmara fria. Ratna aumenta o rádio.",
  "Joko, o soldado do portão, entra para conferir documentos e percebe Surya. Hora de enviar o dilema.",
  "A câmara fria se abre, por mão de alguém ou pela força de dentro. Sai o irmão de Ratna, que segue o barulho mais alto. A ficha está no Bestiário, em Novo monstro: Infectado em transe. Melhor criar só nesta hora, porque os jogadores veem a lista.",
  "Gancho: Hale deixa cair ou esquece a maleta. Dentro, a ficha do paciente 002, transferido de Kalimantan, sem registro de óbito.",
];

type Cast = Omit<Npc, "avatarUrl"> & { hint: string; side: SideKey | "" };

const CAST: Cast[] = [
  {
    hint: "dona do bar",
    side: "neutro",
    role: "Morador do bairro",
    threat: "Comum",
    female: true,
    name: "Ratna Marbun",
    occupation: "Dona do Bar Teluk",
    appearance: "Mangas dobradas, um curativo novo no pulso",
    trait: "Serve antes de perguntar",
    voice: "Baixa e firme, sem repetir nada",
    want: "Passar a noite sem ninguém abrir a câmara fria",
    secret:
      "O irmão está lá dentro, em transe. O curativo no pulso é uma mordida dele. Quando mente, aumenta o rádio",
    stats: { hp: 9, defense: 8, attack: 1, mental: 4 },
  },
  {
    hint: "homem da ADB",
    side: "ianque",
    role: "Executivo estrangeiro",
    threat: "Comum",
    female: false,
    name: "Walter Hale",
    occupation: "Inspetor de saúde do porto",
    appearance: "Terno claro sem uma mancha, maleta presa ao pulso",
    trait: "Educado até a hora de não ser",
    voice: "Indonésio perfeito, sem sotaque de lugar nenhum",
    want: "Levar um doente vivo para fora da quarentena",
    secret: "Trabalha para a ADB. O passe de saída no bolso serve para duas pessoas",
    stats: { hp: 9, defense: 9, attack: 2, mental: 5 },
  },
  {
    hint: "soldado do portão",
    side: "",
    role: "Soldado da quarentena",
    threat: "Comum",
    female: false,
    name: "Joko Tarigan",
    occupation: "Guarda do portão",
    appearance: "Farda larga demais, dezenove anos no máximo",
    trait: "Decora o regulamento para não pensar",
    voice: "Fala alto para esconder o medo",
    want: "Que ninguém lhe peça para atirar",
    secret: "A ordem no bolso manda queimar o quarteirão ao amanhecer",
    stats: { hp: 12, defense: 9, attack: 2, mental: 2 },
  },
  {
    hint: "estivador doente",
    side: "sov",
    role: "Morador do bairro",
    threat: "Frágil",
    female: false,
    name: "Surya Hidayat",
    occupation: "Estivador",
    appearance: "Olheiras fundas, manchas escuras atrás da orelha",
    trait: "Pede desculpa por tudo",
    voice: "Para no meio da frase, como se alguém falasse junto",
    want: "Água, e chegar em casa",
    secret: "Descarregou as caixas da expedição de Kalimantan. Uma vazou",
    stats: { hp: 7, defense: 7, attack: 0, mental: 2 },
  },
];

/** Elenco da abertura, pronto para o bestiário. Os nomes não entregam nada aos jogadores. */
export const openingCast = (): TablesInsert<"monsters">[] => [
  ...CAST.map(({ hint: _hint, side, ...npc }) => ({
    ...npcRow({ ...npc, avatarUrl: npcPortrait(npc.role, npc.female) }),
    side,
  })),
];
export const CAST_LINE = CAST.map((c) => `${c.name}, ${c.hint}`).join("; ");

export const OPENING_SITUATION =
  "Joko aponta a lanterna para a nuca de Surya. As manchas estão ali. A mão do soldado procura o rádio da farda, e o bar inteiro prende a respiração.";

type Choice = Pick<DilemmaOption, "text" | "skill_key" | "skill_min"> & Partial<DilemmaOutcome>;
const CHOICES: Choice[] = [
  {
    text: "Entregar Surya antes que a doença se espalhe",
    skill_key: null,
    skill_min: 0,
    side: "ianque",
    secret: "No caminhão, já havia outros nove. Nenhum tinha febre.",
    price: "A família de Surya mora na rua de trás e viu tudo.",
  },
  {
    text: "Esconder Surya nos fundos e jurar que não havia ninguém",
    skill_key: null,
    skill_min: 0,
    side: "sov",
    secret: "Surya conta das caixas de Kalimantan: vinham com o selo da ADB.",
    price: "A porta dos fundos fica ao lado da câmara fria. O barulho acorda quem está lá.",
  },
  {
    text: "Pressionar Hale, o único que não se espantou",
    skill_key: "empatia",
    skill_min: 3,
    side: "neutro",
    secret: "O passe é assinado pela ADB e tem a data de amanhã.",
    price: "Hale guarda rostos. O Olho da ADB avança um passo.",
  },
];

/** Dilema guardado como rascunho: só chega à mesa quando o mestre enviar. */
export function openingDilemma(): TablesInsert<"dilemmas"> {
  const rows = CHOICES.map((choice) => ({ id: crypto.randomUUID(), choice }));
  return {
    character_id: null,
    situation: OPENING_SITUATION,
    status: "draft",
    options: rows.map(({ id, choice }) => ({
      id,
      text: choice.text,
      skill_key: choice.skill_key,
      skill_min: choice.skill_min,
    })),
    outcomes: Object.fromEntries(
      rows.map(({ id, choice }) => [
        id,
        {
          mark: true,
          money: 0,
          item_id: "",
          secret: choice.secret ?? "",
          clue_title: "",
          clue_body: "",
          price: choice.price ?? "",
          side: choice.side ?? "",
        },
      ]),
    ),
  };
}

export const OPENING_NEWS = {
  headline: "Portão do porto fecha hoje às 22h",
  body: "O comando da região prorrogou a quarentena por tempo indeterminado. Os navios seguem ao largo. Médicos de uma missão estrangeira, a ADB, examinam moradores com zumbido, sede ou manchas na nuca. O governo nega que haja mortos. Moradores do cais dizem que a doença é desculpa para prender gente.",
  category: "🚨 Urgente",
};
