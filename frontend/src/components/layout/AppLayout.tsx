import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";

const PAGE_TITLES: Record<string, string> = {
  "/vibration-vector": "Vibration Vector Conversion",
  "/balancing": "Balancing 1 to 3 Planes",
  "/coupling": "Coupling Draw-Torque & Thrust Load",
};

export default function AppLayout() {
  const { pathname } = useLocation();
  const title = PAGE_TITLES[pathname] ?? "Rotodynamics";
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
          Calculations run in your browser. Inputs are saved on this computer only.
        </footer>
      </div>
    </div>
  );
}
