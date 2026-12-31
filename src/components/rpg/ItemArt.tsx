import type { ReactNode } from "react";

import { itemShape, itemTint, type ItemArtInput, type ItemShape } from "@/lib/item-art";
import { cn } from "@/lib/utils";

// Desenhos num quadro de 48 × 48: o preenchimento é a cor do item, o traço é escuro.
const SHAPES: Record<ItemShape, ReactNode> = {
  knife: (
    <>
      <path d="M38 6 C40 18 34 28 24 32 L18 26 Z" />
      <path d="M14 26 L26 38 L22 40 L12 30 Z M15 33 L19 37 L11 44 L6 39 Z" />
    </>
  ),
  gun: <path d="M5 14 H42 V23 H27 L25 27 H21 L19 40 H9 L13 23 H5 Z M22 23 Q22 27 25 27" />,
  ammo: (
    <path d="M10 18 Q14 6 18 18 V40 H10 Z M20 18 Q24 6 28 18 V40 H20 Z M30 18 Q34 6 38 18 V40 H30 Z M10 34 H38" />
  ),
  bar: <path d="M36 6 Q44 8 42 18 L37 17 Q38 12 34 12 L14 42 L8 38 L30 8 Q33 5 36 6 Z" />,
  bow: (
    <>
      <path d="M12 6 Q40 24 12 42 L14 36 Q30 24 14 12 Z" />
      <path d="M13 8 V40 M8 24 H42 M36 19 L42 24 L36 29" fill="none" />
    </>
  ),
  vial: (
    <>
      <path d="M19 5 H29 V10 H27 V16 L32 22 V40 Q32 44 28 44 H20 Q16 44 16 40 V22 L21 16 V10 H19 Z" />
      <path d="M16 30 H32 M20 36 H23" fill="none" />
    </>
  ),
  bandage: (
    <>
      <path d="M8 30 L30 8 Q34 5 39 9 Q43 14 40 18 L18 40 Q14 43 9 39 Q5 34 8 30 Z" />
      <path d="M18 20 L28 30 M22 24 L26 20 M20 26 V26.5 M28 22 V22.5 M26 28 V28.5" fill="none" />
    </>
  ),
  pill: (
    <>
      <path d="M9 27 L27 9 Q33 4 39 9 Q44 15 39 21 L21 39 Q15 44 9 39 Q4 33 9 27 Z" />
      <path d="M18 18 L30 30" fill="none" />
    </>
  ),
  food: (
    <>
      <path d="M10 14 Q24 8 38 14 V38 Q24 44 10 38 Z" />
      <path d="M10 14 Q24 20 38 14 M10 24 Q24 30 38 24 M10 31 Q24 37 38 31" fill="none" />
    </>
  ),
  water: (
    <>
      <path d="M20 4 H28 V10 Q36 14 36 22 V40 Q36 44 32 44 H16 Q12 44 12 40 V22 Q12 14 20 10 Z" />
      <path d="M24 22 Q18 30 24 34 Q30 30 24 22 Z" fill="none" />
    </>
  ),
  key: (
    <path d="M16 12 A11 11 0 1 0 24 30 L27 27 L30 30 L34 26 L37 29 L43 23 L38 18 L30 22 A11 11 0 0 0 16 12 Z M14 21 a3 3 0 1 0 0.1 0" />
  ),
  paper: (
    <>
      <path d="M11 5 H30 L38 13 V43 H11 Z M30 5 V13 H38" />
      <path d="M17 20 H32 M17 26 H32 M17 32 H27" fill="none" />
    </>
  ),
  light: (
    <>
      <path d="M17 20 H31 V42 Q31 44 29 44 H19 Q17 44 17 42 Z M13 12 H35 L31 20 H17 Z" />
      <path d="M24 2 V8 M11 4 L15 9 M37 4 L33 9 M24 26 V32" fill="none" />
    </>
  ),
  armor: (
    <>
      <path d="M12 8 L19 5 Q24 12 29 5 L36 8 L42 18 L35 22 V43 H13 V22 L6 18 Z" />
      <path d="M24 13 V43 M17 28 H21 M27 28 H31" fill="none" />
    </>
  ),
  helmet: (
    <>
      <path d="M7 30 Q7 8 24 8 Q41 8 41 30 V36 H30 V28 H18 V36 H7 Z" />
      <path d="M13 24 H35" fill="none" />
    </>
  ),
  radio: (
    <>
      <path d="M12 16 H36 V44 H12 Z M16 4 H20 V16 H16 Z" />
      <path
        d="M17 22 H31 V29 H17 Z M18 35 H20 M23 35 H25 M28 35 H30 M18 40 H20 M23 40 H25 M28 40 H30"
        fill="none"
      />
    </>
  ),
  money: (
    <>
      <path d="M5 13 H43 V35 H5 Z" />
      <path d="M24 18 a6 6 0 1 0 0.1 0 M10 18 H12 M36 30 H38" fill="none" />
    </>
  ),
  rope: (
    <path
      d="M24 8 a16 12 0 1 0 0.1 0 M24 14 a10 7 0 1 0 0.1 0 M38 26 Q46 34 36 44"
      fill="none"
      strokeWidth="3.5"
      stroke="currentColor"
    />
  ),
  tool: (
    <path d="M30 6 Q40 3 43 11 L36 14 L34 20 L40 23 L45 18 Q45 30 32 28 L14 44 Q8 46 5 41 Q3 36 8 33 L24 18 Q23 9 30 6 Z" />
  ),
  part: (
    <>
      <path d="M24 6 L28 12 L36 11 L36 19 L42 24 L36 29 L36 37 L28 36 L24 42 L20 36 L12 37 L12 29 L6 24 L12 19 L12 11 L20 12 Z" />
      <path d="M24 18 a6 6 0 1 0 0.1 0" fill="none" />
    </>
  ),
  mushroom: (
    <>
      <path d="M6 24 Q8 6 24 6 Q40 6 42 24 Q24 30 6 24 Z M18 27 Q20 36 16 43 H32 Q28 36 30 27 Z" />
      <path d="M16 15 H17 M28 12 H29 M32 20 H33" fill="none" />
    </>
  ),
  box: (
    <>
      <path d="M7 15 L24 6 L41 15 V34 L24 43 L7 34 Z" />
      <path d="M7 15 L24 24 L41 15 M24 24 V43" fill="none" />
    </>
  ),
};

/** Desenho do item, usado quando o mestre ainda não pôs uma imagem. */
export function ItemArt({ item, className }: { item: ItemArtInput; className?: string }) {
  const tint = itemTint(item);
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-full", className)}
      style={{ color: tint }}
      fill="currentColor"
      stroke="#17110d"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {SHAPES[itemShape(item)]}
    </svg>
  );
}
