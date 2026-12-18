import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the top-down exploration prototype and platform controls", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain("NÉBULA");
    expect(markup).toContain("Le village de Brumeterre");
    expect(markup).toContain("WASD");
    expect(markup).toContain("Joystick tactile");
  });
});
