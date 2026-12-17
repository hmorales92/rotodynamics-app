from typing import Literal

from pydantic import BaseModel, Field, model_validator


# ---------------------------------------------------------------------------
# Coupling Torque
# ---------------------------------------------------------------------------

class CouplingTorqueInput(BaseModel):
    unit_system: Literal["english", "metric"]
    modulus_of_elasticity: float = Field(gt=0)
    outer_diameter: float = Field(gt=0)
    inner_diameter: float = Field(gt=0)
    interference_fit: float = Field(gt=0)
    friction_coefficient: float = Field(gt=0, le=1)
    axial_length: float = Field(gt=0)
    shaft_radius: float = Field(gt=0)
    percent_contact: float = Field(gt=0, le=1)
    operating_speed: float = Field(gt=0)
    safety_factor: float = Field(gt=0)

    @model_validator(mode="after")
    def _check_diameters(self):
        if self.inner_diameter >= self.outer_diameter:
            raise ValueError("inner_diameter (bore) must be smaller than outer_diameter (hub OD)")
        return self


class CouplingTorqueResult(BaseModel):
    hub_bore_ratio: float
    shrink_pressure: float
    torque: float
    torque_ft_lb: float | None  # English only
    horsepower: float
    kilowatts: float
    hp_with_safety: float
    kw_with_safety: float


# ---------------------------------------------------------------------------
# Coupling Draw
# ---------------------------------------------------------------------------

class CouplingDrawInput(BaseModel):
    unit_system: Literal["english", "metric"]
    # Optional taper calculation inputs
    large_end_diameter_taper: float | None = Field(default=None, gt=0)
    small_end_diameter: float | None = Field(default=None, gt=0)
    taper_length: float | None = Field(default=None, gt=0)
    # Draw calculation inputs
    large_end_diameter: float = Field(gt=0)
    taper: float = Field(gt=0)
    interference_ratio: float = Field(gt=0)


class CouplingDrawResult(BaseModel):
    calculated_taper: float | None
    interference_fit: float
    interference_fit_mils: float
    coupling_draw: float
    coupling_draw_mils: float


# ---------------------------------------------------------------------------
# Thrust Loading
# ---------------------------------------------------------------------------

class ThrustLoadingInput(BaseModel):
    unit_system: Literal["english", "metric"]
    bearing_od: float = Field(gt=0)
    bearing_id: float = Field(gt=0)
    num_pads: int = Field(gt=0)
    pad_arc_length: float = Field(gt=0)
    ram_diameter: float = Field(gt=0)
    desired_pad_loading: float = Field(gt=0)

    @model_validator(mode="after")
    def _check_diameters(self):
        if self.bearing_id >= self.bearing_od:
            raise ValueError("bearing_id must be smaller than bearing_od")
        return self


class ThrustLoadingResult(BaseModel):
    circumference: float
    total_pad_length: float
    pad_fill_ratio: float | None
    pad_fill_valid: bool
    bearing_area: float
    pad_area: float | None
    axial_load: float | None
    ram_area: float
    jack_pressure: float | None
