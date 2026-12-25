from typing import Literal

from pydantic import BaseModel, Field


class VibrationInput(BaseModel):
    frequency: float = Field(gt=0)
    frequency_unit: Literal["hz", "cpm"]
    unit_system: Literal["english", "metric"]
    source: Literal["displacement", "velocity", "acceleration"]
    amplitude: float = Field(ge=0)
    phase: float = Field(ge=0, lt=360)
    # Amplitude detection of the input (None = the source's usual one:
    # displacement p-p, velocity and acceleration pk) and of each result.
    input_detection: Literal["pk", "pp", "rms"] | None = None
    displacement_detection: Literal["pk", "pp", "rms"] = "pp"
    velocity_detection: Literal["pk", "pp", "rms"] = "pk"
    acceleration_detection: Literal["pk", "pp", "rms"] = "pk"
    # lag: phase lag (Bently Nevada / System 1); velocity is 90 deg behind displacement in
    # the numbers. lead: angles grow with time, velocity = displacement + 90 deg.
    phase_convention: Literal["lag", "lead"] = "lag"


class AmplitudePhase(BaseModel):
    amplitude: float
    phase: float
    unit: str


class ConversionResult(BaseModel):
    displacement: AmplitudePhase
    velocity: AmplitudePhase
    acceleration: AmplitudePhase
    displacement_alt: AmplitudePhase
    velocity_alt: AmplitudePhase
    acceleration_alt: AmplitudePhase
