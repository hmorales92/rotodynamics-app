import { useUnitSystem } from "../../context/UnitSystemContext";

interface HeaderProps {
  title: string;
}

export default function Header({ title }: HeaderProps) {
  const { unitSystem, toggle } = useUnitSystem();

  return (
    <header className="flex items-center justify-between bg-white border-b border-gray-200 px-6 py-3">
      <h1 className="text-xl font-bold text-gray-800">{title}</h1>
      <button
        onClick={toggle}
        className="flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-4 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
      >
        <span className={unitSystem === "english" ? "font-bold text-blue-600" : "text-gray-400"}>
          English
        </span>
        <span className="text-gray-300">|</span>
        <span className={unitSystem === "metric" ? "font-bold text-blue-600" : "text-gray-400"}>
          Metric
        </span>
      </button>
    </header>
  );
}
