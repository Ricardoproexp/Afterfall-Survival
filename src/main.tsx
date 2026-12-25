import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { makePaperURL } from "./game/art/vehicles";

// UI paper stock is painted once at start-up (seamless 256px manila with fibres + stains)
try {
  const root = document.documentElement.style;
  root.setProperty("--paper-img", `url(${makePaperURL(256)})`);
  root.setProperty("--paper-size", "256px");
} catch {
  /* falls back to the CSS noise texture */
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
