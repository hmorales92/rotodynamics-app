import CouplingTorqueCard from "./CouplingTorqueCard";
import CouplingDrawCard from "./CouplingDrawCard";
import ThrustLoadingCard from "./ThrustLoadingCard";
import { usePersistentForm } from "../../hooks/usePersistentForm";
import { useT } from "../../context/language";

type Tab = "torque" | "draw" | "thrust";


export default function CouplingPage() {
  const tr = useT();
  const TABS: { id: Tab; label: string }[] = [
    { id: "torque", label: tr("Torque", "Torque") },
    { id: "draw", label: tr("Avance", "Draw") },
    { id: "thrust", label: tr("Carga de empuje", "Thrust Loading") },
  ];
  const { values, set } = usePersistentForm("coupling:tab", { tab: "torque" });
  const activeTab = (TABS.some((t) => t.id === values.tab) ? values.tab : "torque") as Tab;

  return (
    <div className="max-w-4xl mx-auto">
      <div role="tablist" className="flex flex-wrap gap-1 mb-6 bg-gray-200 rounded-lg p-1 w-fit print:hidden">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => set("tab")(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <h2 className="hidden print:block text-lg font-bold mb-2">{TABS.find((t) => t.id === activeTab)?.label}</h2>

      {activeTab === "torque" && <CouplingTorqueCard />}
      {activeTab === "draw" && <CouplingDrawCard />}
      {activeTab === "thrust" && <ThrustLoadingCard />}
    </div>
  );
}
