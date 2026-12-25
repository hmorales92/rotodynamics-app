import { useEffect, useState, type ReactNode } from "react";
import { LanguageContext, type Lang } from "./language";
import { storage } from "../lib/storage";

const KEY = "lang";

/** Spanish by default; the choice is saved in this browser. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (storage.get(KEY) === "en" ? "en" : "es"));

  useEffect(() => {
    storage.set(KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>;
}
