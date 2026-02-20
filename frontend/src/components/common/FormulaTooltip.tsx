import type { ReactNode } from "react";

interface FormulaTooltipProps {
  formula: string;
  children: ReactNode;
}

export default function FormulaTooltip({ formula, children }: FormulaTooltipProps) {
  return (
    <div className="relative group inline-block">
      {children}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-10">
        {formula}
      </div>
    </div>
  );
}
