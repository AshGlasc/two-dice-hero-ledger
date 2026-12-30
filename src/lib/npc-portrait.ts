// Retratos dos NPCs: desenho próprio montado por sorteio, sem depender de outro site.
const SKIN = ["#c68e63", "#b0764b", "#9a623c", "#d6a67c", "#8a5632"];
const PALE = ["#e2bd9d", "#d9ab88"];
const HAIR = ["#16130f", "#241a14", "#33241a", "#5b5650", "#8d8a84"];
const CLOTH = ["#47736f", "#7b3b3b", "#4d6f91", "#b5842f", "#3c4a3d", "#5c4a6b", "#8a5d36"];
const WALL = ["#26393d", "#3a3328", "#2d3547", "#3d2c2c"];

const pick = <T,>(list: T[], rnd: () => number) => list[Math.floor(rnd() * list.length)] as T;

const HAIRSTYLES: ((h: string) => string)[] = [
  (h) => `<path d="M22 29Q17 6 37 7Q56 7 50 29Q48 18 38 17Q26 17 22 29Z" fill="${h}"/>`,
  (h) => `<path d="M21 26Q20 8 36 8Q53 8 51 26L48 19Q36 12 24 19Z" fill="${h}"/>`,
  (h) => `<path d="M20 48Q14 8 36 7Q58 8 52 48L47 48Q50 20 38 17Q24 18 25 48Z" fill="${h}"/>`,
  (h) => `<path d="M22 28Q19 8 36 8Q54 8 50 28Q44 14 30 19Z" fill="${h}"/><circle cx="36" cy="6" r="6" fill="${h}"/>`,
  (h) => `<path d="M23 24Q24 16 28 17M44 17Q49 16 49 24" fill="none" stroke="${h}" stroke-width="3"/>`,
];

/** Retrato em SVG pronto para usar como imagem. */
export function npcPortrait(role: string, female = false, rnd: () => number = Math.random): string {
  const skin = pick(role === "Executivo estrangeiro" ? PALE : SKIN, rnd);
  const hair = pick(HAIR, rnd);
  const cloth =
    role === "Executivo estrangeiro" ? "#2b3440" : role === "Policial" || role === "Soldado da quarentena" ? "#5b5a3c" : role === "Pesquisador" ? "#e2e8e5" : pick(CLOTH, rnd);
  const suit = role === "Executivo estrangeiro";
  const cover = rnd();
  const head =
    role === "Policial" || role === "Soldado da quarentena"
      ? '<path d="M20 21Q22 7 36 7Q50 7 52 21Z" fill="#45442d"/><path d="M19 21H53L50 25H22Z" fill="#23231a"/><circle cx="36" cy="14" r="2.5" fill="#f0c04a"/>'
      : !suit && !female && cover < 0.3
        ? '<path d="M24 19L26 8H46L48 19Z" fill="#171b1c"/>' // peci
        : !suit && female && cover < 0.45
          ? `<path d="M36 5Q16 6 18 34Q14 52 24 56H48Q58 52 54 34Q56 6 36 5ZM36 13Q48 13 48 28Q48 43 36 45Q24 43 24 28Q24 13 36 13Z" fill="${pick(CLOTH, rnd)}" fill-rule="evenodd"/>` // hijab
          : pick(female ? HAIRSTYLES.slice(2, 4) : [HAIRSTYLES[0]!, HAIRSTYLES[1]!, HAIRSTYLES[4]!], rnd)(hair);
  const face = [
    rnd() < 0.3 ? '<path d="M25 28H34V33H25ZM38 28H47V33H38ZM34 30H38" fill="none" stroke="#17150c" stroke-width="1.6"/>' : "",
    !female && rnd() < 0.3 ? `<path d="M26 36Q28 46 36 46Q44 46 46 36Q42 41 36 40Q30 41 26 36Z" fill="${hair}"/>` : "",
    rnd() < 0.15 ? '<path d="M43 24L47 36" stroke="#7a3d2e" stroke-width="1.6"/>' : "",
  ].join("");
  const mouth = pick(["M32 38H40", "M32 39Q36 36 40 39", "M32 37Q36 40 40 37", "M32 38L40 36"], rnd);
  const brow = pick(["M28 26H33M39 26H44", "M28 25L33 27M39 27L44 25", "M28 27L33 25M39 25L44 27"], rnd);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" fill="${pick(WALL, rnd)}"/><path d="M5 72Q7 51 28 48H44Q65 51 67 72Z" fill="${cloth}"/>${suit ? '<path d="M29 48L36 62L43 48Z" fill="#e9ece9"/><path d="M34 52H38L39 66L36 70L33 66Z" fill="#8f2f2a"/>' : ""}<rect x="30" y="38" width="12" height="15" fill="${skin}"/><ellipse cx="36" cy="29" rx="13" ry="16" fill="${skin}"/><path d="M29 30H33M39 30H43" stroke="#17150c" stroke-width="2.4"/><path d="${brow}M36 30L35 35H37" fill="none" stroke="#4a2c1c" stroke-width="1.5"/><path d="${mouth}" fill="none" stroke="#7a3d2e" stroke-width="2"/>${face}${head}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
