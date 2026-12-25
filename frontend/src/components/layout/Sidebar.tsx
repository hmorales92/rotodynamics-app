import { NavLink } from "react-router-dom";
import { useT } from "../../context/language";

interface SidebarProps {
  open: boolean;
  onNavigate: () => void;
}

export default function Sidebar({ open, onNavigate }: SidebarProps) {
  const t = useT();
  const modules = [
    { path: "/vibration-vector", label: t("Vectores de vibración", "Vibration Vector") },
    { path: "/balancing", label: t("Balanceo", "Balancing") },
    { path: "/coupling", label: t("Acople y empuje", "Coupling & Thrust") },
  ];
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 w-56 bg-slate-800 text-white flex flex-col transition-transform md:static md:translate-x-0 md:min-h-screen print:hidden ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="px-4 py-5 border-b border-slate-700">
        <h2 className="text-lg font-bold tracking-tight">Rotodynamics</h2>
        <p className="text-xs text-slate-400 mt-1">{t("Calculadora Wilpat", "Wilpat Calculator")}</p>
      </div>
      <nav className="flex-1 px-2 py-4 space-y-1">
        {modules.map((m) => (
          <NavLink
            key={m.path}
            to={m.path}
            onClick={onNavigate}
            className={({ isActive }) =>
              `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? "bg-slate-700 text-white" : "text-slate-300 hover:bg-slate-700 hover:text-white"
              }`
            }
          >
            {m.label}
          </NavLink>
        ))}
      </nav>
      <p className="px-4 py-3 text-[11px] text-slate-500">v{__APP_VERSION__}</p>
    </aside>
  );
}
