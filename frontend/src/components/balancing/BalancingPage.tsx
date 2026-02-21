import { useState } from "react";
import SinglePlaneCard from "./SinglePlaneCard";
import TwoPlaneCard from "./TwoPlaneCard";
import ThreePlaneCard from "./ThreePlaneCard";

type Tab = "1-plane" | "2-plane" | "3-plane";

const TABS: { id: Tab; label: string }[] = [
  { id: "1-plane", label: "1-Plane" },
  { id: "2-plane", label: "2-Plane" },
  { id: "3-plane", label: "3-Plane" },
];

export default function BalancingPage() {
  const [activeTab, setActiveTab] = useState<Tab>("1-plane");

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
      {activeTab === "1-plane" && <SinglePlaneCard />}
      {activeTab === "2-plane" && <TwoPlaneCard />}
      {activeTab === "3-plane" && <ThreePlaneCard />}
    </div>
  );
}
