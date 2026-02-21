import { NavLink } from "react-router-dom";

const modules = [
  { path: "/vibration-vector", label: "Vibration Vector" },
  { path: "/balancing", label: "Balancing" },
  { path: "/coupling", label: "Coupling & Thrust" },
];

export default function Sidebar() {
  return (
    <aside className="w-56 bg-slate-800 text-white flex flex-col min-h-screen">
      <div className="px-4 py-5 border-b border-slate-700">
        <h2 className="text-lg font-bold tracking-tight">Rotodynamics</h2>
        <p className="text-xs text-slate-400 mt-1">Wilpat Calculator</p>
      </div>
      <nav className="flex-1 px-2 py-4 space-y-1">
        {modules.map((m) => (
          <NavLink
            key={m.path}
            to={m.path}
            className={({ isActive }) =>
              `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-slate-700 text-white"
                  : "text-slate-300 hover:bg-slate-700 hover:text-white"
              }`
            }
          >
            {m.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
