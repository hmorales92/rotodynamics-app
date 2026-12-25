import FrequencyDomainCard, { type VibrationSettings } from "./FrequencyDomainCard";
import { quantityLabel } from "./labels";
import Card from "../common/Card";
import { usePersistentForm } from "../../hooks/usePersistentForm";
import { useT } from "../../context/language";
import type { Detection, PhaseConvention, VibrationSource } from "../../types/vibration";

const DEFAULTS = {
  phaseConvention: "lag",
  displacement: "pp",
  velocity: "pk",
  acceleration: "pk",
};

const DETECTIONS: Detection[] = ["pp", "pk", "rms"];
const DET_LABEL: Record<Detection, string> = { pp: "p-p", pk: "pk", rms: "RMS" };
const QUANTITIES: VibrationSource[] = ["displacement", "velocity", "acceleration"];

const asDet = (s: string, d: Detection): Detection => (DETECTIONS.includes(s as Detection) ? (s as Detection) : d);

export default function VibrationVectorPage() {
  const t = useT();
  const form = usePersistentForm("vibration:settings", DEFAULTS);
  const v = form.values;
  const settings: VibrationSettings = {
    phaseConvention: (v.phaseConvention === "lead" ? "lead" : "lag") as PhaseConvention,
    detection: {
      displacement: asDet(v.displacement, "pp"),
      velocity: asDet(v.velocity, "pk"),
      acceleration: asDet(v.acceleration, "pk"),
    },
  };
  const select =
    "rounded border border-gray-300 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <Card title={t("Detección de amplitud y convención de fase", "Amplitude detection and phase convention")}>
        <div className="flex flex-wrap gap-x-6 gap-y-3 items-end">
          {QUANTITIES.map((q) => (
            <label key={q} className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {quantityLabel(q, t)}
              <select className={select} value={settings.detection[q]} onChange={(e) => form.set(q)(e.target.value)}>
                {DETECTIONS.map((d) => (
                  <option key={d} value={d}>
                    {DET_LABEL[d]}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            {t("Convención de fase", "Phase convention")}
            <select
              className={select}
              value={settings.phaseConvention}
              onChange={(e) => form.set("phaseConvention")(e.target.value)}
            >
              <option value="lag">{t("Atraso (Bently Nevada / System 1)", "Lag (Bently Nevada / System 1)")}</option>
              <option value="lead">{t("Adelanto", "Lead")}</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          {t(
            "La detección se aplica a lo que escribes y a los resultados de cada magnitud (onda senoidal: p-p = 2 × pk, RMS = pk / √2). ISO 20816 evalúa la velocidad en RMS. Con fase de atraso la velocidad queda 90° por debajo del desplazamiento; con adelanto, 90° por encima.",
            "Detection applies to what you type and to the results of each quantity (sine wave: p-p = 2 × pk, RMS = pk / √2). ISO 20816 evaluates velocity as RMS. With lag phase, velocity is 90° below displacement; with lead, 90° above.",
          )}
        </p>
      </Card>
      <FrequencyDomainCard freqUnit="hz" title={t("Dominio Hz", "Hz Domain")} settings={settings} />
      <FrequencyDomainCard freqUnit="cpm" title={t("Dominio CPM", "CPM Domain")} settings={settings} />
    </div>
  );
}
