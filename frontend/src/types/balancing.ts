export type UnitSystem = "english" | "metric";
export type Variant = "A" | "B" | "C";

export interface PolarVector {
  magnitude: number;
  angle: number;
}

// ---------------------------------------------------------------------------
// Single-plane
// ---------------------------------------------------------------------------

export interface SinglePlaneInput {
  unit_system: UnitSystem;
  speed_rpm: number;
  radius: number;
  rotor_weight: number;
  slow_roll: PolarVector;
  initial_vibration: PolarVector;
  vibration_with_cal: PolarVector;
  cal_weight: number;
  cal_weight_angle: number;
}

export interface SinglePlaneResult {
  initial_compensated: PolarVector;
  cal_compensated: PolarVector;
  response: PolarVector;
  sensitivity: PolarVector;
  sensitivity_inverse: PolarVector;
  unbalance: PolarVector;
  weight_add: PolarVector;
  force: number;
  force_ratio: number;
  /** |C| / |Ac|: how much the trial weight changed the compensated vibration */
  trial_effect_ratio: number;
  /** Correction to add if the trial weight stays installed: Wa - W */
  weight_add_keep_trial: PolarVector;
}

// ---------------------------------------------------------------------------
// Two-plane
// ---------------------------------------------------------------------------

export interface TwoPlaneInput {
  unit_system: UnitSystem;
  variant: Variant;
  speed_rpm: number;
  radius_plane1: number;
  radius_plane2: number;
  rotor_weight: number;
  slow_roll_1: PolarVector;
  slow_roll_2: PolarVector;
  initial_vib_1: PolarVector;
  initial_vib_2: PolarVector;
  vib_cal_plane1_probe1: PolarVector;
  vib_cal_plane1_probe2: PolarVector;
  vib_cal_plane2_probe1: PolarVector;
  vib_cal_plane2_probe2: PolarVector;
  cal_weight_1: number;
  cal_weight_1_angle: number;
  cal_weight_2: number;
  cal_weight_2_angle: number;
}

export interface TwoPlaneResult {
  a1c: PolarVector;
  a2c: PolarVector;
  b11c: PolarVector;
  b21c: PolarVector;
  b12c: PolarVector;
  b22c: PolarVector;
  c11: PolarVector;
  c21: PolarVector;
  c12: PolarVector;
  c22: PolarVector;
  s11: PolarVector;
  s12: PolarVector;
  s21: PolarVector;
  s22: PolarVector;
  unbalance_1: PolarVector;
  unbalance_2: PolarVector;
  weight_add_1: PolarVector;
  weight_add_2: PolarVector;
  force_1: number;
  force_ratio_1: number;
  force_2: number;
  force_ratio_2: number;
  /** Hadamard ratio |det S| / prod(row norms), 0..1 (near 0 = ill-conditioned) */
  condition_index: number;
  weight_add_keep_trial_1: PolarVector;
  weight_add_keep_trial_2: PolarVector;
  /** RMS over probes of |C_j| / |A|: effect of trial weight j */
  trial_effect_1: number;
  trial_effect_2: number;
}

// ---------------------------------------------------------------------------
// Three-plane
// ---------------------------------------------------------------------------

export interface ThreePlaneInput {
  unit_system: UnitSystem;
  speed_rpm: number;
  radius_plane1: number;
  radius_plane2: number;
  radius_plane3: number;
  rotor_weight: number;
  slow_roll_1: PolarVector;
  slow_roll_2: PolarVector;
  slow_roll_3: PolarVector;
  initial_vib_1: PolarVector;
  initial_vib_2: PolarVector;
  initial_vib_3: PolarVector;
  b11: PolarVector;
  b21: PolarVector;
  b31: PolarVector;
  b12: PolarVector;
  b22: PolarVector;
  b32: PolarVector;
  b13: PolarVector;
  b23: PolarVector;
  b33: PolarVector;
  cal_weight_1: number;
  cal_weight_1_angle: number;
  cal_weight_2: number;
  cal_weight_2_angle: number;
  cal_weight_3: number;
  cal_weight_3_angle: number;
}

export interface ThreePlaneResult {
  a1c: PolarVector;
  a2c: PolarVector;
  a3c: PolarVector;
  s11: PolarVector;
  s12: PolarVector;
  s13: PolarVector;
  s21: PolarVector;
  s22: PolarVector;
  s23: PolarVector;
  s31: PolarVector;
  s32: PolarVector;
  s33: PolarVector;
  unbalance_1: PolarVector;
  unbalance_2: PolarVector;
  unbalance_3: PolarVector;
  weight_add_1: PolarVector;
  weight_add_2: PolarVector;
  weight_add_3: PolarVector;
  force_1: number;
  force_ratio_1: number;
  force_2: number;
  force_ratio_2: number;
  force_3: number;
  force_ratio_3: number;
  condition_index: number;
  weight_add_keep_trial_1: PolarVector;
  weight_add_keep_trial_2: PolarVector;
  weight_add_keep_trial_3: PolarVector;
  trial_effect_1: number;
  trial_effect_2: number;
  trial_effect_3: number;
}

export interface SplitWeightResult {
  hole_1: number;
  hole_1_angle: number;
  weight_1: number;
  hole_2: number;
  hole_2_angle: number;
  weight_2: number;
}

// ---------------------------------------------------------------------------
// General influence-coefficient balancing (N planes x M points)
// ---------------------------------------------------------------------------

export type TrialMode = "independent" | "cumulative";
export type PhaseConvention = "lag" | "lead";
export type WeightDirection = "against" | "with";

export interface InfluencePlane {
  radius: number;
  trial_weight?: number;
  trial_angle?: number;
  journal_load?: number | null;
}

export interface InfluencePoint {
  label?: string;
  slow_roll?: PolarVector;
  initial: PolarVector;
  trial_runs?: PolarVector[];
  weight?: number;
  residual?: PolarVector | null;
}

export interface InfluenceInput {
  unit_system: UnitSystem;
  speed_rpm: number;
  rotor_weight?: number | null;
  planes: InfluencePlane[];
  points: InfluencePoint[];
  trial_mode?: TrialMode;
  coefficients?: PolarVector[][] | null;
  phase_convention?: PhaseConvention;
  weight_angle_direction?: WeightDirection;
  max_speed_rpm?: number | null;
  iso_grade?: number | null;
}

export interface PlaneTolerance {
  api: number | null;
  iso: number | null;
  api_grams: number | null;
  iso_grams: number | null;
}

export interface InfluenceResult {
  exact: boolean;
  coefficients: PolarVector[][];
  initial_compensated: PolarVector[];
  trial_effect: number[] | null;
  correction: PolarVector[];
  unbalance: PolarVector[];
  correction_keep_trial: PolarVector[] | null;
  predicted_residual: PolarVector[];
  initial_rms: number;
  predicted_rms: number;
  condition_index: number;
  force: number[];
  force_ratio: number[] | null;
  unbalance_moment: number[];
  tolerance: PlaneTolerance[] | null;
  measured_residual: PolarVector[] | null;
  measured_rms: number | null;
  trim_correction: PolarVector[] | null;
  residual_moment: number[] | null;
}

export interface ToleranceInput {
  unit_system: UnitSystem;
  max_speed_rpm: number;
  journal_load: number;
  radius: number;
  iso_grade?: number;
  trial_force_fraction?: number;
  trial_speed_rpm?: number | null;
}

export interface ToleranceResult {
  api_moment: number;
  api_grams: number;
  api_oz_in: number | null;
  iso_moment: number;
  iso_grams: number;
  trial_weight: number;
  trial_force: number;
}
