import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import { calculateCouplingDraw } from "../../lib/couplingEngine";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import { useUnitSystem } from "../../context/unitSystem";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";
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

const DEFAULTS = {
  english: { leDiam: "3", taper: "0.0417", intRatio: "0.002", leTaper: "", seDiam: "", taperLen: "" },
  metric: { leDiam: "76.2", taper: "0.0417", intRatio: "0.002", leTaper: "", seDiam: "", taperLen: "" },
};
const EMPTY = { leDiam: "", taper: "", intRatio: "", leTaper: "", seDiam: "", taperLen: "" };

export default function CouplingDrawCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];
  const form = usePersistentForm(`coupling:draw:${unitSystem}`, DEFAULTS[unitSystem]);
  const v = form.values;

  const le = num(v.leDiam);
  const t = num(v.taper);
  const ir = num(v.intRatio);
  const leT = num(v.leTaper);
  const se = num(v.seDiam);
  const tl = num(v.taperLen);
  const hasOptional = leT > 0 && se > 0 && tl > 0;
  const seError = leT > 0 && se > 0 && se >= leT ? "Small end must be smaller than the large end" : null;
  const result =
    le > 0 && t > 0 && ir > 0
      ? calculateCouplingDraw(
          unitSystem, le, t, ir,
          hasOptional ? leT : undefined,
          hasOptional ? se : undefined,
          hasOptional ? tl : undefined,
        )
      : null;
  const calcTaper = hasOptional ? (leT - se) / tl : null;

  const row = "border-b border-gray-100 cursor-pointer hover:bg-yellow-50";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Common Tapers">
          <p className="text-xs text-gray-500 mb-2 print:hidden">Click a row to use its taper.</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left">
                <th className="py-1 pr-3 font-medium text-gray-600">Manufacturer</th>
                <th className="py-1 pr-3 font-medium text-gray-600">Taper</th>
                <th className="py-1 font-medium text-gray-600 text-right">Ratio</th>
              </tr>
            </thead>
            <tbody>
              {COMMON_TAPERS.map((taper, i) => (
                <tr key={i} className={row} onClick={() => form.set("taper")(String(taper.value))}>
                  <td className="py-1 pr-3 text-gray-700">{taper.name}</td>
                  <td className="py-1 pr-3 text-gray-500">{taper.desc}</td>
                  <td className="py-1 text-right font-mono text-gray-800">{taper.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Interference Ratios">
          <p className="text-xs text-gray-500 mb-2 print:hidden">Click a row to use its ratio.</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left">
                <th className="py-1 pr-3 font-medium text-gray-600">Type</th>
                <th className="py-1 font-medium text-gray-600 text-right">Ratio</th>
              </tr>
            </thead>
            <tbody>
              {INTERFERENCE_RATIOS.map((r, i) => (
                <tr key={i} className={row} onClick={() => form.set("intRatio")(String(r.value))}>
                  <td className="py-1 pr-3 text-gray-700">{r.desc}</td>
                  <td className="py-1 text-right font-mono text-gray-800">{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="Taper Calculation (Optional)">
        <div className="space-y-2">
          <InputField label="Large End Dia." unit={units.length} value={v.leTaper} onChange={form.set("leTaper")} min={0} />
          <InputField label="Small End Dia." unit={units.length} value={v.seDiam} onChange={form.set("seDiam")} min={0} error={seError} />
          <InputField label="Taper Length" unit={units.length} value={v.taperLen} onChange={form.set("taperLen")} min={0} />
        </div>
        {calcTaper !== null && (
          <div className="mt-3 pt-3 border-t border-gray-200 flex flex-wrap items-center gap-3">
            <ResultField label="Calc. Taper" unit={units.taper} value={calcTaper} formula="(LE − SE) / Length" />
            {calcTaper > 0 && (
              <button
                type="button"
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 print:hidden"
                onClick={() => form.set("taper")(String(Math.round(calcTaper * 1e5) / 1e5))}
              >
                Use this taper
              </button>
            )}
          </div>
        )}
      </Card>

      <Card title="Draw Calculation">
        <div className="flex flex-wrap justify-between gap-3">
          <div className="space-y-2">
            <InputField label="Large End Dia." unit={units.length} value={v.leDiam} onChange={form.set("leDiam")} min={0} />
            <InputField label="Taper" unit={units.taper} value={v.taper} onChange={form.set("taper")} min={0} />
            <InputField label="Interf. Ratio" unit="—" value={v.intRatio} onChange={form.set("intRatio")} min={0} />
          </div>
          <FormActions onExample={() => form.reset(DEFAULTS[unitSystem])} onClear={() => form.reset(EMPTY)} />
        </div>
      </Card>

      {result && (
        <Card title="Results">
          <div className="space-y-2">
            <ResultField label="Interf. Fit" unit={units.length} value={result.interference_fit} formula="LE × Ratio" />
            <ResultField label="Interf. Fit" unit="Mils" value={result.interference_fit_mils} />
            <ResultField label="Coupling Draw" unit={units.length} value={result.coupling_draw} formula="Fit / Taper" />
            <ResultField label="Coupling Draw" unit="Mils" value={result.coupling_draw_mils} />
          </div>
        </Card>
      )}
    </div>
  );
}
