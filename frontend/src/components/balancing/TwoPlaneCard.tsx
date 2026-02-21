import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import VectorInputRow from "./VectorInputRow";
import VectorResultRow from "./VectorResultRow";
import BalancePolarChart from "./BalancePolarChart";
import { calculateTwoPlane } from "../../lib/balancingEngine";
import { useUnitSystem } from "../../context/UnitSystemContext";
import type { PolarVector, Variant } from "../../types/balancing";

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

const VARIANT_LABELS: Record<Variant, string> = {
  A: "A \u2014 Each weight added/removed independently",
  B: "B \u2014 W1 added first, then W2 added (W1 remains)",
  C: "C \u2014 W2 added first, then W1 added (W2 remains)",
};

export default function TwoPlaneCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];
  const [variant, setVariant] = useState<Variant>("A");

  const [speedRpm, setSpeedRpm] = useState("");
  const [rP1, setRP1] = useState("");
  const [rP2, setRP2] = useState("");
  const [rotorWeight, setRotorWeight] = useState("");

  const [sr1M, setSr1M] = useState(""); const [sr1A, setSr1A] = useState("");
  const [sr2M, setSr2M] = useState(""); const [sr2A, setSr2A] = useState("");
  const [a1M, setA1M] = useState(""); const [a1A, setA1A] = useState("");
  const [a2M, setA2M] = useState(""); const [a2A, setA2A] = useState("");
  const [b11M, setB11M] = useState(""); const [b11A, setB11A] = useState("");
  const [b21M, setB21M] = useState(""); const [b21A, setB21A] = useState("");
  const [b12M, setB12M] = useState(""); const [b12A, setB12A] = useState("");
  const [b22M, setB22M] = useState(""); const [b22A, setB22A] = useState("");
  const [cw1M, setCw1M] = useState(""); const [cw1A, setCw1A] = useState("");
  const [cw2M, setCw2M] = useState(""); const [cw2A, setCw2A] = useState("");

  const result = useMemo(() => {
    const rpm = parseFloat(speedRpm);
    const r1 = parseFloat(rP1);
    const r2 = parseFloat(rP2);
    const rw = parseFloat(rotorWeight);
    if (!rpm || rpm <= 0 || !r1 || r1 <= 0 || !r2 || r2 <= 0 || !rw || rw <= 0) return null;

    const sr1 = parseVec(sr1M, sr1A);
    const sr2 = parseVec(sr2M, sr2A);
    const a1 = parseVec(a1M, a1A);
    const a2 = parseVec(a2M, a2A);
    const b11 = parseVec(b11M, b11A);
    const b21 = parseVec(b21M, b21A);
    const b12 = parseVec(b12M, b12A);
    const b22 = parseVec(b22M, b22A);
    const w1 = parseFloat(cw1M); const w1a = parseFloat(cw1A);
    const w2 = parseFloat(cw2M); const w2a = parseFloat(cw2A);

    if (!sr1 || !sr2 || !a1 || !a2 || !b11 || !b21 || !b12 || !b22) return null;
    if (isNaN(w1) || isNaN(w1a) || isNaN(w2) || isNaN(w2a)) return null;

    return calculateTwoPlane(unitSystem, variant, rpm, r1, r2, rw, sr1, sr2, a1, a2, b11, b21, b12, b22, w1, w1a, w2, w2a);
  }, [unitSystem, variant, speedRpm, rP1, rP2, rotorWeight, sr1M, sr1A, sr2M, sr2A, a1M, a1A, a2M, a2A, b11M, b11A, b21M, b21A, b12M, b12A, b22M, b22A, cw1M, cw1A, cw2M, cw2A]);

  return (
    <div className="space-y-4">
      {/* Variant selector */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-3">Weight Sequence Variant</h3>
        <div className="space-y-2">
          {(["A", "B", "C"] as Variant[]).map((v) => (
            <label key={v} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="variant"
                value={v}
                checked={variant === v}
                onChange={() => setVariant(v)}
                className="text-blue-600"
              />
              <span className="text-sm">{VARIANT_LABELS[v]}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Machine parameters */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Machine Parameters</h3>
        <div className="space-y-2">
          <InputField label="Speed" unit="RPM" value={speedRpm} onChange={setSpeedRpm} min={0} />
          <InputField label="Radius Plane 1" unit={units.radius} value={rP1} onChange={setRP1} min={0} />
          <InputField label="Radius Plane 2" unit={units.radius} value={rP2} onChange={setRP2} min={0} />
          <InputField label="Rotor Weight" unit={units.weight} value={rotorWeight} onChange={setRotorWeight} min={0} />
        </div>
      </div>

      {/* Vibration data */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Vibration Data</h3>
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Slow Roll (Runout)</h4>
          <VectorInputRow label="E1 (Probe 1)" magValue={sr1M} angleValue={sr1A} onMagChange={setSr1M} onAngleChange={setSr1A} magUnit={units.vib} />
          <VectorInputRow label="E2 (Probe 2)" magValue={sr2M} angleValue={sr2A} onMagChange={setSr2M} onAngleChange={setSr2A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Initial Vibration</h4>
          <VectorInputRow label="A1 (Probe 1)" magValue={a1M} angleValue={a1A} onMagChange={setA1M} onAngleChange={setA1A} magUnit={units.vib} />
          <VectorInputRow label="A2 (Probe 2)" magValue={a2M} angleValue={a2A} onMagChange={setA2M} onAngleChange={setA2A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Cal Weight at Plane 1</h4>
          <VectorInputRow label="B11 (Probe 1)" magValue={b11M} angleValue={b11A} onMagChange={setB11M} onAngleChange={setB11A} magUnit={units.vib} />
          <VectorInputRow label="B21 (Probe 2)" magValue={b21M} angleValue={b21A} onMagChange={setB21M} onAngleChange={setB21A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Cal Weight at Plane 2</h4>
          <VectorInputRow label="B12 (Probe 1)" magValue={b12M} angleValue={b12A} onMagChange={setB12M} onAngleChange={setB12A} magUnit={units.vib} />
          <VectorInputRow label="B22 (Probe 2)" magValue={b22M} angleValue={b22A} onMagChange={setB22M} onAngleChange={setB22A} magUnit={units.vib} />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Calibration Weights</h4>
          <VectorInputRow label="W1 (Plane 1)" magValue={cw1M} angleValue={cw1A} onMagChange={setCw1M} onAngleChange={setCw1A} magUnit={units.calWt} />
          <VectorInputRow label="W2 (Plane 2)" magValue={cw2M} angleValue={cw2A} onMagChange={setCw2M} onAngleChange={setCw2A} magUnit={units.calWt} />
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Results</h3>

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2">Sensitivity Matrix</h4>
          <div className="space-y-1 mb-4">
            <VectorResultRow label="S11" vector={result.s11} magUnit={units.sens} />
            <VectorResultRow label="S12" vector={result.s12} magUnit={units.sens} />
            <VectorResultRow label="S21" vector={result.s21} magUnit={units.sens} />
            <VectorResultRow label="S22" vector={result.s22} magUnit={units.sens} />
          </div>

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2">Balance Solution</h4>
          <div className="space-y-1 mb-4">
            <VectorResultRow label="Unbalance U1" vector={result.unbalance_1} magUnit={units.calWt} />
            <VectorResultRow label="Weight Add W1" vector={result.weight_add_1} magUnit={units.calWt} />
            <VectorResultRow label="Unbalance U2" vector={result.unbalance_2} magUnit={units.calWt} />
            <VectorResultRow label="Weight Add W2" vector={result.weight_add_2} magUnit={units.calWt} />
          </div>

          <div className="border-t border-gray-200 pt-3 space-y-1">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 w-32">Force P1</label>
              <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">{result.force_1.toFixed(4)}</div>
              <span className="text-xs text-gray-500 w-20">{units.force}</span>
              <label className="text-sm font-medium text-gray-700 w-20">Ratio</label>
              <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">{result.force_ratio_1.toFixed(4)}</div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 w-32">Force P2</label>
              <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">{result.force_2.toFixed(4)}</div>
              <span className="text-xs text-gray-500 w-20">{units.force}</span>
              <label className="text-sm font-medium text-gray-700 w-20">Ratio</label>
              <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">{result.force_ratio_2.toFixed(4)}</div>
            </div>
          </div>
        </div>
      )}

      {result && (
        <BalancePolarChart
          title="Balance Vectors"
          traces={[
            { name: "Initial A1", vector: result.a1c, color: "#3b82f6" },
            { name: "Initial A2", vector: result.a2c, color: "#60a5fa" },
            { name: "Unbalance U1", vector: result.unbalance_1, color: "#ef4444" },
            { name: "Unbalance U2", vector: result.unbalance_2, color: "#f87171" },
            { name: "Weight W1", vector: result.weight_add_1, color: "#f97316" },
            { name: "Weight W2", vector: result.weight_add_2, color: "#fb923c" },
          ]}
        />
      )}
    </div>
  );
}
