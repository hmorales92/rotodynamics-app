import { HashRouter, MemoryRouter, Routes, Route, Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { UnitSystemProvider } from "./context/UnitSystemProvider";
import { LanguageProvider } from "./context/LanguageProvider";
import AppLayout from "./components/layout/AppLayout";
import VibrationVectorPage from "./components/vibration-vector/VibrationVectorPage";
import BalancingPage from "./components/balancing/BalancingPage";
import CouplingPage from "./components/coupling/CouplingPage";

/**
 * Hash URLs (#/balancing) work from a web server and from a file opened by
 * double-click. A few browsers block history updates on file:// pages; then
 * fall back to in-memory routing so the app still works (without page URLs).
 */
function historyWorks(): boolean {
  try {
    window.history.replaceState(window.history.state, "", window.location.href);
    return true;
  } catch {
    return false;
  }
}

const HISTORY_WORKS = historyWorks();

function Router({ children }: { children: ReactNode }) {
  if (HISTORY_WORKS) return <HashRouter>{children}</HashRouter>;
  const start = window.location.hash.replace(/^#/, "") || "/";
  return <MemoryRouter initialEntries={[start]}>{children}</MemoryRouter>;
}

export default function App() {
  return (
    <LanguageProvider>
    <UnitSystemProvider>
      <Router>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/vibration-vector" element={<VibrationVectorPage />} />
            <Route path="/balancing" element={<BalancingPage />} />
            <Route path="/coupling" element={<CouplingPage />} />
            <Route path="*" element={<Navigate to="/vibration-vector" replace />} />
          </Route>
        </Routes>
      </Router>
    </UnitSystemProvider>
    </LanguageProvider>
  );
}
