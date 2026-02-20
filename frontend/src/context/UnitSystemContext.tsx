import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import type { UnitSystem } from "../types/vibration";

interface UnitSystemContextType {
  unitSystem: UnitSystem;
  toggle: () => void;
}

const UnitSystemContext = createContext<UnitSystemContextType>({
  unitSystem: "english",
  toggle: () => {},
});

export function UnitSystemProvider({ children }: { children: ReactNode }) {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(() => {
    const saved = localStorage.getItem("unitSystem");
    return saved === "metric" ? "metric" : "english";
  });

  useEffect(() => {
    localStorage.setItem("unitSystem", unitSystem);
  }, [unitSystem]);

  const toggle = () =>
    setUnitSystem((prev) => (prev === "english" ? "metric" : "english"));

  return (
    <UnitSystemContext.Provider value={{ unitSystem, toggle }}>
      {children}
    </UnitSystemContext.Provider>
  );
}

export function useUnitSystem() {
  return useContext(UnitSystemContext);
}
