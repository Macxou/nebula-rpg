import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the first playable NÉBULA encounter from the game engine", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain("NÉBULA");
    expect(markup).toContain("Sanctuaire oublié");
    expect(markup).toContain("Éclaireur du sanctuaire");
    expect(markup).toContain("Combat automatique");
    expect(markup).toContain("Vitalité");
  });
});
