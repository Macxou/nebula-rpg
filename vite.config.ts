import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const serviceWorkerTemplate = "const CACHE_NAME = \"nebula-shell-v2\";\nconst BUILD_ASSETS = /*__BUILD_ASSETS__*/;\nconst APP_SHELL = [\"/\", \"/index.html\", \"/manifest.webmanifest\", \"/icon.svg\", \"/apple-touch-icon.png\", ...BUILD_ASSETS];\n\nself.addEventListener(\"install\", event => {\n  event.waitUntil(\n    caches.open(CACHE_NAME)\n      .then(cache => cache.addAll(APP_SHELL))\n      .then(() => self.skipWaiting())\n  );\n});\n\nself.addEventListener(\"activate\", event => {\n  event.waitUntil(\n    caches.keys()\n      .then(keys => Promise.all(keys.filter(key => key.startsWith(\"nebula-\") && key !== CACHE_NAME).map(key => caches.delete(key))))\n      .then(() => self.clients.claim())\n  );\n});\n\nself.addEventListener(\"fetch\", event => {\n  const request = event.request;\n  if (request.method !== \"GET\") return;\n  const url = new URL(request.url);\n  if (url.origin !== self.location.origin) return;\n\n  if (request.mode === \"navigate\") {\n    event.respondWith(\n      fetch(request)\n        .then(response => {\n          if (response.ok) {\n            const copy = response.clone();\n            void caches.open(CACHE_NAME).then(cache => cache.put(\"/index.html\", copy));\n          }\n          return response;\n        })\n        .catch(async () => (await caches.match(request)) || (await caches.match(\"/index.html\")))\n    );\n    return;\n  }\n\n  if (request.destination === \"script\" || request.destination === \"style\" ||\n      request.destination === \"image\" || request.destination === \"font\" ||\n      url.pathname.startsWith(\"/assets/\") || APP_SHELL.includes(url.pathname)) {\n    event.respondWith(\n      caches.match(request).then(cached => {\n        if (cached) {\n          void fetch(request)\n            .then(response => {\n              if (response.ok) {\n                const copy = response.clone();\n                return caches.open(CACHE_NAME).then(cache => cache.put(request, copy));\n              }\n              return undefined;\n            })\n            .catch(() => undefined);\n          return cached;\n        }\n        return fetch(request).then(response => {\n          if (response.ok) {\n            const copy = response.clone();\n            void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));\n          }\n          return response;\n        });\n      })\n    );\n  }\n});\n";

function pwaServiceWorker(): Plugin {
  return {
    name: "nebula-pwa-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter(fileName => fileName.endsWith(".js") || fileName.endsWith(".css"))
        .map(fileName => "/" + fileName);
      const source = serviceWorkerTemplate.replace("/*__BUILD_ASSETS__*/", JSON.stringify(assets));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    }
  };
}

export default defineConfig({
  plugins: [react(), pwaServiceWorker()],
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" }
});
