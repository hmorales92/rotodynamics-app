import { createContext, useContext } from "react";
import type { UnitSystem } from "../types/vibration";

export interface UnitSystemContextType {
  unitSystem: UnitSystem;
  toggle: () => void;
}

export const UnitSystemContext = createContext<UnitSystemContextType>({
  unitSystem: "english",
  toggle: () => {},
});

export function useUnitSystem(): UnitSystemContextType {
  return useContext(UnitSystemContext);
}
