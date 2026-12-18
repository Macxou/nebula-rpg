import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { createRandomSeed } from "./infrastructure/random/createRandomSeed";
import "./styles.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(error => {
    console.error("NÉBULA service worker registration failed", error);
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><App seed={createRandomSeed()} /></React.StrictMode>
);