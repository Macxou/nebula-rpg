import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const serviceWorkerTemplate = `const BUILD_ASSETS = /*__BUILD_ASSETS__*/;
const CACHE_NAME = "nebula-shell-" + BUILD_ASSETS.join("|");
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg", "/apple-touch-icon.png", ...BUILD_ASSETS];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("nebula-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then(cache => cache.put("/index.html", copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/index.html")))
    );
    return;
  }

  if (request.destination === "script" || request.destination === "style" ||
      request.destination === "image" || request.destination === "font" ||
      url.pathname.startsWith("/assets/") || APP_SHELL.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) {
          void fetch(request)
            .then(response => {
              if (response.ok) {
                const copy = response.clone();
                return caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
              }
              return undefined;
            })
            .catch(() => undefined);
          return cached;
        }
        return fetch(request).then(response => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});
`;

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
