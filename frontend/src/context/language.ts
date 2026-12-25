import { createContext, useContext } from "react";

export type Lang = "es" | "en";

export interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

export const LanguageContext = createContext<LanguageContextType>({ lang: "es", setLang: () => {} });

export function useLanguage(): LanguageContextType {
  return useContext(LanguageContext);
}

/** Text in the current language: `t("Velocidad", "Speed")`. Spanish first, English second. */
export type Translate = (es: string, en: string) => string;

export function useT(): Translate {
  const { lang } = useContext(LanguageContext);
  return (es, en) => (lang === "es" ? es : en);
}
