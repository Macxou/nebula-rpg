import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the first playable NÉBULA encounter", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain("NÉBULA");
    expect(markup).toContain("Le sanctuaire englouti");
    expect(markup).toContain("Sentinelle de brume");
    expect(markup).toContain("Frappe arcanique");
    expect(markup).toContain("Attaquer");
  });
});
