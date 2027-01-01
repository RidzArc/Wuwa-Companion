import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "@/app/App";
import { registerDesktopSyncHooks } from "@/services/desktopSyncHooks";
import "@/styles/base.css";

registerDesktopSyncHooks();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Failed to find root element");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
