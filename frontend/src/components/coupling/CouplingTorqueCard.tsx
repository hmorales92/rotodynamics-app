import { useT } from "../../context/language";
import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import Notice from "../common/Notice";
import { calculateCouplingTorque } from "../../lib/couplingEngine";
import { useUnitSystem } from "../../context/unitSystem";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";

const UNITS = {
  english: { modulus: "psi", length: "in", pressure: "psi", torque: "in·lb" },
  metric: { modulus: "N/m²", length: "mm", pressure: "N/m²", torque: "N·m" },
};

// Example values (same case as the Excel sheet / test suite)
const DEFAULTS = {
  english: {
    modulus: "29500000", od: "9", id: "5.118", fit: "0.01", mu: "0.15",
    length: "6", radius: "2.2", contact: "0.95", speed: "9180", sf: "1.75",
  },
  metric: {
    modulus: "203400000000", od: "228.6", id: "129.997", fit: "0.254", mu: "0.15",
    length: "152.4", radius: "55.88", contact: "0.95", speed: "9180", sf: "1.75",
  },
};

const EMPTY = Object.fromEntries(Object.keys(DEFAULTS.english).map((k) => [k, ""])) as typeof DEFAULTS.english;

function between01(s: string, tr: (es: string, en: string) => string): string | null {
  if (s.trim() === "") return null;
  const x = num(s);
  return x > 0 && x <= 1 ? null : tr("Use un valor mayor que 0 y hasta 1", "Use a value above 0 and up to 1");
}

export default function CouplingTorqueCard() {
  const tr = useT();
  const { unitSystem } = useUnitSystem();
  const units = UNITS[unitSystem];
  const form = usePersistentForm(`coupling:torque:${unitSystem}`, DEFAULTS[unitSystem]);
  const v = form.values;

  const vals = [v.modulus, v.od, v.id, v.fit, v.mu, v.length, v.radius, v.contact, v.speed, v.sf].map(num);
  const [e, od, id, fit, mu, len, rad, pct, rpm, sf] = vals;
  const idError = od > 0 && id > 0 && id >= od ? tr("El diámetro interior debe ser menor que el exterior", "Inner diameter must be smaller than the outer diameter") : null;
  const ok = vals.every((x) => x > 0) && pct <= 1 && mu <= 1 && !idError;
  const result = ok ? calculateCouplingTorque(unitSystem, e, od, id, fit, mu, len, rad, pct, rpm, sf) : null;

  return (
    <div className="space-y-4">
      <Card title={tr("Datos del acople", "Coupling Parameters")}>
        <div className="flex flex-wrap justify-between gap-3">
          <div className="space-y-2">
            <InputField label={tr("Módulo (E)", "Modulus (E)")} unit={units.modulus} value={v.modulus} onChange={form.set("modulus")} min={0} />
            <InputField label={tr("Diámetro exterior", "Outer Diameter")} unit={units.length} value={v.od} onChange={form.set("od")} min={0} />
            <InputField label={tr("Diámetro interior", "Inner Diameter")} unit={units.length} value={v.id} onChange={form.set("id")} min={0} error={idError} />
            <InputField label={tr("Interferencia", "Interference Fit")} unit={units.length} value={v.fit} onChange={form.set("fit")} min={0} />
            <InputField label={tr("Coef. de fricción", "Friction Coeff")} unit="—" value={v.mu} onChange={form.set("mu")} min={0} max={1} error={between01(v.mu, tr)} />
            <InputField label={tr("Largo axial", "Axial Length")} unit={units.length} value={v.length} onChange={form.set("length")} min={0} />
            <InputField label={tr("Radio del eje", "Shaft Radius")} unit={units.length} value={v.radius} onChange={form.set("radius")} min={0} />
            <InputField label={tr("% contacto", "% Contact")} unit="0–1" value={v.contact} onChange={form.set("contact")} min={0} max={1} error={between01(v.contact, tr)} />
            <InputField label={tr("Velocidad", "Speed")} unit="RPM" value={v.speed} onChange={form.set("speed")} min={0} />
            <InputField label={tr("Factor de seguridad", "Safety Factor")} unit="—" value={v.sf} onChange={form.set("sf")} min={0} />
          </div>
          <FormActions onExample={() => form.reset(DEFAULTS[unitSystem])} onClear={() => form.reset(EMPTY)} />
        </div>
      </Card>

      {idError && <Notice tone="error">{idError}.</Notice>}

      {result && (
        <Card title={tr("Resultados", "Results")}>
          <div className="space-y-2">
            <ResultField label={tr("Relación cubo/agujero", "Hub/Bore Ratio")} unit="—" value={result.hub_bore_ratio} formula="OD / ID" />
            <ResultField label={tr("Presión de ajuste", "Shrink Pressure")} unit={units.pressure} value={result.shrink_pressure} decimals={unitSystem === "metric" ? 0 : 4} formula="(OD² − ID²)(δE) / (2·ID·OD²)" />
            {unitSystem === "metric" && (
              <ResultField label={tr("Presión de ajuste", "Shrink Pressure")} unit="MPa" value={result.shrink_pressure / 1e6} />
            )}
            <ResultField label={tr("Torque", "Torque")} unit={units.torque} value={result.torque} formula="2π·μ·P·L·C·R²" />
            {result.torque_ft_lb !== null && (
              <ResultField label={tr("Torque", "Torque")} unit="ft·lb" value={result.torque_ft_lb} formula="Torque / 12" />
            )}
            <ResultField label={tr("Potencia", "Horsepower")} unit="HP" value={result.horsepower} />
            <ResultField label={tr("Kilovatios", "Kilowatts")} unit="kW" value={result.kilowatts} />
            <ResultField label={tr("HP (con F.S.)", "HP (w/ Safety)")} unit="HP" value={result.hp_with_safety} formula="HP / SF" />
            <ResultField label={tr("kW (con F.S.)", "kW (w/ Safety)")} unit="kW" value={result.kw_with_safety} formula="kW / SF" />
          </div>
        </Card>
      )}
    </div>
  );
}
