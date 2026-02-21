import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import { calculateThrustLoading } from "../../lib/couplingEngine";
import { useUnitSystem } from "../../context/UnitSystemContext";

const UNITS = {
  english: {
    diameter: "Inches",
    length: "Inches",
    loading: "Psi",
    pressure: "Psi",
    area: "in²",
    force: "Pounds",
  },
  metric: {
    diameter: "mm",
    length: "mm",
    loading: "Bar",
    pressure: "Bar",
    area: "mm²",
    force: "kgf",
  },
};

export default function ThrustLoadingCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];

  const [bearingOd, setBearingOd] = useState("8");
  const [bearingId, setBearingId] = useState("6");
  const [numPads, setNumPads] = useState("12");
  const [padArcLength, setPadArcLength] = useState("1.75");
  const [ramDiameter, setRamDiameter] = useState("1.5");
  const [desiredLoading, setDesiredLoading] = useState("200");

  const result = useMemo(() => {
    const od = parseFloat(bearingOd);
    const id = parseFloat(bearingId);
    const pads = parseInt(numPads, 10);
    const arc = parseFloat(padArcLength);
    const ram = parseFloat(ramDiameter);
    const loading = parseFloat(desiredLoading);

    if ([od, id, arc, ram, loading].some(isNaN) || isNaN(pads)) return null;
    if ([od, id, arc, ram, loading].some((v) => v <= 0) || pads <= 0) return null;

    return calculateThrustLoading(unitSystem, od, id, pads, arc, ram, loading);
  }, [unitSystem, bearingOd, bearingId, numPads, padArcLength, ramDiameter, desiredLoading]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Bearing Parameters</h3>
        <div className="space-y-2">
          <InputField label="Bearing OD" unit={units.diameter} value={bearingOd} onChange={setBearingOd} min={0} />
          <InputField label="Bearing ID" unit={units.diameter} value={bearingId} onChange={setBearingId} min={0} />
          <InputField label="No. of Pads" unit="—" value={numPads} onChange={setNumPads} min={1} step="1" />
          <InputField label="Pad Arc Length" unit={units.length} value={padArcLength} onChange={setPadArcLength} min={0} />
          <InputField label="Ram Diameter" unit={units.diameter} value={ramDiameter} onChange={setRamDiameter} min={0} />
          <InputField label="Pad Loading" unit={units.loading} value={desiredLoading} onChange={setDesiredLoading} min={0} />
        </div>
      </div>

      {result && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Results</h3>
          <div className="space-y-2">
            <ResultField label="Circumference" unit={units.diameter} value={result.circumference} formula="π × OD" />
            <ResultField label="Total Pad Len." unit={units.length} value={result.total_pad_length} formula="Pads × Arc" />
            <ResultField label="Pad Fill Ratio" unit="—" value={result.pad_fill_ratio} formula="Pad Len / Circ" />

            {/* Pad fill validity indicator */}
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 w-28 shrink-0">Pad Fill</label>
              <div className={`w-32 rounded border px-3 py-1.5 text-sm text-right font-mono ${
                result.pad_fill_valid
                  ? "border-green-300 bg-green-50 text-green-800"
                  : "border-red-300 bg-red-50 text-red-800"
              }`}>
                {result.pad_fill_valid ? "OK" : "INVALID"}
              </div>
              <span className="text-xs text-gray-500 w-16">{"< 90%"}</span>
            </div>

            <ResultField label="Bearing Area" unit={units.area} value={result.bearing_area} formula="π(OD²-ID²)/4" />
            <ResultField label="Pad Area" unit={units.area} value={result.pad_area} formula="Bear. Area × Fill" />
            <ResultField label="Axial Load" unit={units.force} value={result.axial_load} formula="Loading × Pad Area" />
            <ResultField label="Ram Area" unit={units.area} value={result.ram_area} formula="π×D²/4" />
            <ResultField label="Jack Pressure" unit={units.pressure} value={result.jack_pressure} formula="Axial Load / Ram Area" />
          </div>
        </div>
      )}
    </div>
  );
}
