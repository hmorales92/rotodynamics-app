import type { Translate } from "../../context/language";
import type { VibrationSource } from "../../types/vibration";

export function quantityLabel(q: VibrationSource, t: Translate): string {
  if (q === "displacement") return t("Desplazamiento", "Displacement");
  if (q === "velocity") return t("Velocidad", "Velocity");
  return t("Aceleración", "Acceleration");
}
