import { useUnitSystem } from "../../context/unitSystem";

interface HeaderProps {
  title: string;
  onMenu: () => void;
}

export default function Header({ title, onMenu }: HeaderProps) {
  const { unitSystem, toggle } = useUnitSystem();

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 bg-white border-b border-gray-200 px-4 md:px-6 py-3 print:border-0 print:px-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenu}
          className="md:hidden rounded-md border border-gray-300 px-2 py-1 text-gray-700 print:hidden"
          aria-label="Open menu"
        >
          ☰
        </button>
        <h1 className="text-lg md:text-xl font-bold text-gray-800 truncate">{title}</h1>
        <span className="hidden print:inline text-sm text-gray-500">
          ({unitSystem === "english" ? "English units" : "Metric units"})
        </span>
      </div>
      <div className="flex items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
          title="Print this page or save it as PDF"
        >
          Print / PDF
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={`Unit system: ${unitSystem}. Click to switch.`}
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-4 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
        >
          <span className={unitSystem === "english" ? "font-bold text-blue-600" : "text-gray-400"}>English</span>
          <span className="text-gray-300">|</span>
          <span className={unitSystem === "metric" ? "font-bold text-blue-600" : "text-gray-400"}>Metric</span>
        </button>
      </div>
    </header>
  );
}
