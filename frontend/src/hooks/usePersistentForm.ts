import { useCallback, useEffect, useState } from "react";
import { storage } from "../lib/storage";

export type FormValues = Record<string, string>;

function load<T extends FormValues>(key: string, initial: T): T {
  const raw = storage.get(`form:${key}`);
  if (!raw) return initial;
  try {
    const saved = JSON.parse(raw) as Partial<T>;
    // Keep only known fields, so a form that gained/lost fields still loads
    const merged = { ...initial };
    for (const k of Object.keys(initial) as (keyof T)[]) {
      if (typeof saved[k] === "string") merged[k] = saved[k] as T[keyof T];
    }
    return merged;
  } catch {
    return initial;
  }
}

/**
 * Form state (all values kept as the strings the user typed) that is saved in
 * the browser, so inputs survive tab switches, reloads and closing the file.
 * Changing `key` (e.g. when switching unit system) loads that key's values.
 */
export function usePersistentForm<T extends FormValues>(key: string, initial: T) {
  const [state, setState] = useState<{ key: string; values: T }>(() => ({
    key,
    values: load(key, initial),
  }));

  // Switch to the stored values of a new key (e.g. English <-> Metric)
  let current = state;
  if (state.key !== key) {
    current = { key, values: load(key, initial) };
    setState(current);
  }
  const values = current.values;

  useEffect(() => {
    storage.set(`form:${state.key}`, JSON.stringify(state.values));
  }, [state]);

  const set = useCallback(
    (field: keyof T) => (value: string) =>
      setState((prev) => ({ ...prev, values: { ...prev.values, [field]: value } })),
    [],
  );

  const setAll = useCallback(
    (next: Partial<T>) => setState((prev) => ({ ...prev, values: { ...prev.values, ...next } })),
    [],
  );

  const reset = useCallback(
    (to: T) => setState((prev) => ({ ...prev, values: to })),
    [],
  );

  return { values, set, setAll, reset };
}

/** Parse a typed number; returns NaN for empty/invalid input. */
export function num(s: string | undefined): number {
  if (s === undefined || s.trim() === "") return NaN;
  return Number(s.replace(",", "."));
}
