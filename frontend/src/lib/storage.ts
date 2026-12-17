/**
 * Small localStorage wrapper. Some browsers block storage for pages opened
 * from a file (file://) or in private mode; the app must keep working then,
 * it just won't remember values between visits.
 */
const PREFIX = "rotodynamics:";

export const storage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      window.localStorage.setItem(PREFIX + key, value);
    } catch {
      /* storage unavailable: ignore */
    }
  },
  remove(key: string): void {
    try {
      window.localStorage.removeItem(PREFIX + key);
    } catch {
      /* storage unavailable: ignore */
    }
  },
};
