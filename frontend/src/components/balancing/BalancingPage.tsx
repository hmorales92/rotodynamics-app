import SinglePlaneCard from "./SinglePlaneCard";
import MultiPlaneCard from "./MultiPlaneCard";
import SplitWeightCard from "./SplitWeightCard";
import { usePersistentForm } from "../../hooks/usePersistentForm";

type Tab = "1-plane" | "2-plane" | "3-plane" | "split";

const TABS: { id: Tab; label: string }[] = [
  { id: "1-plane", label: "1-Plane" },
  { id: "2-plane", label: "2-Plane" },
  { id: "3-plane", label: "3-Plane" },
  { id: "split", label: "Split Weight" },
];

export default function BalancingPage() {
  const { values, set } = usePersistentForm("balancing:tab", { tab: "1-plane" });
  const activeTab = (TABS.some((t) => t.id === values.tab) ? values.tab : "1-plane") as Tab;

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

      {activeTab === "1-plane" && <SinglePlaneCard />}
      {activeTab === "2-plane" && <MultiPlaneCard key="2" planes={2} />}
      {activeTab === "3-plane" && <MultiPlaneCard key="3" planes={3} />}
      {activeTab === "split" && <SplitWeightCard />}
    </div>
  );
}
