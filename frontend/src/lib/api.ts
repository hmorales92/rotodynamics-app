import type { VibrationInput, ConversionResult } from "../types/vibration";

const BASE_URL = "/api/v1";

export async function convertVibration(
  input: VibrationInput
): Promise<ConversionResult> {
  const res = await fetch(`${BASE_URL}/vibration/convert`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status}`);
  }
  return res.json();
}
