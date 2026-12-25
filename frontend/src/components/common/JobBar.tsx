import { useRef, useState } from "react";
import Card from "./Card";
import { useT } from "../../context/language";
import { usePersistentForm } from "../../hooks/usePersistentForm";
import {
  addJob,
  deleteJob,
  download,
  emptyMeta,
  exportJobsJson,
  importJobsJson,
  loadJobs,
  safeName,
  type Job,
  type JobMeta,
} from "../../lib/jobs";

interface JobBarProps {
  /** Calculator key; jobs are listed only for the same calculator and unit system. */
  formKey: string;
  /** Title printed at the top of the report, e.g. "Informe de balanceo". */
  reportTitle: string;
  values: Record<string, string>;
  onLoad: (values: Record<string, string>) => void;
  /** Results as CSV text, or null when there are no results yet. */
  csv?: () => string | null;
}

/**
 * Report details (equipment, plant, analyst, date, notes), saved jobs for this
 * calculator, JSON export/import, CSV of the results and a printable report.
 * On paper only the report header shows; the controls are hidden.
 */
export default function JobBar({ formKey, reportTitle, values, onLoad, csv }: JobBarProps) {
  const t = useT();
  const meta = usePersistentForm(`job:meta:${formKey}`, emptyMeta() as unknown as Record<string, string>);
  const m = meta.values;
  const [jobs, setJobs] = useState<Job[]>(() => loadJobs());
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mine = jobs.filter((j) => j.formKey === formKey);

  const refresh = () => setJobs(loadJobs());
  const input =
    "rounded border border-gray-300 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";
  const btn =
    "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 transition-colors";
  const field = (key: string, label: string, wide = false) => (
    <label className={`flex flex-col gap-1 text-xs font-medium text-gray-600 ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      <input className={input} type={key === "date" ? "date" : "text"} value={m[key] ?? ""} onChange={(e) => meta.set(key)(e.target.value)} />
    </label>
  );
  const stamp = m.date || new Date().toISOString().slice(0, 10);
  const baseName = safeName(`${m.equipment || "trabajo"}_${stamp}`);

  return (
    <>
      {/* Report header, printed only */}
      <div className="hidden print:block mb-3 border-b border-gray-300 pb-2 text-sm">
        <p className="text-base font-bold">{reportTitle}</p>
        <p>
          <strong>{t("Equipo", "Equipment")}:</strong> {m.equipment || "—"} · <strong>{t("Planta", "Plant")}:</strong>{" "}
          {m.plant || "—"} · <strong>{t("Analista", "Analyst")}:</strong> {m.analyst || "—"} ·{" "}
          <strong>{t("Fecha", "Date")}:</strong> {stamp}
        </p>
        {m.notes && (
          <p>
            <strong>{t("Notas", "Notes")}:</strong> {m.notes}
          </p>
        )}
      </div>

      <div className="print:hidden">
        <Card title={t("Trabajo e informe", "Job and report")}>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {field("equipment", t("Equipo / tag", "Equipment / tag"))}
            {field("plant", t("Planta / cliente", "Plant / customer"))}
            {field("analyst", t("Analista", "Analyst"))}
            {field("date", t("Fecha", "Date"))}
            <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 sm:col-span-4">
              {t("Notas", "Notes")}
              <textarea className={input} rows={2} value={m.notes ?? ""} onChange={(e) => meta.set("notes")(e.target.value)} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={btn}
              onClick={() => {
                addJob(formKey, m as unknown as JobMeta, values);
                refresh();
                setMessage(t("Trabajo guardado en este navegador.", "Job saved in this browser."));
              }}
            >
              {t("Guardar trabajo", "Save job")}
            </button>
            <button type="button" className={btn} onClick={() => window.print()}>
              {t("Imprimir informe / PDF", "Print report / PDF")}
            </button>
            {csv && (
              <button
                type="button"
                className={btn}
                onClick={() => {
                  const text = csv();
                  if (text) download(`${baseName}.csv`, text, "text/csv");
                  else setMessage(t("Aún no hay resultados para exportar.", "No results to export yet."));
                }}
              >
                {t("Exportar resultados CSV", "Export results CSV")}
              </button>
            )}
            <button
              type="button"
              className={btn}
              onClick={() => download(`${baseName}.json`, exportJobsJson([{ id: `exp-${Date.now().toString(36)}`, formKey, savedAt: new Date().toISOString(), meta: m as unknown as JobMeta, values }]), "application/json")}
            >
              {t("Exportar este trabajo (JSON)", "Export this job (JSON)")}
            </button>
            {mine.length > 0 && (
              <button
                type="button"
                className={btn}
                onClick={() => download(`trabajos_${stamp}.json`, exportJobsJson(mine), "application/json")}
              >
                {t("Exportar guardados (JSON)", "Export saved (JSON)")}
              </button>
            )}
            <button type="button" className={btn} onClick={() => fileRef.current?.click()}>
              {t("Importar JSON", "Import JSON")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              aria-label={t("Archivo JSON de trabajos", "Jobs JSON file")}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const n = importJobsJson(await file.text());
                  refresh();
                  setMessage(t(`Se importaron ${n} trabajos.`, `Imported ${n} jobs.`));
                } catch {
                  setMessage(t("Ese archivo no es una exportación de trabajos.", "That file is not a jobs export."));
                }
              }}
            />
          </div>
          {message && <p className="mt-2 text-xs text-gray-600" role="status">{message}</p>}
          {mine.length > 0 && (
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs text-gray-500">
                  <th className="py-1 pr-2 font-medium">{t("Equipo", "Equipment")}</th>
                  <th className="py-1 pr-2 font-medium">{t("Fecha", "Date")}</th>
                  <th className="py-1 pr-2 font-medium">{t("Analista", "Analyst")}</th>
                  <th className="py-1" />
                </tr>
              </thead>
              <tbody>
                {mine.map((j) => (
                  <tr key={j.id} className="border-b border-gray-100">
                    <td className="py-1 pr-2">{j.meta.equipment || "—"}</td>
                    <td className="py-1 pr-2">{j.meta.date || j.savedAt.slice(0, 10)}</td>
                    <td className="py-1 pr-2">{j.meta.analyst || "—"}</td>
                    <td className="py-1 text-right whitespace-nowrap">
                      <button
                        type="button"
                        className={btn}
                        onClick={() => {
                          if (!window.confirm(t("¿Reemplazar los datos actuales por este trabajo?", "Replace the current inputs with this job?"))) return;
                          onLoad(j.values);
                          meta.reset({ ...emptyMeta(), ...j.meta } as unknown as Record<string, string>);
                          setMessage(t("Trabajo cargado.", "Job loaded."));
                        }}
                      >
                        {t("Cargar", "Load")}
                      </button>{" "}
                      <button
                        type="button"
                        className={btn}
                        onClick={() => {
                          if (!window.confirm(t("¿Borrar este trabajo guardado?", "Delete this saved job?"))) return;
                          deleteJob(j.id);
                          refresh();
                        }}
                      >
                        {t("Borrar", "Delete")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
