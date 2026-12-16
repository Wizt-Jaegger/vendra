import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { registerSW } from "virtual:pwa-register";
import { setupHttpAuthInterceptor } from "./api/httpClient";
import { BrandingProvider } from "./context/BrandingContext";
import { DesktopProvider } from "./context/DesktopContext";
import { FeedbackProvider } from "./context/FeedbackContext";
import { LanguageProvider } from "./LanguageContext";
import App from "./App.jsx";
import "./theme/tokens.css";
import "./index.css";

setupHttpAuthInterceptor();

const isFileProtocol = typeof window !== "undefined" && window.location.protocol === "file:";
const ActiveRouter = isFileProtocol ? HashRouter : BrowserRouter;

if (!isFileProtocol && "serviceWorker" in navigator) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrandingProvider>
      <LanguageProvider>
        <FeedbackProvider>
          <ActiveRouter>
            <DesktopProvider>
              <App />
            </DesktopProvider>
          </ActiveRouter>
        </FeedbackProvider>
      </LanguageProvider>
    </BrandingProvider>
  </StrictMode>
);
