export type UnitSystem = "english" | "metric";
export type FrequencyUnit = "hz" | "cpm";
export type VibrationSource = "displacement" | "velocity" | "acceleration";

export type Detection = "pk" | "pp" | "rms";
export type PhaseConvention = "lag" | "lead";

export interface ConversionOptions {
  /** Detection of the typed amplitude (default: the source's usual one) */
  inputDetection?: Detection | null;
  displacementDetection?: Detection;
  velocityDetection?: Detection;
  accelerationDetection?: Detection;
  phaseConvention?: PhaseConvention;
}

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
