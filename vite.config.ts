import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function pwaServiceWorker(): Plugin {
  return {
    name: "nebula-pwa-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter(fileName => /\\.(js|css)$/.test(fileName))
        .map(fileName => "/" + fileName);
      const template = readFileSync(new URL("./src/sw-template.js", import.meta.url), "utf8");
      const source = template.replace("/*__BUILD_ASSETS__*/", JSON.stringify(assets));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    }
  };
}

export default defineConfig({
  plugins: [react(), pwaServiceWorker()],
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" }
});
