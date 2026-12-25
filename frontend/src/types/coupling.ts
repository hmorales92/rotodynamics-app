export type UnitSystem = "english" | "metric";

// ---------------------------------------------------------------------------
// Coupling Torque
// ---------------------------------------------------------------------------

export interface CouplingTorqueInput {
  unit_system: UnitSystem;
  modulus_of_elasticity: number;
  outer_diameter: number;
  inner_diameter: number;
  interference_fit: number;
  friction_coefficient: number;
  axial_length: number;
  shaft_radius: number;
  percent_contact: number;
  operating_speed: number;
  safety_factor: number;
}

export interface CouplingTorqueResult {
  hub_bore_ratio: number;
  shrink_pressure: number;
  torque: number;
  torque_ft_lb: number | null;
  horsepower: number;
  kilowatts: number;
  hp_with_safety: number;
  kw_with_safety: number;
}

// ---------------------------------------------------------------------------
// Coupling Draw
// ---------------------------------------------------------------------------

export interface CouplingDrawInput {
  unit_system: UnitSystem;
  large_end_diameter_taper?: number;
  small_end_diameter?: number;
  taper_length?: number;
  large_end_diameter: number;
  taper: number;
  interference_ratio: number;
}

export interface CouplingDrawResult {
  calculated_taper: number | null;
  interference_fit: number;
  interference_fit_mils: number;
  coupling_draw: number;
  coupling_draw_mils: number;
}

// ---------------------------------------------------------------------------
// Thrust Loading
// ---------------------------------------------------------------------------

export interface ThrustLoadingInput {
  unit_system: UnitSystem;
  bearing_od: number;
  bearing_id: number;
  num_pads: number;
  pad_arc_length: number;
  ram_diameter: number;
  desired_pad_loading: number;
}

export interface ThrustLoadingResult {
  circumference: number;
  total_pad_length: number;
  pad_fill_ratio: number | null;
  pad_fill_valid: boolean;
  bearing_area: number;
  pad_area: number | null;
  axial_load: number | null;
  ram_area: number;
  jack_pressure: number | null;
}

// ---------------------------------------------------------------------------
// Reference tables
// ---------------------------------------------------------------------------

export interface TaperEntry {
  name: string;
  desc: string;
  value: number;
}

export interface InterferenceEntry {
  desc: string;
  /** Spanish description */
  es?: string;
  value: number;
}
