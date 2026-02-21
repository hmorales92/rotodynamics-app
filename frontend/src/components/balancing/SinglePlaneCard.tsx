import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import VectorInputRow from "./VectorInputRow";
import VectorResultRow from "./VectorResultRow";
import BalancePolarChart from "./BalancePolarChart";
import { calculateSinglePlane } from "../../lib/balancingEngine";
import { useUnitSystem } from "../../context/UnitSystemContext";
import type { PolarVector } from "../../types/balancing";

const UNITS = {
  english: { vib: "Mils,pp", radius: "Inches", weight: "Pounds", calWt: "Grams", force: "Pounds", sens: "Mils,pp/Gram" },
  metric: { vib: "µm,pp", radius: "mm", weight: "Kilograms", calWt: "Grams", force: "Kilograms", sens: "µm,pp/Gram" },
};

function parseVec(mag: string, angle: string): PolarVector | null {
  const m = parseFloat(mag);
  const a = parseFloat(angle);
  if (isNaN(m) || m < 0 || isNaN(a) || a < 0 || a >= 360) return null;
  return { magnitude: m, angle: a };
}

export default function SinglePlaneCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];

  const [speedRpm, setSpeedRpm] = useState("");
  const [radius, setRadius] = useState("");
  const [rotorWeight, setRotorWeight] = useState("");
  const [srMag, setSrMag] = useState("");
  const [srAng, setSrAng] = useState("");
  const [aMag, setAMag] = useState("");
  const [aAng, setAAng] = useState("");
  const [bMag, setBMag] = useState("");
  const [bAng, setBAng] = useState("");
  const [cwMag, setCwMag] = useState("");
  const [cwAng, setCwAng] = useState("");

  const result = useMemo(() => {
    const rpm = parseFloat(speedRpm);
    const r = parseFloat(radius);
    const rw = parseFloat(rotorWeight);
    const sr = parseVec(srMag, srAng);
    const a = parseVec(aMag, aAng);
    const b = parseVec(bMag, bAng);
    const cw = parseFloat(cwMag);
    const ca = parseFloat(cwAng);

    if (!rpm || rpm <= 0 || !r || r <= 0 || !rw || rw <= 0) return null;
    if (!sr || !a || !b || isNaN(cw) || isNaN(ca)) return null;

    return calculateSinglePlane(unitSystem, rpm, r, rw, sr, a, b, cw, ca);
  }, [unitSystem, speedRpm, radius, rotorWeight, srMag, srAng, aMag, aAng, bMag, bAng, cwMag, cwAng]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Machine Parameters</h3>
        <div className="space-y-2">
          <InputField label="Speed" unit="RPM" value={speedRpm} onChange={setSpeedRpm} min={0} />
          <InputField label="Radius" unit={units.radius} value={radius} onChange={setRadius} min={0} />
          <InputField label="Rotor Weight" unit={units.weight} value={rotorWeight} onChange={setRotorWeight} min={0} />
        </div>
      </div>

      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Vibration Data</h3>
        <div className="space-y-2">
          <VectorInputRow label="Slow Roll (E)" magValue={srMag} angleValue={srAng} onMagChange={setSrMag} onAngleChange={setSrAng} magUnit={units.vib} />
          <VectorInputRow label="Initial Vib (A)" magValue={aMag} angleValue={aAng} onMagChange={setAMag} onAngleChange={setAAng} magUnit={units.vib} />
          <VectorInputRow label="With Cal Wt (B)" magValue={bMag} angleValue={bAng} onMagChange={setBMag} onAngleChange={setBAng} magUnit={units.vib} />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
          <VectorInputRow label="Cal Weight (W)" magValue={cwMag} angleValue={cwAng} onMagChange={setCwMag} onAngleChange={setCwAng} magUnit={units.calWt} />
        </div>
      </div>

      {result && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Results</h3>
          <div className="space-y-2">
            <VectorResultRow label="Compensated A" vector={result.initial_compensated} magUnit={units.vib} formula="Ac = A - E" />
            <VectorResultRow label="Compensated B" vector={result.cal_compensated} magUnit={units.vib} formula="Bc = B - E" />
            <VectorResultRow label="Response (C)" vector={result.response} magUnit={units.vib} formula="C = B - A" />
            <VectorResultRow label="Sensitivity (S)" vector={result.sensitivity} magUnit={units.sens} formula="S = C / W" />
            <VectorResultRow label="Unbalance (U)" vector={result.unbalance} magUnit={units.calWt} formula="U = Ac / S" />
            <VectorResultRow label="Weight Add" vector={result.weight_add} magUnit={units.calWt} formula="Wa = U @ (angle+180)" />
          </div>
          <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 w-32">Force</label>
              <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">
                {result.force.toFixed(4)}
              </div>
              <span className="text-xs text-gray-500">{units.force}</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 w-32">Force Ratio</label>
              <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">
                {result.force_ratio.toFixed(4)}
              </div>
              <span className="text-xs text-gray-500">F/W</span>
            </div>
          </div>
        </div>
      )}

      {result && (
        <BalancePolarChart
          traces={[
            { name: "Initial (A)", vector: result.initial_compensated, color: "#3b82f6" },
            { name: "Response (C)", vector: result.response, color: "#22c55e" },
            { name: "Unbalance (U)", vector: result.unbalance, color: "#ef4444" },
            { name: "Weight Add", vector: result.weight_add, color: "#f97316" },
          ]}
        />
      )}
    </div>
  );
}
