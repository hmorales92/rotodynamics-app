import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import VectorInputRow from "./VectorInputRow";
import VectorResultRow from "./VectorResultRow";
import BalancePolarChart from "./BalancePolarChart";
import { calculateThreePlane } from "../../lib/balancingEngine";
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

export default function ThreePlaneCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];

  const [speedRpm, setSpeedRpm] = useState("");
  const [rP1, setRP1] = useState("");
  const [rP2, setRP2] = useState("");
  const [rP3, setRP3] = useState("");
  const [rotorWeight, setRotorWeight] = useState("");

  // Slow roll
  const [sr1M, setSr1M] = useState(""); const [sr1A, setSr1A] = useState("");
  const [sr2M, setSr2M] = useState(""); const [sr2A, setSr2A] = useState("");
  const [sr3M, setSr3M] = useState(""); const [sr3A, setSr3A] = useState("");

  // Initial vibration
  const [a1M, setA1M] = useState(""); const [a1A, setA1A] = useState("");
  const [a2M, setA2M] = useState(""); const [a2A, setA2A] = useState("");
  const [a3M, setA3M] = useState(""); const [a3A, setA3A] = useState("");

  // B matrix (9 readings)
  const [b11M, setB11M] = useState(""); const [b11A, setB11A] = useState("");
  const [b21M, setB21M] = useState(""); const [b21A, setB21A] = useState("");
  const [b31M, setB31M] = useState(""); const [b31A, setB31A] = useState("");
  const [b12M, setB12M] = useState(""); const [b12A, setB12A] = useState("");
  const [b22M, setB22M] = useState(""); const [b22A, setB22A] = useState("");
  const [b32M, setB32M] = useState(""); const [b32A, setB32A] = useState("");
  const [b13M, setB13M] = useState(""); const [b13A, setB13A] = useState("");
  const [b23M, setB23M] = useState(""); const [b23A, setB23A] = useState("");
  const [b33M, setB33M] = useState(""); const [b33A, setB33A] = useState("");

  // Cal weights
  const [cw1M, setCw1M] = useState(""); const [cw1A, setCw1A] = useState("");
  const [cw2M, setCw2M] = useState(""); const [cw2A, setCw2A] = useState("");
  const [cw3M, setCw3M] = useState(""); const [cw3A, setCw3A] = useState("");

  const result = useMemo(() => {
    const rpm = parseFloat(speedRpm);
    const r1 = parseFloat(rP1); const r2 = parseFloat(rP2); const r3 = parseFloat(rP3);
    const rw = parseFloat(rotorWeight);
    if (!rpm || rpm <= 0 || !r1 || r1 <= 0 || !r2 || r2 <= 0 || !r3 || r3 <= 0 || !rw || rw <= 0) return null;

    const sr1 = parseVec(sr1M, sr1A); const sr2 = parseVec(sr2M, sr2A); const sr3 = parseVec(sr3M, sr3A);
    const iv1 = parseVec(a1M, a1A); const iv2 = parseVec(a2M, a2A); const iv3 = parseVec(a3M, a3A);
    const vb11 = parseVec(b11M, b11A); const vb21 = parseVec(b21M, b21A); const vb31 = parseVec(b31M, b31A);
    const vb12 = parseVec(b12M, b12A); const vb22 = parseVec(b22M, b22A); const vb32 = parseVec(b32M, b32A);
    const vb13 = parseVec(b13M, b13A); const vb23 = parseVec(b23M, b23A); const vb33 = parseVec(b33M, b33A);

    const w1 = parseFloat(cw1M); const w1a = parseFloat(cw1A);
    const w2 = parseFloat(cw2M); const w2a = parseFloat(cw2A);
    const w3 = parseFloat(cw3M); const w3a = parseFloat(cw3A);

    if (!sr1 || !sr2 || !sr3 || !iv1 || !iv2 || !iv3) return null;
    if (!vb11 || !vb21 || !vb31 || !vb12 || !vb22 || !vb32 || !vb13 || !vb23 || !vb33) return null;
    if (isNaN(w1) || isNaN(w1a) || isNaN(w2) || isNaN(w2a) || isNaN(w3) || isNaN(w3a)) return null;

    return calculateThreePlane(
      unitSystem, rpm, r1, r2, r3, rw,
      sr1, sr2, sr3, iv1, iv2, iv3,
      vb11, vb21, vb31, vb12, vb22, vb32, vb13, vb23, vb33,
      w1, w1a, w2, w2a, w3, w3a,
    );
  }, [unitSystem, speedRpm, rP1, rP2, rP3, rotorWeight,
    sr1M, sr1A, sr2M, sr2A, sr3M, sr3A,
    a1M, a1A, a2M, a2A, a3M, a3A,
    b11M, b11A, b21M, b21A, b31M, b31A,
    b12M, b12A, b22M, b22A, b32M, b32A,
    b13M, b13A, b23M, b23A, b33M, b33A,
    cw1M, cw1A, cw2M, cw2A, cw3M, cw3A]);

  return (
    <div className="space-y-4">
      {/* Machine parameters */}
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Machine Parameters</h3>
        <div className="space-y-2">
          <InputField label="Speed" unit="RPM" value={speedRpm} onChange={setSpeedRpm} min={0} />
          <InputField label="Radius Plane 1" unit={units.radius} value={rP1} onChange={setRP1} min={0} />
          <InputField label="Radius Plane 2" unit={units.radius} value={rP2} onChange={setRP2} min={0} />
          <InputField label="Radius Plane 3" unit={units.radius} value={rP3} onChange={setRP3} min={0} />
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
          <VectorInputRow label="E3 (Probe 3)" magValue={sr3M} angleValue={sr3A} onMagChange={setSr3M} onAngleChange={setSr3A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Initial Vibration</h4>
          <VectorInputRow label="A1 (Probe 1)" magValue={a1M} angleValue={a1A} onMagChange={setA1M} onAngleChange={setA1A} magUnit={units.vib} />
          <VectorInputRow label="A2 (Probe 2)" magValue={a2M} angleValue={a2A} onMagChange={setA2M} onAngleChange={setA2A} magUnit={units.vib} />
          <VectorInputRow label="A3 (Probe 3)" magValue={a3M} angleValue={a3A} onMagChange={setA3M} onAngleChange={setA3A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Cal Weight at Plane 1</h4>
          <VectorInputRow label="B11 (Probe 1)" magValue={b11M} angleValue={b11A} onMagChange={setB11M} onAngleChange={setB11A} magUnit={units.vib} />
          <VectorInputRow label="B21 (Probe 2)" magValue={b21M} angleValue={b21A} onMagChange={setB21M} onAngleChange={setB21A} magUnit={units.vib} />
          <VectorInputRow label="B31 (Probe 3)" magValue={b31M} angleValue={b31A} onMagChange={setB31M} onAngleChange={setB31A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Cal Weight at Plane 2</h4>
          <VectorInputRow label="B12 (Probe 1)" magValue={b12M} angleValue={b12A} onMagChange={setB12M} onAngleChange={setB12A} magUnit={units.vib} />
          <VectorInputRow label="B22 (Probe 2)" magValue={b22M} angleValue={b22A} onMagChange={setB22M} onAngleChange={setB22A} magUnit={units.vib} />
          <VectorInputRow label="B32 (Probe 3)" magValue={b32M} angleValue={b32A} onMagChange={setB32M} onAngleChange={setB32A} magUnit={units.vib} />

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">Cal Weight at Plane 3</h4>
          <VectorInputRow label="B13 (Probe 1)" magValue={b13M} angleValue={b13A} onMagChange={setB13M} onAngleChange={setB13A} magUnit={units.vib} />
          <VectorInputRow label="B23 (Probe 2)" magValue={b23M} angleValue={b23A} onMagChange={setB23M} onAngleChange={setB23A} magUnit={units.vib} />
          <VectorInputRow label="B33 (Probe 3)" magValue={b33M} angleValue={b33A} onMagChange={setB33M} onAngleChange={setB33A} magUnit={units.vib} />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Calibration Weights</h4>
          <VectorInputRow label="W1 (Plane 1)" magValue={cw1M} angleValue={cw1A} onMagChange={setCw1M} onAngleChange={setCw1A} magUnit={units.calWt} />
          <VectorInputRow label="W2 (Plane 2)" magValue={cw2M} angleValue={cw2A} onMagChange={setCw2M} onAngleChange={setCw2A} magUnit={units.calWt} />
          <VectorInputRow label="W3 (Plane 3)" magValue={cw3M} angleValue={cw3A} onMagChange={setCw3M} onAngleChange={setCw3A} magUnit={units.calWt} />
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Results</h3>

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2">Sensitivity Matrix (3x3)</h4>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
            <div className="space-y-1">
              <VectorResultRow label="S11" vector={result.s11} magUnit={units.sens} />
              <VectorResultRow label="S21" vector={result.s21} magUnit={units.sens} />
              <VectorResultRow label="S31" vector={result.s31} magUnit={units.sens} />
            </div>
            <div className="space-y-1">
              <VectorResultRow label="S12" vector={result.s12} magUnit={units.sens} />
              <VectorResultRow label="S22" vector={result.s22} magUnit={units.sens} />
              <VectorResultRow label="S32" vector={result.s32} magUnit={units.sens} />
            </div>
            <div className="space-y-1">
              <VectorResultRow label="S13" vector={result.s13} magUnit={units.sens} />
              <VectorResultRow label="S23" vector={result.s23} magUnit={units.sens} />
              <VectorResultRow label="S33" vector={result.s33} magUnit={units.sens} />
            </div>
          </div>

          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2">Balance Solution</h4>
          <div className="space-y-1 mb-4">
            <VectorResultRow label="Unbalance U1" vector={result.unbalance_1} magUnit={units.calWt} />
            <VectorResultRow label="Weight Add W1" vector={result.weight_add_1} magUnit={units.calWt} />
            <VectorResultRow label="Unbalance U2" vector={result.unbalance_2} magUnit={units.calWt} />
            <VectorResultRow label="Weight Add W2" vector={result.weight_add_2} magUnit={units.calWt} />
            <VectorResultRow label="Unbalance U3" vector={result.unbalance_3} magUnit={units.calWt} />
            <VectorResultRow label="Weight Add W3" vector={result.weight_add_3} magUnit={units.calWt} />
          </div>

          <div className="border-t border-gray-200 pt-3 space-y-1">
            {([
              { label: "Force P1", force: result.force_1, ratio: result.force_ratio_1 },
              { label: "Force P2", force: result.force_2, ratio: result.force_ratio_2 },
              { label: "Force P3", force: result.force_3, ratio: result.force_ratio_3 },
            ]).map((row) => (
              <div key={row.label} className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700 w-32">{row.label}</label>
                <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">
                  {row.force.toFixed(4)}
                </div>
                <span className="text-xs text-gray-500 w-20">{units.force}</span>
                <label className="text-sm font-medium text-gray-700 w-20">Ratio</label>
                <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono">
                  {row.ratio.toFixed(4)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && (
        <BalancePolarChart
          title="Balance Vectors"
          traces={[
            { name: "Initial A1", vector: result.a1c, color: "#3b82f6" },
            { name: "Initial A2", vector: result.a2c, color: "#60a5fa" },
            { name: "Initial A3", vector: result.a3c, color: "#93c5fd" },
            { name: "Unbalance U1", vector: result.unbalance_1, color: "#ef4444" },
            { name: "Unbalance U2", vector: result.unbalance_2, color: "#f87171" },
            { name: "Unbalance U3", vector: result.unbalance_3, color: "#fca5a5" },
            { name: "Weight W1", vector: result.weight_add_1, color: "#f97316" },
            { name: "Weight W2", vector: result.weight_add_2, color: "#fb923c" },
            { name: "Weight W3", vector: result.weight_add_3, color: "#fdba74" },
          ]}
        />
      )}
    </div>
  );
}
