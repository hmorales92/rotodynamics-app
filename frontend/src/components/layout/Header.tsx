import { useUnitSystem } from "../../context/unitSystem";
import { useLanguage, useT } from "../../context/language";

interface HeaderProps {
  title: string;
  onMenu: () => void;
}

export default function Header({ title, onMenu }: HeaderProps) {
  const { unitSystem, toggle } = useUnitSystem();
  const { lang, setLang } = useLanguage();
  const t = useT();

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 bg-white border-b border-gray-200 px-4 md:px-6 py-3 print:border-0 print:px-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenu}
          className="md:hidden rounded-md border border-gray-300 px-2 py-1 text-gray-700 print:hidden"
          aria-label={t("Abrir menú", "Open menu")}
        >
          ☰
        </button>
        <h1 className="text-lg md:text-xl font-bold text-gray-800 truncate">{title}</h1>
        <span className="hidden print:inline text-sm text-gray-500">
          ({unitSystem === "english" ? t("unidades inglesas", "English units") : t("unidades métricas", "Metric units")})
        </span>
      </div>
      <div className="flex items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
          title={t("Imprimir esta página o guardarla como PDF", "Print this page or save it as PDF")}
        >
          {t("Imprimir / PDF", "Print / PDF")}
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={t(`Sistema de unidades: ${unitSystem === "english" ? "inglés" : "métrico"}. Clic para cambiar.`, `Unit system: ${unitSystem}. Click to switch.`)}
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-4 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
        >
          <span className={unitSystem === "english" ? "font-bold text-blue-600" : "text-gray-400"}>{t("Inglés", "English")}</span>
          <span className="text-gray-300">|</span>
          <span className={unitSystem === "metric" ? "font-bold text-blue-600" : "text-gray-400"}>{t("Métrico", "Metric")}</span>
        </button>
        <button
          type="button"
          onClick={() => setLang(lang === "es" ? "en" : "es")}
          aria-label={t("Idioma: español. Clic para cambiar a inglés.", "Language: English. Click to switch to Spanish.")}
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
        >
          <span className={lang === "es" ? "font-bold text-blue-600" : "text-gray-400"}>ES</span>
          <span className="text-gray-300">|</span>
          <span className={lang === "en" ? "font-bold text-blue-600" : "text-gray-400"}>EN</span>
        </button>
      </div>
    </header>
  );
}
