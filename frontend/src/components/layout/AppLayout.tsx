import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";

import { useT, type Translate } from "../../context/language";

function pageTitle(pathname: string, t: Translate): string {
  switch (pathname) {
    case "/vibration-vector":
      return t("Conversión de vectores de vibración", "Vibration Vector Conversion");
    case "/balancing":
      return t("Balanceo de 1 a N planos", "Balancing 1 to N Planes");
    case "/coupling":
      return t("Acople: avance, torque y carga de empuje", "Coupling Draw-Torque & Thrust Load");
    default:
      return "Rotodynamics";
  }
}

export default function AppLayout() {
  const { pathname } = useLocation();
  const t = useT();
  const title = pageTitle(pathname, t);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-gray-100 print:bg-white">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && (
        <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />
      )}
      <div className="flex-1 flex flex-col min-w-0">
        <Header title={title} onMenu={() => setMenuOpen((o) => !o)} />
        <main className="flex-1 p-4 md:p-6 overflow-auto print:p-0">
          <Outlet />
        </main>
        <footer className="px-6 py-3 text-xs text-gray-400 print:hidden">
          {t(
            "Los cálculos corren en tu navegador. Los datos se guardan solo en este computador.",
            "Calculations run in your browser. Inputs are saved on this computer only.",
          )}
        </footer>
      </div>
    </div>
  );
}
