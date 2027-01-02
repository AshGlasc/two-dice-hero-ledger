import { describe, expect, it } from "vitest";

import { parseSceneCard } from "./scene-card";

describe("parseSceneCard", () => {
  it("reads a card and drops what is not one", () => {
    expect(parseSceneCard({ id: "a", name: "Bar", text: " Chove. ", image: "map" })).toEqual({
      id: "a",
      name: "Bar",
      text: "Chove.",
      image: "map",
    });
    expect(parseSceneCard({ id: "a", name: "Bar" })).toMatchObject({ text: "", image: "" });
    for (const raw of [undefined, null, [], {}, { id: "a" }, { name: "Bar" }])
      expect(parseSceneCard(raw)).toBeNull();
  });
});
