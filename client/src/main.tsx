import "@repmetrics/shared/browser-validation";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppRoutes } from "./routes.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("RepMetrics requires a root element.");

createRoot(root).render(
  <StrictMode>
    <AppRoutes />
  </StrictMode>,
);
