import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the exploration-first alpha with platform controls and inventory navigation", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain("NÉBULA");
    expect(markup).toContain("Le village de Brumeterre");
    expect(markup).toContain("Porte des Marches");
    expect(markup).toContain("WASD");
    expect(markup).toContain("Joystick tactile");
    expect(markup).toContain("Inventaire");
    expect(markup).toContain("ALPHA JOUABLE");
    expect(markup).not.toContain("Combat automatique");
  });
});
