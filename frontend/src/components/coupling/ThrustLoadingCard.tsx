import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import Notice from "../common/Notice";
import { calculateThrustLoading } from "../../lib/couplingEngine";
import { useUnitSystem } from "../../context/unitSystem";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";

const UNITS = {
  english: { length: "Inches", pressure: "Psi", area: "in²", force: "Pounds" },
  metric: { length: "mm", pressure: "Bar", area: "mm²", force: "kgf" },
};

// Example values; the metric set is the English one converted (8 in OD, 200 psi…)
const DEFAULTS = {
  english: { od: "8", id: "6", pads: "12", arc: "1.75", ram: "1.5", loading: "200" },
  metric: { od: "203.2", id: "152.4", pads: "12", arc: "44.45", ram: "38.1", loading: "13.79" },
};
const EMPTY = { od: "", id: "", pads: "", arc: "", ram: "", loading: "" };

export default function ThrustLoadingCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];
  const form = usePersistentForm(`coupling:thrust:${unitSystem}`, DEFAULTS[unitSystem]);
  const v = form.values;

  const od = num(v.od);
  const id = num(v.id);
  const pads = num(v.pads);
  const arc = num(v.arc);
  const ram = num(v.ram);
  const loading = num(v.loading);

  const idError = od > 0 && id > 0 && id >= od ? "Bearing ID must be smaller than the OD" : null;
  const padsError = v.pads.trim() !== "" && !(Number.isInteger(pads) && pads >= 1) ? "Whole number ≥ 1" : null;
  const ok = [od, id, arc, ram, loading].every((x) => x > 0) && Number.isInteger(pads) && pads >= 1 && !idError;
  const result = ok ? calculateThrustLoading(unitSystem, od, id, pads, arc, ram, loading) : null;

  return (
    <div className="space-y-4">
      <Card title="Bearing Parameters">
        <div className="flex flex-wrap justify-between gap-3">
          <div className="space-y-2">
            <InputField label="Bearing OD" unit={units.length} value={v.od} onChange={form.set("od")} min={0} />
            <InputField label="Bearing ID" unit={units.length} value={v.id} onChange={form.set("id")} min={0} error={idError} />
            <InputField label="No. of Pads" unit="—" value={v.pads} onChange={form.set("pads")} min={1} step="1" error={padsError} />
            <InputField label="Pad Arc Length" unit={units.length} value={v.arc} onChange={form.set("arc")} min={0} />
            <InputField label="Ram Diameter" unit={units.length} value={v.ram} onChange={form.set("ram")} min={0} />
            <InputField label="Pad Loading" unit={units.pressure} value={v.loading} onChange={form.set("loading")} min={0} />
          </div>
          <FormActions onExample={() => form.reset(DEFAULTS[unitSystem])} onClear={() => form.reset(EMPTY)} />
        </div>
      </Card>

      {result && (
        <Card title="Results">
          <div className="space-y-2">
            <ResultField label="Circumference" unit={units.length} value={result.circumference} formula="π × OD" />
            <ResultField label="Total Pad Len." unit={units.length} value={result.total_pad_length} formula="Pads × Arc" />
            <ResultField label="Pad Fill Ratio" unit="—" value={result.pad_fill_ratio} formula="Pad Len / Circ" />

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 w-28 shrink-0">Pad Fill</span>
              <output
                className={`w-32 rounded border px-3 py-1.5 text-sm text-right font-mono ${
                  result.pad_fill_valid ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"
                }`}
              >
                {result.pad_fill_valid ? "OK" : "INVALID"}
              </output>
              <span className="text-xs text-gray-500 w-16">{"< 90%"}</span>
            </div>
            {!result.pad_fill_valid && (
              <Notice tone="error">
                The pads cover 90% or more of the circumference (pads × arc length), so the pad area, load and jack
                pressure are not calculated. Check the number of pads and the arc length.
              </Notice>
            )}

            <ResultField label="Bearing Area" unit={units.area} value={result.bearing_area} formula="π(OD² − ID²)/4" />
            <ResultField label="Pad Area" unit={units.area} value={result.pad_area} formula="Bear. Area × Fill" />
            <ResultField label="Axial Load" unit={units.force} value={result.axial_load} formula="Loading × Pad Area" />
            <ResultField label="Ram Area" unit={units.area} value={result.ram_area} formula="π × D² / 4" />
            <ResultField label="Jack Pressure" unit={units.pressure} value={result.jack_pressure} formula="Axial Load / Ram Area" />
          </div>
        </Card>
      )}
    </div>
  );
}
