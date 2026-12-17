import InputField from "../common/InputField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import ResultField from "../common/ResultField";
import { splitWeight } from "../../lib/balancingEngine";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";

const EMPTY = { magnitude: "", angle: "", holes: "", firstHole: "0" };
const EXAMPLE = { magnitude: "12.5", angle: "100", holes: "12", firstHole: "0" };

/**
 * Split a correction weight between the two nearest of N equally spaced
 * holes/positions (hole 1 at `firstHole` degrees, numbered in the
 * direction of increasing angle).
 */
export default function SplitWeightCard() {
  const form = usePersistentForm("balancing:split", EMPTY);
  const v = form.values;
  const m = num(v.magnitude);
  const a = num(v.angle);
  const n = num(v.holes);
  const first = num(v.firstHole === "" ? "0" : v.firstHole);

  const holesError = v.holes.trim() !== "" && !(Number.isInteger(n) && n >= 3 && n <= 360) ? "Whole number, 3 to 360" : null;
  const ok = m > 0 && a >= 0 && a <= 360 && Number.isInteger(n) && n >= 3 && n <= 360 && first >= 0 && first < 360;
  const r = ok ? splitWeight(m, a, n, first) : null;

  return (
    <Card title="Split Weight Between Holes">
      <div className="flex flex-wrap justify-between gap-3">
        <div className="space-y-2">
          <p className="text-xs text-gray-500 max-w-md">
            When the correction angle falls between two balance holes, place these two weights instead. Holes are
            numbered in the same direction as the angles, starting at hole 1.
          </p>
          <InputField label="Weight" unit="Grams" value={v.magnitude} onChange={form.set("magnitude")} min={0} />
          <InputField label="Angle" unit="deg" value={v.angle} onChange={form.set("angle")} min={0} max={360} />
          <InputField label="Holes" unit="equally spaced" value={v.holes} onChange={form.set("holes")} min={3} step="1" error={holesError} />
          <InputField label="Hole 1 at" unit="deg" value={v.firstHole} onChange={form.set("firstHole")} min={0} max={359.99} />
        </div>
        <FormActions onExample={() => form.reset(EXAMPLE)} onClear={() => form.reset(EMPTY)} />
      </div>
      {r && (
        <div className="mt-4 pt-3 border-t border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <ResultField label={`Hole ${r.hole_1}`} unit="Grams" value={r.weight_1} />
            <ResultField label="at angle" unit="deg" value={r.hole_1_angle} decimals={2} />
          </div>
          <div className="space-y-1">
            <ResultField label={`Hole ${r.hole_2}`} unit="Grams" value={r.weight_2} />
            <ResultField label="at angle" unit="deg" value={r.hole_2_angle} decimals={2} />
          </div>
        </div>
      )}
    </Card>
  );
}
