import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the clean NÉBULA foundation", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain("NÉBULA");
    expect(markup).toContain("Nouvelle base technique");
    expect(markup).toContain("Fondation initialisée");
  });
});
