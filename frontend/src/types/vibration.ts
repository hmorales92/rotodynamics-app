export type UnitSystem = "english" | "metric";
export type FrequencyUnit = "hz" | "cpm";
export type VibrationSource = "displacement" | "velocity" | "acceleration";

export interface VibrationInput {
  frequency: number;
  frequency_unit: FrequencyUnit;
  unit_system: UnitSystem;
  source: VibrationSource;
  amplitude: number;
  phase: number;
}

export interface AmplitudePhase {
  amplitude: number;
  phase: number;
  unit: string;
}

export interface ConversionResult {
  displacement: AmplitudePhase;
  velocity: AmplitudePhase;
  acceleration: AmplitudePhase;
  displacement_alt: AmplitudePhase;
  velocity_alt: AmplitudePhase;
  acceleration_alt: AmplitudePhase;
}
