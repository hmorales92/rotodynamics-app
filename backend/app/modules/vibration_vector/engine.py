import math

from app.modules.vibration_vector.constants import CONSTANTS, UNIT_FACTORS
from app.modules.vibration_vector.models import (
    AmplitudePhase,
    ConversionResult,
    VibrationInput,
)

# ---------------------------------------------------------------------------
# Amplitude conversions
# ---------------------------------------------------------------------------

def disp_to_vel(freq: float, disp: float, k_dv: float) -> float:
    return freq * disp / k_dv


def disp_to_accel(freq: float, disp: float, k_da: float) -> float:
    return disp * (freq / k_da) ** 2


def vel_to_disp(freq: float, vel: float, k_dv: float) -> float:
    return k_dv * vel / freq


def vel_to_accel(freq: float, vel: float, k_va: float) -> float:
    return vel * freq / k_va


def accel_to_disp(freq: float, accel: float, k_da: float) -> float:
    return accel * (k_da / freq) ** 2


def accel_to_vel(freq: float, accel: float, k_va: float) -> float:
    return k_va * accel / freq

# ---------------------------------------------------------------------------
# Phase wrapping
# ---------------------------------------------------------------------------

def phase_add_90(angle: float) -> float:
    """Displacement → Velocity phase shift (+90° lead)."""
    # "< 90" (not "<= 90") so that 90° maps to 0° instead of 360°
    return angle + 270.0 if angle < 90.0 else angle - 90.0


def phase_add_180(angle: float) -> float:
    """Displacement → Acceleration phase shift (+180°)."""
    return angle + 180.0 if angle < 180.0 else angle - 180.0


def phase_sub_90(angle: float) -> float:
    """Velocity → Displacement phase shift (-90° lag)."""
    return angle - 270.0 if angle >= 270.0 else angle + 90.0

# ---------------------------------------------------------------------------
# Unit labels
# ---------------------------------------------------------------------------

BASE_UNITS = {
    "english": {"displacement": "Mils", "velocity": "IPS", "acceleration": "G's"},
    "metric": {"displacement": "µm", "velocity": "mm/s", "acceleration": "m/s²"},
}
DETECTION_LABEL = {"pp": "p-p", "pk": "pk", "rms": "rms"}

# The conversion constants work with displacement p-p and velocity/acceleration pk
STANDARD_DETECTION = {"displacement": "pp", "velocity": "pk", "acceleration": "pk"}

# Peak value = reading * factor (pure sine wave)
TO_PEAK = {"pk": 1.0, "pp": 0.5, "rms": math.sqrt(2.0)}


def change_detection(value: float, from_det: str, to_det: str) -> float:
    """Convert an amplitude between peak, peak-to-peak and RMS (sine wave)."""
    return value * TO_PEAK[from_det] / TO_PEAK[to_det]


def unit_label(unit_system: str, quantity: str, detection: str) -> str:
    return f"{BASE_UNITS[unit_system][quantity]} {DETECTION_LABEL[detection]}"


# Default labels (usual detections), kept for reference
UNITS = {
    sys: {q: unit_label(sys, q, STANDARD_DETECTION[q]) for q in STANDARD_DETECTION}
    for sys in BASE_UNITS
}

# ---------------------------------------------------------------------------
# Orchestrator
# ---------------------------------------------------------------------------

def _mirror(angle: float) -> float:
    """Lead <-> lag phase: angle -> 360 - angle (0 stays 0)."""
    return (360.0 - angle) % 360.0


def calculate(inp: VibrationInput) -> ConversionResult:
    k = CONSTANTS[(inp.unit_system, inp.frequency_unit)]
    k_dv, k_da, k_va = k["dv"], k["da"], k["va"]
    f = inp.frequency
    std = STANDARD_DETECTION[inp.source]
    amp = change_detection(inp.amplitude, inp.input_detection or std, std)
    lead = inp.phase_convention == "lead"
    ph = _mirror(inp.phase) if lead else inp.phase

    if inp.source == "displacement":
        d_amp, d_ph = amp, ph
        v_amp = disp_to_vel(f, amp, k_dv)
        v_ph = phase_add_90(ph)
        a_amp = disp_to_accel(f, amp, k_da)
        a_ph = phase_add_180(ph)
    elif inp.source == "velocity":
        v_amp, v_ph = amp, ph
        d_amp = vel_to_disp(f, amp, k_dv)
        d_ph = phase_sub_90(ph)
        a_amp = vel_to_accel(f, amp, k_va)
        a_ph = phase_add_90(ph)
    else:  # acceleration
        a_amp, a_ph = amp, ph
        d_amp = accel_to_disp(f, amp, k_da)
        d_ph = phase_add_180(ph)
        v_amp = accel_to_vel(f, amp, k_va)
        v_ph = phase_sub_90(ph)

    if lead:
        d_ph, v_ph, a_ph = _mirror(d_ph), _mirror(v_ph), _mirror(a_ph)

    det = {"displacement": inp.displacement_detection, "velocity": inp.velocity_detection,
           "acceleration": inp.acceleration_detection}
    d_amp = change_detection(d_amp, "pp", det["displacement"])
    v_amp = change_detection(v_amp, "pk", det["velocity"])
    a_amp = change_detection(a_amp, "pk", det["acceleration"])

    alt_sys = "metric" if inp.unit_system == "english" else "english"
    units = {q: unit_label(inp.unit_system, q, det[q]) for q in det}
    alt_units = {q: unit_label(alt_sys, q, det[q]) for q in det}

    # Alternate unit conversions
    if inp.unit_system == "english":
        d_alt = d_amp * UNIT_FACTORS["length"]
        v_alt = v_amp * UNIT_FACTORS["velocity"]
        a_alt = a_amp * UNIT_FACTORS["accel"]
    else:
        d_alt = d_amp / UNIT_FACTORS["length"]
        v_alt = v_amp / UNIT_FACTORS["velocity"]
        a_alt = a_amp / UNIT_FACTORS["accel"]

    return ConversionResult(
        displacement=AmplitudePhase(amplitude=round(d_amp, 4), phase=round(d_ph, 2), unit=units["displacement"]),
        velocity=AmplitudePhase(amplitude=round(v_amp, 4), phase=round(v_ph, 2), unit=units["velocity"]),
        acceleration=AmplitudePhase(amplitude=round(a_amp, 4), phase=round(a_ph, 2), unit=units["acceleration"]),
        displacement_alt=AmplitudePhase(amplitude=round(d_alt, 4), phase=round(d_ph, 2), unit=alt_units["displacement"]),
        velocity_alt=AmplitudePhase(amplitude=round(v_alt, 4), phase=round(v_ph, 2), unit=alt_units["velocity"]),
        acceleration_alt=AmplitudePhase(amplitude=round(a_alt, 4), phase=round(a_ph, 2), unit=alt_units["acceleration"]),
    )
