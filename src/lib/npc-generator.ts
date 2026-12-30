import { serializeMonsterAttacks, type CustomAttack } from "@/lib/custom-attacks";
import { npcPortrait } from "@/lib/npc-portrait";

type NpcAttack = { name: string; dice: number; damage: string; range: number; effect?: CustomAttack["effectCondition"] };
type Role = {
  jobs: string[];
  wants: string[];
  secrets: string[];
  hp: number;
  defense: number;
  attack: number;
  /** Resiste a Intimidar e Convencer e acerta ataques contra Vontade. */
  mental: number;
  attacks: NpcAttack[];
};

const FISTS: NpcAttack = { name: "Soco", dice: 1, damage: "1d4", range: 1 };
const KNIFE: NpcAttack = { name: "Faca", dice: 1, damage: "1d6", range: 1, effect: "bleeding" };
const PISTOL: NpcAttack = { name: "Pistola", dice: 1, damage: "1d8", range: 8 };

export const NPC_ROLES: Record<string, Role> = {
  "Morador do bairro": {
    jobs: ["Dono|Dona de warung", "Condutor|Condutora de becak", "Costureiro|Costureira de batik", "Pescador|Pescadora sem barco", "Professor aposentado|Professora aposentada"],
    wants: ["Que a filha volte para casa", "Um passe para sair da quarentena", "Vender o terreno antes que afunde", "Que alguém escute de verdade"],
    secrets: ["Aluga o quarto dos fundos para a ADB", "Viu o corpo antes da polícia", "Esconde um parente doente", "Assinou um papel que não leu"],
    hp: 7, defense: 7, attack: 0, mental: 2, attacks: [FISTS],
  },
  Capanga: {
    jobs: ["Cobrador|Cobradora do cais", "Segurança particular", "Ex-lutador|Ex-lutadora de silat", "Motorista de fuga"],
    wants: ["Quitar a dívida do irmão", "Subir na quadrilha", "Sobreviver a esta semana", "Respeito, nem que seja por medo"],
    secrets: ["Já foi informante", "Tem medo de sangue", "Deixou alguém fugir e mentiu", "Não sabe quem paga o chefe"],
    hp: 11, defense: 9, attack: 2, mental: 2, attacks: [{ name: "Facão", dice: 1, damage: "1d8", range: 1, effect: "bleeding" }, FISTS],
  },
  Policial: {
    jobs: ["Investigador cansado|Investigadora cansada", "Guarda de trânsito", "Inspetor|Inspetora do porto", "Escrivão|Escrivã"],
    wants: ["Encerrar o caso rápido", "Provar que o parceiro é inocente", "Uma transferência para Bali", "Prender um peixe grande"],
    secrets: ["Recebe da ADB todo mês", "Perdeu a prova principal", "Investiga um caso proibido por conta própria", "Reconheceu a vítima"],
    hp: 11, defense: 9, attack: 2, mental: 3, attacks: [PISTOL, { name: "Cassetete", dice: 1, damage: "1d6", range: 1, effect: "stunned" }],
  },
  "Executivo estrangeiro": {
    jobs: ["Diretor|Diretora regional", "Advogado|Advogada da ADB", "Consultor|Consultora de crise", "Chefe de segurança"],
    wants: ["Enterrar o relatório", "Sair do país antes que fechem o porto", "Comprar o silêncio de alguém", "Descobrir quem vazou os telegramas"],
    secrets: ["Tem medo do próprio chefe", "Copiou os arquivos para se proteger", "Nunca aprovou o projeto", "Está doente e esconde da ADB"],
    hp: 8, defense: 8, attack: 1, mental: 4, attacks: [{ name: "Ameaça velada", dice: 1, damage: "1d6", range: 4, effect: "fear" }, PISTOL],
  },
  Pesquisador: {
    jobs: ["Micologista", "Técnico|Técnica de laboratório", "Médico|Médica da empresa", "Estagiário|Estagiária que sabe demais"],
    wants: ["Publicar o que descobriu", "Destruir as amostras", "Só mais uma semana de teste", "Perdão"],
    secrets: ["Testou no próprio corpo", "Falsificou os resultados", "Sabe onde fica o segundo laboratório", "Roubou uma amostra viva"],
    hp: 7, defense: 8, attack: 1, mental: 4, attacks: [{ name: "Seringa com veneno", dice: 1, damage: "1d4", range: 1, effect: "poisoned" }],
  },
  "Vendedor de rua": {
    jobs: ["Vendedor|Vendedora de satay", "Vendedor|Vendedora de rádios usados", "Vendedor|Vendedora de jamu", "Cambista"],
    wants: ["Pagar o ponto este mês", "Proteger a filha", "Vender informação pelo preço certo", "Expulsar os capangas da rua"],
    secrets: ["Entrega recados entre os dois lados", "Guarda um pacote que não é seu", "Vende remédio falso", "Anota a placa de todo mundo"],
    hp: 8, defense: 8, attack: 1, mental: 3, attacks: [{ name: "Óleo quente", dice: 1, damage: "1d6", range: 2, effect: "burning" }, KNIFE],
  },
  "Soldado da quarentena": {
    jobs: ["Guarda do portão", "Cabo do bloqueio", "Enfermeiro|Enfermeira de campanha", "Motorista de caminhão militar"],
    wants: ["Cumprir o turno sem atirar", "Notícia da família do outro lado do cordão", "Uma ordem que faça sentido", "Trocar de posto antes da chuva"],
    secrets: ["Vende passes falsos", "Já deixou um infectado passar", "Viu o que há nos caminhões", "Recebeu ordem de queimar o quarteirão"],
    hp: 12, defense: 9, attack: 2, mental: 2, attacks: [{ name: "Fuzil de serviço", dice: 1, damage: "1d8", range: 10 }, { name: "Coronhada", dice: 1, damage: "1d6", range: 1, effect: "stunned" }],
  },
  "Agente infiltrado": {
    jobs: ["Adido|Adida cultural", "Representante comercial", "Tradutor|Tradutora da embaixada", "Hóspede sem profissão"],
    wants: ["Uma amostra viva", "O nome de quem fala com o outro lado", "Uma saída limpa", "Provar que a doença é arma"],
    secrets: ["Trabalha para os dois lados", "O contato já morreu", "Carrega uma cápsula para não ser pego", "Conhece o paciente 002"],
    hp: 10, defense: 10, attack: 2, mental: 5, attacks: [{ name: "Pistola com silenciador", dice: 1, damage: "1d8", range: 6 }, KNIFE],
  },
  "Conectado ao fungo": {
    jobs: ["Telefonista sem telefone", "Médium|Médium da feira", "Músico|Musicista de rua", "Estudante de rádio"],
    wants: ["Um minuto de silêncio na cabeça", "Convencer os céticos", "Achar de quem é a voz nova", "Desligar-se da rede"],
    secrets: ["Ouve quem está longe demais", "Não sonha mais os próprios sonhos", "Alguém fala pela sua boca à noite", "A rede sabe onde o grupo está"],
    hp: 8, defense: 8, attack: 1, mental: 5, attacks: [{ name: "Zumbido partilhado", dice: 1, damage: "1d6", range: 6, effect: "fear" }, FISTS],
  },
  Jornalista: {
    jobs: ["Repórter do Harian Nusantara", "Fotógrafo|Fotógrafa freelancer", "Radialista da madrugada", "Editor falido|Editora falida"],
    wants: ["A foto que ninguém tem", "Um nome para a manchete", "Terminar o que o colega começou", "Sair do país com a matéria"],
    secrets: ["Aceitou dinheiro para calar", "Sua fonte já morreu", "Inventou parte da última matéria", "Sabe que alguém segue seus passos"],
    hp: 8, defense: 8, attack: 0, mental: 3, attacks: [{ name: "Golpe de câmera", dice: 1, damage: "1d4", range: 1 }],
  },
  "Líder religioso": {
    jobs: ["Guardião|Guardiã do templo", "Imame|Professora de religião do bairro", "Curandeiro|Curandeira", "Pregador|Pregadora de esquina"],
    wants: ["Impedir a escavação", "Manter a comunidade unida", "Que os mortos descansem", "Uma prova de que não enlouqueceu"],
    secrets: ["Perdeu a fé", "Conhece o símbolo e não contou", "Escondeu o corpo por respeito", "Ouve a mesma voz que as vítimas"],
    hp: 8, defense: 8, attack: 1, mental: 4, attacks: [{ name: "Praga sussurrada", dice: 1, damage: "1d6", range: 5, effect: "fear" }],
  },
};
export const ROLE_NAMES = Object.keys(NPC_ROLES);

export const THREATS = ["Frágil", "Comum", "Perigoso", "Letal"] as const;
export type Threat = (typeof THREATS)[number];

const LOCAL_FIRST = {
  m: ["Bagus", "Agung", "Raka", "Budi", "Joko", "Eko", "Slamet", "Hendra", "Yusuf", "Made"],
  f: ["Dewi", "Sari", "Putri", "Wulan", "Ratna", "Indah", "Ayu", "Lestari", "Citra", "Siti"],
};
const LOCAL_LAST = ["Santoso", "Wijaya", "Pratama", "Hartono", "Siregar", "Kusuma", "Nasution", "Halim", "Saputra", "Gunawan", "Simanjuntak", "Hidayat"];
const FOREIGN_FIRST = {
  m: ["Richard", "Walter", "Scott", "Grant"],
  f: ["Diane", "Karen", "Meredith", "Allison"],
};
const FOREIGN_LAST = ["Hale", "Whitmore", "Kessler", "Brandt", "Coleman", "Prescott"];
const APPEARANCE = ["Dentes manchados de kretek", "Camisa de batik passada com cuidado demais", "Um olho que não acompanha o outro", "Unhas pretas de graxa e sorriso fácil", "Cicatriz de queimadura no pescoço", "Óculos presos com fita", "Sempre suado, mesmo debaixo do ventilador", "Sandália trocada: uma de cada par", "Relógio caro que não combina com a roupa", "Mancha de mofo na barra da calça"];
const TRAIT = ["Mente por reflexo, mesmo sem motivo", "Leal a quem pagar a próxima refeição", "Desconfia de qualquer uniforme", "Coleciona fofocas como moedas", "Ri quando está com medo", "Doce com crianças, cruel com adultos", "Não fica de costas para a porta", "Fala da mãe morta como se estivesse viva"];
const VOICE = ["Sussurra e olha para os lados", "Responde com outra pergunta", "Fala rápido e engole o fim das frases", "Formal demais para o lugar", "Longas pausas, como se escolhesse o preço", "Usa apelidos para todo mundo", "Repete a última palavra que ouviu", "Alto demais, para os vizinhos ouvirem"];

export type NpcField = "avatar" | "name" | "occupation" | "appearance" | "trait" | "voice" | "want" | "secret" | "stats";
export type NpcStats = { hp: number; defense: number; attack: number; mental: number };
export type Npc = {
  role: string;
  threat: Threat;
  /** Nome, ofício e retrato combinam entre si. */
  female: boolean;
  avatarUrl: string;
  name: string;
  occupation: string;
  appearance: string;
  trait: string;
  voice: string;
  want: string;
  secret: string;
  stats: NpcStats;
};

type Rnd = () => number;
/** "Dono|Dona de warung" vira "Dono de warung" ou "Dona de warung". */
export function jobTitle(job: string, female: boolean) {
  const [m, f] = job.split("|");
  if (!f) return job;
  if (female) return f;
  return m!.includes(" ") || !f.includes(" ") || m === "Imame" ? m! : `${m} ${f.split(" ").slice(1).join(" ")}`;
}
const pick = <T,>(arr: T[], rnd: Rnd): T => arr[Math.floor(rnd() * arr.length)] as T;
const roleOf = (npc: Npc) => NPC_ROLES[npc.role] ?? NPC_ROLES[ROLE_NAMES[0]!]!;

export function rollNpcField(field: NpcField, npc: Npc, rnd: Rnd = Math.random): Npc {
  const role = roleOf(npc);
  const foreign = npc.role === "Executivo estrangeiro";
  const g = npc.female ? "f" : "m";
  switch (field) {
    case "avatar":
      return { ...npc, avatarUrl: npcPortrait(npc.role, npc.female, rnd) };
    case "name":
      return { ...npc, name: foreign ? `${pick(FOREIGN_FIRST[g], rnd)} ${pick(FOREIGN_LAST, rnd)}` : `${pick(LOCAL_FIRST[g], rnd)} ${pick(LOCAL_LAST, rnd)}` };
    case "occupation":
      return { ...npc, occupation: jobTitle(pick(role.jobs, rnd), npc.female) };
    case "appearance":
      return { ...npc, appearance: pick(APPEARANCE, rnd) };
    case "trait":
      return { ...npc, trait: pick(TRAIT, rnd) };
    case "voice":
      return { ...npc, voice: pick(VOICE, rnd) };
    case "want":
      return { ...npc, want: pick(role.wants, rnd) };
    case "secret":
      return { ...npc, secret: pick(role.secrets, rnd) };
    case "stats": {
      const level = THREATS.indexOf(npc.threat);
      return {
        ...npc,
        stats: {
          hp: Math.max(1, role.hp + (level - 1) * 4 + Math.floor(rnd() * 3)),
          defense: role.defense + level - 1,
          attack: Math.max(0, role.attack + level - 1),
          // 1 no banco quer dizer "não definido".
          mental: Math.max(2, role.mental + level - 1),
        },
      };
    }
  }
}

export const NPC_FIELDS: NpcField[] = ["avatar", "name", "occupation", "appearance", "trait", "voice", "want", "secret", "stats"];

export function emptyNpc(role = ROLE_NAMES[0]!, threat: Threat = "Comum"): Npc {
  return { role, threat, female: false, avatarUrl: "", name: "", occupation: "", appearance: "", trait: "", voice: "", want: "", secret: "", stats: { hp: 8, defense: 8, attack: 0, mental: 2 } };
}

/** Sorteia tudo que não está travado. */
export function rollNpc(npc: Npc, locked: Set<NpcField>, rnd: Rnd = Math.random): Npc {
  const keep = (["avatar", "name", "occupation"] as const).some((f) => locked.has(f));
  const start = keep ? npc : { ...npc, female: rnd() < 0.5 };
  return NPC_FIELDS.reduce((acc, f) => (locked.has(f) ? acc : rollNpcField(f, acc, rnd)), start);
}

/** Outro papel troca só o que depende dele; o resto do NPC fica como está. */
export function changeRole(npc: Npc, role: string, locked: Set<NpcField>): Npc {
  const foreign = "Executivo estrangeiro";
  const fields: NpcField[] = ["avatar", "occupation", "want", "secret", "stats"];
  if ((npc.role === foreign) !== (role === foreign)) fields.push("name");
  return fields.reduce((n, f) => (locked.has(f) ? n : rollNpcField(f, n)), { ...npc, role });
}

/** NPC é um monstro salvo com a ficha de pessoa: a descrição tem o campo "Como fala". */
export const isNpc = (description: string) => /^\s*como fala\s*:/im.test(description);

/** O que só o mestre pode ler na descrição salva do NPC. */
export function publicDescription(text: string) {
  let hidden = false;
  // Ficha antiga começava com o papel ("Agente infiltrado: Tradutor"): para o jogador, só o ofício.
  const role = ROLE_NAMES.find((name) => text.startsWith(`${name}: `));
  return (role ? text.slice(role.length + 2) : text)
    .split("\n")
    .filter((line) => {
      // O segredo pode ter várias linhas: some tudo até o próximo campo conhecido.
      if (/^\s*(segredo|o que quer)\b/i.test(line)) hidden = true;
      else if (/^\s*(aparência|jeito|como fala)\s*:/i.test(line)) hidden = false;
      return !hidden;
    })
    .join("\n");
}

/** Ataques do papel, no formato que o combate já entende. */
export function npcAttacks(npc: Npc): string {
  const bonus = Math.max(0, THREATS.indexOf(npc.threat) - 1);
  return serializeMonsterAttacks(
    roleOf(npc).attacks.map((a, i) => ({
      id: `npc-atk-${i}`,
      ownerId: "",
      ownerType: "monster",
      name: a.name,
      skillKey: "attack_bonus",
      turnsCost: 1,
      diceCount: a.dice,
      description: "",
      status: "approved",
      createdAt: new Date().toISOString(),
      energyCost: 0,
      range: a.range,
      reach: a.range > 1 ? "distancia" : "corpo-a-corpo",
      resistanceType: a.effect === "fear" ? "Vontade" : "Defesa",
      damageType: a.effect === "fear" ? "Mental" : "Físico",
      durationRounds: 2,
      damageFormula: bonus ? `${a.damage}+${bonus}` : a.damage,
      handSlot: "none",
      effectCondition: a.effect ?? "none",
    })),
  );
}

/** Linha do bestiário para um NPC pronto. */
export const npcRow = (npc: Npc) => ({
  name: npc.name.trim(),
  avatar_url: npc.avatarUrl,
  description: `${npc.occupation}\nAparência: ${npc.appearance}\nJeito: ${npc.trait}\nComo fala: ${npc.voice}\nO que quer: ${npc.want}\nSegredo (mestre): ${npc.secret}\nPapel: ${npc.role}`,
  hp_max: Math.max(1, npc.stats.hp),
  defense: npc.stats.defense,
  attack_bonus: npc.stats.attack,
  // Mental 1 no banco quer dizer "não definido".
  intelecto: Math.max(2, npc.stats.mental),
  psique: Math.max(2, npc.stats.mental),
  attacks: npcAttacks(npc),
});

export const npcAttackNames = (npc: Npc) => roleOf(npc).attacks.map((a) => a.name);
