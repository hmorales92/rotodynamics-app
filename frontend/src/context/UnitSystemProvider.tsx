import { useEffect, useState, type ReactNode } from "react";
import type { UnitSystem } from "../types/vibration";
import { UnitSystemContext } from "./unitSystem";
import { storage } from "../lib/storage";

const KEY = "unitSystem";

export function UnitSystemProvider({ children }: { children: ReactNode }) {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(() =>
    storage.get(KEY) === "metric" ? "metric" : "english",
  );

  useEffect(() => {
    storage.set(KEY, unitSystem);
  }, [unitSystem]);

  const toggle = () => setUnitSystem((prev) => (prev === "english" ? "metric" : "english"));

  return (
    <UnitSystemContext.Provider value={{ unitSystem, toggle }}>
      {children}
    </UnitSystemContext.Provider>
  );
}
