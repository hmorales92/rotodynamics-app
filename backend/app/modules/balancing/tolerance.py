"""Permissible residual unbalance (API 617 / API 684 and ISO 21940-11) and trial-weight size.

API (4W/N):  U [oz·in] = 4 · W [lb] / N [rpm]   (SI form: U [g·mm] = 6350 · W [kg] / N)
ISO grade G: U [g·mm] = 1000 · G [mm/s] · m [kg] / ω [rad/s] = 9549.3 · G · m / N

W (or m) is the static load carried at the bearing next to the correction plane.
Trial weight: the weight whose unbalance force is a chosen fraction of that load,
using the same force formula as the balancing sheets, F = W_g · R · (RPM / K)².
"""

import math

from app.modules.balancing.constants import FORCE_CONSTANTS
from app.modules.balancing.models import ToleranceInput, ToleranceResult

G_PER_OZ = 28.349523125
MM_PER_IN = 25.4
KG_PER_LB = 0.45359237


def api_moment(unit_system: str, journal_load: float, max_speed_rpm: float) -> float:
    """API 4W/N tolerance as g·in (English, load in lb) or g·mm (metric, load in kg)."""
    if unit_system == "english":
        return 4.0 * journal_load / max_speed_rpm * G_PER_OZ
    load_lb = journal_load / KG_PER_LB
    return 4.0 * load_lb / max_speed_rpm * G_PER_OZ * MM_PER_IN


def iso_moment(unit_system: str, journal_load: float, max_speed_rpm: float, grade: float) -> float:
    """ISO 21940-11 tolerance as g·in (English, mass in lb) or g·mm (metric, mass in kg)."""
    omega = 2.0 * math.pi * max_speed_rpm / 60.0
    mass_kg = journal_load * KG_PER_LB if unit_system == "english" else journal_load
    u_gmm = 1000.0 * grade * mass_kg / omega
    return u_gmm / MM_PER_IN if unit_system == "english" else u_gmm


def trial_weight(unit_system: str, journal_load: float, radius: float, speed_rpm: float,
                 fraction: float) -> float:
    """Grams that give an unbalance force of `fraction` x journal load at `radius`."""
    k = FORCE_CONSTANTS[unit_system]
    return fraction * journal_load / (radius * (speed_rpm / k) ** 2)


def calculate_tolerance(inp: ToleranceInput) -> ToleranceResult:
    api = api_moment(inp.unit_system, inp.journal_load, inp.max_speed_rpm)
    iso = iso_moment(inp.unit_system, inp.journal_load, inp.max_speed_rpm, inp.iso_grade)
    speed = inp.trial_speed_rpm or inp.max_speed_rpm
    tw = trial_weight(inp.unit_system, inp.journal_load, inp.radius, speed, inp.trial_force_fraction)
    return ToleranceResult(
        api_moment=round(api, 4),
        api_grams=round(api / inp.radius, 4),
        api_oz_in=round(4.0 * inp.journal_load / inp.max_speed_rpm, 4) if inp.unit_system == "english" else None,
        iso_moment=round(iso, 4),
        iso_grams=round(iso / inp.radius, 4),
        trial_weight=round(tw, 4),
        trial_force=round(inp.trial_force_fraction * inp.journal_load, 4),
    )
