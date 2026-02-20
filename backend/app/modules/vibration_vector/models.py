from typing import Literal

from pydantic import BaseModel, Field


class VibrationInput(BaseModel):
    frequency: float = Field(gt=0)
    frequency_unit: Literal["hz", "cpm"]
    unit_system: Literal["english", "metric"]
    source: Literal["displacement", "velocity", "acceleration"]
    amplitude: float = Field(ge=0)
    phase: float = Field(ge=0, lt=360)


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
