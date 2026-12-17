interface FormActionsProps {
  onExample?: () => void;
  onClear: () => void;
}

/** "Load example" / "Clear" buttons shown at the top of a calculator card. */
export default function FormActions({ onExample, onClear }: FormActionsProps) {
  const btn =
    "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 transition-colors";
  return (
    <div className="flex justify-end gap-2 print:hidden">
      {onExample && (
        <button type="button" className={btn} onClick={onExample} title="Fill the form with example data">
          Load example
        </button>
      )}
      <button
        type="button"
        className={btn}
        onClick={() => {
          if (window.confirm("Clear all inputs of this calculator?")) onClear();
        }}
      >
        Clear
      </button>
    </div>
  );
}
