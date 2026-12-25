from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


def _nonzero_weight(v: float) -> float:
    if v == 0:
        raise ValueError("calibration weight must be non-zero (negative = removed weight)")
    return v


class PolarVector(BaseModel):
    magnitude: float = Field(ge=0)
    angle: float = Field(ge=0, lt=360)


# ---------------------------------------------------------------------------
# Single-plane
# ---------------------------------------------------------------------------

class SinglePlaneInput(BaseModel):
    unit_system: Literal["english", "metric"]
    speed_rpm: float = Field(gt=0)
    radius: float = Field(gt=0)
    rotor_weight: float = Field(gt=0)
    slow_roll: PolarVector
    initial_vibration: PolarVector
    vibration_with_cal: PolarVector
    cal_weight: float
    cal_weight_angle: float

    _check_weight = field_validator("cal_weight")(_nonzero_weight)


class SinglePlaneResult(BaseModel):
    initial_compensated: PolarVector
    cal_compensated: PolarVector
    response: PolarVector
    sensitivity: PolarVector
    sensitivity_inverse: PolarVector
    unbalance: PolarVector
    weight_add: PolarVector
    force: float
    force_ratio: float
    # |C| / |Ac|: how much the trial weight changed the (compensated) vibration
    trial_effect_ratio: float
    # Correction to add if the trial weight stays installed: Wa - W
    weight_add_keep_trial: PolarVector


# ---------------------------------------------------------------------------
# Two-plane
# ---------------------------------------------------------------------------

class TwoPlaneInput(BaseModel):
    unit_system: Literal["english", "metric"]
    variant: Literal["A", "B", "C"]
    speed_rpm: float = Field(gt=0)
    radius_plane1: float = Field(gt=0)
    radius_plane2: float = Field(gt=0)
    rotor_weight: float = Field(gt=0)
    slow_roll_1: PolarVector
    slow_roll_2: PolarVector
    initial_vib_1: PolarVector
    initial_vib_2: PolarVector
    vib_cal_plane1_probe1: PolarVector  # B11
    vib_cal_plane1_probe2: PolarVector  # B21
    vib_cal_plane2_probe1: PolarVector  # B12
    vib_cal_plane2_probe2: PolarVector  # B22
    cal_weight_1: float
    cal_weight_1_angle: float
    cal_weight_2: float
    cal_weight_2_angle: float

    _check_weights = field_validator("cal_weight_1", "cal_weight_2")(_nonzero_weight)


class TwoPlaneResult(BaseModel):
    # Compensated vectors
    a1c: PolarVector
    a2c: PolarVector
    b11c: PolarVector
    b21c: PolarVector
    b12c: PolarVector
    b22c: PolarVector
    # Response matrix
    c11: PolarVector
    c21: PolarVector
    c12: PolarVector
    c22: PolarVector
    # Sensitivity matrix
    s11: PolarVector
    s12: PolarVector
    s21: PolarVector
    s22: PolarVector
    # Results
    unbalance_1: PolarVector
    unbalance_2: PolarVector
    weight_add_1: PolarVector
    weight_add_2: PolarVector
    force_1: float
    force_ratio_1: float
    force_2: float
    force_ratio_2: float
    # Hadamard ratio |det S| / prod(row norms), 0..1 (near 0 = ill-conditioned)
    condition_index: float
    # Correction to add if trial weight j stays installed: Wa_j - W_j
    weight_add_keep_trial_1: PolarVector
    weight_add_keep_trial_2: PolarVector
    # RMS over probes of |C_j| / |A|: how much trial weight j changed the vibration
    trial_effect_1: float
    trial_effect_2: float


# ---------------------------------------------------------------------------
# Three-plane
# ---------------------------------------------------------------------------

class ThreePlaneInput(BaseModel):
    unit_system: Literal["english", "metric"]
    speed_rpm: float = Field(gt=0)
    radius_plane1: float = Field(gt=0)
    radius_plane2: float = Field(gt=0)
    radius_plane3: float = Field(gt=0)
    rotor_weight: float = Field(gt=0)
    slow_roll_1: PolarVector
    slow_roll_2: PolarVector
    slow_roll_3: PolarVector
    initial_vib_1: PolarVector
    initial_vib_2: PolarVector
    initial_vib_3: PolarVector
    # B matrix: Bij = vibration at probe i with cal weight at plane j
    b11: PolarVector
    b21: PolarVector
    b31: PolarVector
    b12: PolarVector
    b22: PolarVector
    b32: PolarVector
    b13: PolarVector
    b23: PolarVector
    b33: PolarVector
    cal_weight_1: float
    cal_weight_1_angle: float
    cal_weight_2: float
    cal_weight_2_angle: float
    cal_weight_3: float
    cal_weight_3_angle: float

    _check_weights = field_validator("cal_weight_1", "cal_weight_2", "cal_weight_3")(_nonzero_weight)


class ThreePlaneResult(BaseModel):
    # Compensated initial vibrations
    a1c: PolarVector
    a2c: PolarVector
    a3c: PolarVector
    # Sensitivity matrix (3x3)
    s11: PolarVector
    s12: PolarVector
    s13: PolarVector
    s21: PolarVector
    s22: PolarVector
    s23: PolarVector
    s31: PolarVector
    s32: PolarVector
    s33: PolarVector
    # Results
    unbalance_1: PolarVector
    unbalance_2: PolarVector
    unbalance_3: PolarVector
    weight_add_1: PolarVector
    weight_add_2: PolarVector
    weight_add_3: PolarVector
    force_1: float
    force_ratio_1: float
    force_2: float
    force_ratio_2: float
    force_3: float
    force_ratio_3: float
    condition_index: float
    weight_add_keep_trial_1: PolarVector
    weight_add_keep_trial_2: PolarVector
    weight_add_keep_trial_3: PolarVector
    trial_effect_1: float
    trial_effect_2: float
    trial_effect_3: float


# ---------------------------------------------------------------------------
# Weight splitting
# ---------------------------------------------------------------------------

class SplitWeightInput(BaseModel):
    magnitude: float = Field(gt=0)
    angle: float = Field(ge=0, lt=360)
    num_holes: int = Field(ge=3, le=360)
    first_hole_angle: float = Field(default=0.0, ge=0, lt=360)


class SplitWeightResult(BaseModel):
    hole_1: int
    hole_1_angle: float
    weight_1: float
    hole_2: int
    hole_2_angle: float
    weight_2: float


# ---------------------------------------------------------------------------
# General influence-coefficient balancing (N planes x M measurement points)
# ---------------------------------------------------------------------------

MAX_PLANES = 6
MAX_POINTS = 16


class InfluencePlane(BaseModel):
    radius: float = Field(gt=0)
    # Trial weight (negative = removed). Not used when coefficients are given.
    trial_weight: float = 1.0
    trial_angle: float = Field(default=0.0, ge=0, le=360)
    # Static load carried at this plane's bearing (lb or kg), for tolerances
    journal_load: float | None = Field(default=None, gt=0)

    _check_weight = field_validator("trial_weight")(_nonzero_weight)


class InfluencePoint(BaseModel):
    """One measurement: a probe at one speed (e.g. 'Brg 1 X @ 3600')."""

    label: str = ""
    slow_roll: PolarVector = PolarVector(magnitude=0, angle=0)
    initial: PolarVector
    # Reading with trial run j (one per plane, in the order the runs were made)
    trial_runs: list[PolarVector] = []
    # Least-squares weight (1 = normal, 0 = ignore this point)
    weight: float = Field(default=1.0, ge=0)
    # Optional verification reading taken with the correction installed
    residual: PolarVector | None = None


class InfluenceInput(BaseModel):
    unit_system: Literal["english", "metric"]
    speed_rpm: float = Field(gt=0)
    rotor_weight: float | None = Field(default=None, gt=0)
    planes: list[InfluencePlane] = Field(min_length=1, max_length=MAX_PLANES)
    points: list[InfluencePoint] = Field(min_length=1, max_length=MAX_POINTS)
    # independent: each trial removed before the next one (C = B - A)
    # cumulative: trials left in, each run compared with the previous run
    trial_mode: Literal["independent", "cumulative"] = "independent"
    # Known influence coefficients [point][plane] (one-shot balancing);
    # when given, trial runs and trial weights are not used.
    coefficients: list[list[PolarVector]] | None = None
    # Phase convention of the instrument and sense in which weight angles are
    # measured. Lag phase is measured against rotation, so lag + against (or
    # lead + with) is consistent; a mismatch flips the weight angles.
    phase_convention: Literal["lag", "lead"] = "lag"
    weight_angle_direction: Literal["against", "with"] = "against"
    # Residual-unbalance tolerance inputs (optional)
    max_speed_rpm: float | None = Field(default=None, gt=0)
    iso_grade: float | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def _check_shapes(self):
        n, m = len(self.planes), len(self.points)
        if m < n:
            raise ValueError("need at least as many measurement points as balance planes")
        if self.coefficients is not None:
            if len(self.coefficients) != m or any(len(row) != n for row in self.coefficients):
                raise ValueError("coefficients must be a points x planes matrix")
        else:
            for p in self.points:
                if len(p.trial_runs) != n:
                    raise ValueError("each point needs one trial-run reading per plane")
        if sum(1 for p in self.points if p.weight > 0) < n:
            raise ValueError("need at least as many points with weight > 0 as planes")
        return self


class PlaneTolerance(BaseModel):
    # Permissible residual unbalance, as a moment (g·in or g·mm)
    api: float | None
    iso: float | None
    # The same, as grams at this plane's radius
    api_grams: float | None
    iso_grams: float | None


class InfluenceResult(BaseModel):
    exact: bool  # True when points == planes (no least squares needed)
    coefficients: list[list[PolarVector]]  # [point][plane], vib units / gram
    initial_compensated: list[PolarVector]
    # |C_j| / |A| (RMS over points) for each trial run; None with known coefficients
    trial_effect: list[float] | None
    correction: list[PolarVector]  # weight to add at each plane (grams)
    unbalance: list[PolarVector]
    correction_keep_trial: list[PolarVector] | None  # if trial weights stay installed
    predicted_residual: list[PolarVector]  # A + S W at each point
    initial_rms: float
    predicted_rms: float
    condition_index: float  # sqrt|det(S^H S)| / prod(column norms), 0..1
    force: list[float]
    force_ratio: list[float] | None
    unbalance_moment: list[float]  # |W| * r (g·in or g·mm)
    tolerance: list[PlaneTolerance] | None
    # Verification run (only when every point has a residual reading)
    measured_residual: list[PolarVector] | None
    measured_rms: float | None
    trim_correction: list[PolarVector] | None  # extra weight to add
    residual_moment: list[float] | None  # |trim| * r


# ---------------------------------------------------------------------------
# Residual-unbalance tolerance and trial-weight size
# ---------------------------------------------------------------------------

class ToleranceInput(BaseModel):
    unit_system: Literal["english", "metric"]
    max_speed_rpm: float = Field(gt=0)
    journal_load: float = Field(gt=0)  # lb or kg carried at the plane's bearing
    radius: float = Field(gt=0)  # weight radius (in or mm)
    iso_grade: float = Field(default=2.5, gt=0)
    # Trial weight: unbalance force as a fraction of the journal load
    trial_force_fraction: float = Field(default=0.10, gt=0, le=1)
    trial_speed_rpm: float | None = Field(default=None, gt=0)  # default: max speed


class ToleranceResult(BaseModel):
    api_moment: float  # g·in or g·mm
    api_grams: float
    api_oz_in: float | None  # English only
    iso_moment: float
    iso_grams: float
    trial_weight: float  # grams
    trial_force: float  # lb or kgf
