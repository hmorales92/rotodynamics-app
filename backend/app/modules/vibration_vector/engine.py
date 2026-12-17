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

UNITS = {
    # Displacement is peak-to-peak; velocity and acceleration are peak (0-pk)
    "english": {"displacement": "Mils p-p", "velocity": "IPS pk", "acceleration": "G's pk"},
    "metric": {"displacement": "µm p-p", "velocity": "mm/s pk", "acceleration": "m/s² pk"},
}

# ---------------------------------------------------------------------------
# Orchestrator
# ---------------------------------------------------------------------------

def calculate(inp: VibrationInput) -> ConversionResult:
    k = CONSTANTS[(inp.unit_system, inp.frequency_unit)]
    k_dv, k_da, k_va = k["dv"], k["da"], k["va"]
    f = inp.frequency
    amp = inp.amplitude
    ph = inp.phase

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

    units = UNITS[inp.unit_system]
    alt_sys = "metric" if inp.unit_system == "english" else "english"
    alt_units = UNITS[alt_sys]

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
