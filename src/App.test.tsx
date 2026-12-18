import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the automatic combat interface from the domain's initial state", () => {
    const markup = renderToStaticMarkup(<App />);
    expect(markup).toContain("NÉBULA");
    expect(markup).toContain("Sanctuaire oublié");
    expect(markup).toContain("Éclaireur du sanctuaire");
    expect(markup).toContain("COMBAT AUTOMATIQUE");
    expect(markup).toContain("Arcaniste");
    expect(markup).toContain("CRÉDITS");
    expect(markup).not.toContain("Attaquer");
  });
});
