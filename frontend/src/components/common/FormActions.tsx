import { useT } from "../../context/language";

interface FormActionsProps {
  onExample?: () => void;
  onClear: () => void;
}

/** "Load example" / "Clear" buttons shown at the top of a calculator card. */
export default function FormActions({ onExample, onClear }: FormActionsProps) {
  const t = useT();
  const btn =
    "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 transition-colors";
  return (
    <div className="flex justify-end gap-2 print:hidden">
      {onExample && (
        <button type="button" className={btn} onClick={onExample} title={t("Llenar el formulario con datos de ejemplo", "Fill the form with example data")}>
          {t("Cargar ejemplo", "Load example")}
        </button>
      )}
      <button
        type="button"
        className={btn}
        onClick={() => {
          if (window.confirm(t("¿Borrar todos los datos de esta calculadora?", "Clear all inputs of this calculator?"))) onClear();
        }}
      >
        {t("Borrar", "Clear")}
      </button>
    </div>
  );
}
