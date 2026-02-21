import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import { calculateCouplingDraw } from "../../lib/couplingEngine";
import { useUnitSystem } from "../../context/UnitSystemContext";
import type { TaperEntry, InterferenceEntry } from "../../types/coupling";

const COMMON_TAPERS: TaperEntry[] = [
  { name: "API-671, Dresser-Rand", desc: "1/2 Inch/Foot", value: 0.0417 },
  { name: "European, GHH (1:20)", desc: "0.6 Inches/Foot", value: 0.05 },
  { name: "Carrier, Allis Chalmers", desc: "5/8 Inch/Foot", value: 0.0521 },
  { name: "Elliott, Allis Chalmers, NEMA", desc: "3/4 Inch/Foot", value: 0.0625 },
  { name: "Various", desc: "1.25 Inches/Foot", value: 0.1042 },
  { name: "Various", desc: "1.50 Inches/Foot", value: 0.125 },
  { name: "1 deg Included Angle", desc: "0.2095 Inches/Foot", value: 0.01746 },
  { name: "2 deg Included Angle", desc: "0.419 Inches/Foot", value: 0.03492 },
];

const INTERFERENCE_RATIOS: InterferenceEntry[] = [
  { desc: "Minimum (Two Keys)", value: 0.001 },
  { desc: "Average Mechanical (One Key)", value: 0.0015 },
  { desc: "Typical Hydraulic (No Key)", value: 0.002 },
  { desc: "Maximum", value: 0.0025 },
];

const UNITS = {
  english: { length: "Inches", taper: "in/in" },
  metric: { length: "mm", taper: "mm/mm" },
};

export default function CouplingDrawCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];

  // Taper calculation (optional)
  const [leTaper, setLeTaper] = useState("");
  const [seDiam, setSeDiam] = useState("");
  const [taperLen, setTaperLen] = useState("");

  // Draw calculation
  const [leDiam, setLeDiam] = useState("3");
  const [taper, setTaper] = useState("0.0417");
  const [intRatio, setIntRatio] = useState("0.002");

  const result = useMemo(() => {
    const le = parseFloat(leDiam);
    const t = parseFloat(taper);
    const ir = parseFloat(intRatio);
    if (isNaN(le) || le <= 0 || isNaN(t) || t <= 0 || isNaN(ir) || ir <= 0) return null;

    const leT = parseFloat(leTaper);
    const se = parseFloat(seDiam);
    const tl = parseFloat(taperLen);
    const hasOptional = !isNaN(leT) && leT > 0 && !isNaN(se) && se > 0 && !isNaN(tl) && tl > 0;

    return calculateCouplingDraw(
      unitSystem, le, t, ir,
      hasOptional ? leT : undefined,
      hasOptional ? se : undefined,
      hasOptional ? tl : undefined,
    );
  }, [unitSystem, leDiam, taper, intRatio, leTaper, seDiam, taperLen]);

  return (
    <div className="space-y-4">
      {/* Reference tables */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-3">Common Tapers</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="py-1 pr-3 font-medium text-gray-600">Manufacturer</th>
              <th className="py-1 pr-3 font-medium text-gray-600">Taper</th>
              <th className="py-1 font-medium text-gray-600 text-right">in/in</th>
            </tr>
          </thead>
          <tbody>
            {COMMON_TAPERS.map((t, i) => (
              <tr
                key={i}
                className="border-b border-gray-100 cursor-pointer hover:bg-gray-100"
                onClick={() => setTaper(String(t.value))}
              >
                <td className="py-1 pr-3 text-gray-700">{t.name}</td>
                <td className="py-1 pr-3 text-gray-500">{t.desc}</td>
                <td className="py-1 text-right font-mono text-gray-800">{t.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-3">Interference Ratios</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="py-1 pr-3 font-medium text-gray-600">Type</th>
              <th className="py-1 font-medium text-gray-600 text-right">Ratio (in/in)</th>
            </tr>
          </thead>
          <tbody>
            {INTERFERENCE_RATIOS.map((r, i) => (
              <tr
                key={i}
                className="border-b border-gray-100 cursor-pointer hover:bg-gray-100"
                onClick={() => setIntRatio(String(r.value))}
              >
                <td className="py-1 pr-3 text-gray-700">{r.desc}</td>
                <td className="py-1 text-right font-mono text-gray-800">{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Optional taper calculation */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Taper Calculation (Optional)</h3>
        <div className="space-y-2">
          <InputField label="Large End Dia." unit={units.length} value={leTaper} onChange={setLeTaper} min={0} />
          <InputField label="Small End Dia." unit={units.length} value={seDiam} onChange={setSeDiam} min={0} />
          <InputField label="Taper Length" unit={units.length} value={taperLen} onChange={setTaperLen} min={0} />
        </div>
        {result?.calculated_taper !== null && result?.calculated_taper !== undefined && (
          <div className="mt-3 pt-3 border-t border-gray-200">
            <ResultField label="Calc. Taper" unit={units.taper} value={result.calculated_taper} formula="(LE - SE) / Length" />
          </div>
        )}
      </div>

      {/* Draw calculation */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Draw Calculation</h3>
        <div className="space-y-2">
          <InputField label="Large End Dia." unit={units.length} value={leDiam} onChange={setLeDiam} min={0} />
          <InputField label="Taper" unit={units.taper} value={taper} onChange={setTaper} min={0} />
          <InputField label="Interf. Ratio" unit="in/in" value={intRatio} onChange={setIntRatio} min={0} />
        </div>
      </div>

      {result && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Results</h3>
          <div className="space-y-2">
            <ResultField label="Interf. Fit" unit={units.length} value={result.interference_fit} formula="LE × Ratio" />
            <ResultField label="Interf. Fit" unit="Mils" value={result.interference_fit_mils} />
            <ResultField label="Coupling Draw" unit={units.length} value={result.coupling_draw} formula="Fit / Taper" />
            <ResultField label="Coupling Draw" unit="Mils" value={result.coupling_draw_mils} />
          </div>
        </div>
      )}
    </div>
  );
}
