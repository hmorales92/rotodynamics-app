from typing import Literal

from pydantic import BaseModel, Field, field_validator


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
