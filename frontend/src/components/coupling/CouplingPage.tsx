import { useState } from "react";
import CouplingTorqueCard from "./CouplingTorqueCard";
import CouplingDrawCard from "./CouplingDrawCard";
import ThrustLoadingCard from "./ThrustLoadingCard";

type Tab = "torque" | "draw" | "thrust";

const TABS: { id: Tab; label: string }[] = [
  { id: "torque", label: "Torque" },
  { id: "draw", label: "Draw" },
  { id: "thrust", label: "Thrust Loading" },
];

export default function CouplingPage() {
  const [activeTab, setActiveTab] = useState<Tab>("torque");

  return (
    <div className="max-w-4xl mx-auto">
      {/* Tab bar */}
      <div className="flex gap-1 mb-6 bg-gray-200 rounded-lg p-1 w-fit">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active card */}
      {activeTab === "torque" && <CouplingTorqueCard />}
      {activeTab === "draw" && <CouplingDrawCard />}
      {activeTab === "thrust" && <ThrustLoadingCard />}
    </div>
  );
}
