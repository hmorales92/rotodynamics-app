import SinglePlaneCard from "./SinglePlaneCard";
import MultiPlaneCard from "./MultiPlaneCard";
import SplitWeightCard from "./SplitWeightCard";
import InfluenceCard from "./InfluenceCard";
import ToleranceCard from "./ToleranceCard";
import { usePersistentForm } from "../../hooks/usePersistentForm";
import { useT } from "../../context/language";

type Tab = "1-plane" | "2-plane" | "3-plane" | "influence" | "tolerance" | "split";

export default function BalancingPage() {
  const t = useT();
  const tabs: { id: Tab; label: string }[] = [
    { id: "1-plane", label: t("1 plano", "1-Plane") },
    { id: "2-plane", label: t("2 planos", "2-Plane") },
    { id: "3-plane", label: t("3 planos", "3-Plane") },
    { id: "influence", label: t("N planos × M puntos", "N planes × M points") },
    { id: "tolerance", label: t("Tolerancia y peso de prueba", "Tolerance & trial weight") },
    { id: "split", label: t("Repartir peso", "Split Weight") },
  ];
  const { values, set } = usePersistentForm("balancing:tab", { tab: "1-plane" });
  const activeTab = (tabs.some((x) => x.id === values.tab) ? values.tab : "1-plane") as Tab;

  return (
    <div className="max-w-4xl mx-auto">
      <div role="tablist" className="flex flex-wrap gap-1 mb-6 bg-gray-200 rounded-lg p-1 w-fit print:hidden">
        {tabs.map((tab) => (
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
      <h2 className="hidden print:block text-lg font-bold mb-2">{tabs.find((x) => x.id === activeTab)?.label}</h2>

      {activeTab === "1-plane" && <SinglePlaneCard />}
      {activeTab === "2-plane" && <MultiPlaneCard key="2" planes={2} />}
      {activeTab === "3-plane" && <MultiPlaneCard key="3" planes={3} />}
      {activeTab === "influence" && <InfluenceCard />}
      {activeTab === "tolerance" && <ToleranceCard />}
      {activeTab === "split" && <SplitWeightCard />}
    </div>
  );
}
