import { expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { isEmptyDocument, safeLink } from "@/lib/documents";

it("só aceita link de site", () => {
  expect(safeLink(" https://exemplo.com/a.pdf ")).toBe("https://exemplo.com/a.pdf");
  expect(safeLink("javascript:alert(1)")).toBeNull();
  expect(safeLink("data:text/html,oi")).toBeNull();
  expect(safeLink("arquivo.pdf")).toBeNull();
  expect(safeLink("")).toBeNull();
});

it("arquivo só com espaços é vazio", () => {
  expect(isEmptyDocument({ body: "  ", image_url: "", link: "" })).toBe(true);
  expect(isEmptyDocument({ body: "", image_url: "x", link: "" })).toBe(false);
});
