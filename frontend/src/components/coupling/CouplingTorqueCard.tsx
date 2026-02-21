import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import { calculateCouplingTorque } from "../../lib/couplingEngine";
import { useUnitSystem } from "../../context/UnitSystemContext";

const UNITS = {
  english: {
    modulus: "Psi",
    diameter: "Inches",
    fit: "Inches",
    length: "Inches",
    radius: "Inches",
    pressure: "Psi",
    torque: "Inch-Pounds",
    torqueAlt: "Foot-Pounds",
  },
  metric: {
    modulus: "N/m²",
    diameter: "mm",
    fit: "mm",
    length: "mm",
    radius: "mm",
    pressure: "N/m²",
    torque: "Newton-Meter",
    torqueAlt: "",
  },
};

const DEFAULTS = {
  english: {
    modulus: "29500000",
    od: "9",
    id: "5.118",
    fit: "0.01",
    mu: "0.15",
    length: "6",
    radius: "2.2",
    contact: "0.95",
    speed: "9180",
    sf: "1.75",
  },
  metric: {
    modulus: "203400000000",
    od: "228.6",
    id: "129.997",
    fit: "0.254",
    mu: "0.15",
    length: "152.4",
    radius: "55.88",
    contact: "0.95",
    speed: "9180",
    sf: "1.75",
  },
};

export default function CouplingTorqueCard() {
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];
  const def = DEFAULTS[unitSystem];

  const [modulus, setModulus] = useState(def.modulus);
  const [od, setOd] = useState(def.od);
  const [id, setId] = useState(def.id);
  const [fit, setFit] = useState(def.fit);
  const [mu, setMu] = useState(def.mu);
  const [length, setLength] = useState(def.length);
  const [radius, setRadius] = useState(def.radius);
  const [contact, setContact] = useState(def.contact);
  const [speed, setSpeed] = useState(def.speed);
  const [sf, setSf] = useState(def.sf);

  const result = useMemo(() => {
    const vals = [modulus, od, id, fit, mu, length, radius, contact, speed, sf].map(parseFloat);
    if (vals.some(isNaN) || vals.some((v) => v <= 0)) return null;
    const [e, outerD, innerD, interf, friction, axLen, shaftR, pct, rpm, safety] = vals;
    if (pct > 1 || friction > 1) return null;
    return calculateCouplingTorque(unitSystem, e, outerD, innerD, interf, friction, axLen, shaftR, pct, rpm, safety);
  }, [unitSystem, modulus, od, id, fit, mu, length, radius, contact, speed, sf]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Coupling Parameters</h3>
        <div className="space-y-2">
          <InputField label="Modulus (E)" unit={units.modulus} value={modulus} onChange={setModulus} min={0} />
          <InputField label="Outer Diameter" unit={units.diameter} value={od} onChange={setOd} min={0} />
          <InputField label="Inner Diameter" unit={units.diameter} value={id} onChange={setId} min={0} />
          <InputField label="Interference Fit" unit={units.fit} value={fit} onChange={setFit} min={0} />
          <InputField label="Friction Coeff" unit="—" value={mu} onChange={setMu} min={0} max={1} />
          <InputField label="Axial Length" unit={units.length} value={length} onChange={setLength} min={0} />
          <InputField label="Shaft Radius" unit={units.radius} value={radius} onChange={setRadius} min={0} />
          <InputField label="% Contact" unit="—" value={contact} onChange={setContact} min={0} max={1} />
          <InputField label="Speed" unit="RPM" value={speed} onChange={setSpeed} min={0} />
          <InputField label="Safety Factor" unit="—" value={sf} onChange={setSf} min={0} />
        </div>
      </div>

      {result && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Results</h3>
          <div className="space-y-2">
            <ResultField label="Hub/Bore Ratio" unit="—" value={result.hub_bore_ratio} formula="OD / ID" />
            <ResultField label="Shrink Pressure" unit={units.pressure} value={result.shrink_pressure} formula="(OD²-ID²)(δE) / (2·ID·OD²)" />
            <ResultField label="Torque" unit={units.torque} value={result.torque} formula="2π·μ·P·L·C·R²" />
            {result.torque_ft_lb !== null && (
              <ResultField label="Torque" unit={units.torqueAlt} value={result.torque_ft_lb} formula="Torque / 12" />
            )}
            <ResultField label="Horsepower" unit="HP" value={result.horsepower} />
            <ResultField label="Kilowatts" unit="kW" value={result.kilowatts} />
            <ResultField label="HP (w/ Safety)" unit="HP" value={result.hp_with_safety} formula="HP / SF" />
            <ResultField label="kW (w/ Safety)" unit="kW" value={result.kw_with_safety} formula="kW / SF" />
          </div>
        </div>
      )}
    </div>
  );
}
