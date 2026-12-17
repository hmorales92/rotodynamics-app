"""Export input/output cases from the Python engines for the TypeScript mirror tests.

The frontend runs its calculations in TypeScript (frontend/src/lib/*Engine.ts),
mirroring the Python engines. This script writes a JSON file with a set of
inputs and the Python results; `npm test` (vitest) feeds the same inputs to the
TypeScript engines and checks they give the same numbers.

Run from backend/ after changing any engine:

    python scripts/export_engine_fixtures.py

tests/test_engine_fixtures.py fails if the JSON is out of date.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from app.modules.balancing.engine import (  # noqa: E402
    calculate_single_plane,
    calculate_three_plane,
    calculate_two_plane,
    split_weight,
)
from app.modules.balancing.models import (  # noqa: E402
    SinglePlaneInput,
    SplitWeightInput,
    ThreePlaneInput,
    TwoPlaneInput,
)
from app.modules.coupling.engine import (  # noqa: E402
    calculate_coupling_draw,
    calculate_coupling_torque,
    calculate_thrust_loading,
)
from app.modules.coupling.models import (  # noqa: E402
    CouplingDrawInput,
    CouplingTorqueInput,
    ThrustLoadingInput,
)
from app.modules.vibration_vector.engine import calculate as calculate_vibration  # noqa: E402
from app.modules.vibration_vector.models import VibrationInput  # noqa: E402

FIXTURE_PATH = BACKEND.parent / "frontend" / "src" / "lib" / "__fixtures__" / "engine-cases.json"


def v(m: float, a: float) -> dict:
    return {"magnitude": m, "angle": a}


def vibration_cases() -> list[dict]:
    cases = []
    for unit in ("english", "metric"):
        for freq_unit, freq in (("hz", 60.0), ("cpm", 3600.0)):
            for source, amp in (("displacement", 2.0), ("velocity", 0.35), ("acceleration", 1.2)):
                for phase in (0.0, 45.0, 90.0, 160.0, 270.0, 359.5):
                    cases.append(dict(frequency=freq, frequency_unit=freq_unit, unit_system=unit,
                                      source=source, amplitude=amp, phase=phase))
    return cases


SINGLE = [
    dict(unit_system="english", speed_rpm=3600, radius=6.0, rotor_weight=500.0,
         slow_roll=v(0.5, 180.0), initial_vibration=v(3.0, 45.0), vibration_with_cal=v(5.0, 80.0),
         cal_weight=10.0, cal_weight_angle=0.0),
    dict(unit_system="english", speed_rpm=1800, radius=4.5, rotor_weight=300.0,
         slow_roll=v(0.0, 0.0), initial_vibration=v(4.2, 300.0), vibration_with_cal=v(2.1, 10.0),
         cal_weight=-6.0, cal_weight_angle=30.0),
    dict(unit_system="metric", speed_rpm=3000, radius=150.0, rotor_weight=250.0,
         slow_roll=v(8.0, 90.0), initial_vibration=v(75.0, 135.0), vibration_with_cal=v(120.0, 170.0),
         cal_weight=25.0, cal_weight_angle=270.0),
]

_TWO_BASE = dict(unit_system="english", speed_rpm=3600, radius_plane1=6.0, radius_plane2=8.0,
                 rotor_weight=1000.0, slow_roll_1=v(0.2, 10.0), slow_roll_2=v(0.3, 200.0),
                 initial_vib_1=v(3.0, 30.0), initial_vib_2=v(2.5, 120.0),
                 vib_cal_plane1_probe1=v(5.0, 60.0), vib_cal_plane1_probe2=v(3.0, 150.0),
                 vib_cal_plane2_probe1=v(4.0, 45.0), vib_cal_plane2_probe2=v(4.5, 100.0),
                 cal_weight_1=10.0, cal_weight_1_angle=0.0, cal_weight_2=8.0, cal_weight_2_angle=90.0)
TWO = [dict(_TWO_BASE, variant=var) for var in ("A", "B", "C")] + [
    dict(_TWO_BASE, variant="A", unit_system="metric", radius_plane1=150.0, radius_plane2=200.0,
         cal_weight_2=-12.0),
]

THREE = [
    dict(unit_system="english", speed_rpm=3600, radius_plane1=6.0, radius_plane2=8.0, radius_plane3=5.0,
         rotor_weight=2000.0, slow_roll_1=v(0.0, 0.0), slow_roll_2=v(0.0, 0.0), slow_roll_3=v(0.0, 0.0),
         initial_vib_1=v(3.0, 30.0), initial_vib_2=v(2.5, 120.0), initial_vib_3=v(4.0, 210.0),
         b11=v(5.0, 60.0), b21=v(3.5, 150.0), b31=v(6.0, 240.0),
         b12=v(4.0, 45.0), b22=v(4.5, 100.0), b32=v(3.0, 190.0),
         b13=v(3.5, 70.0), b23=v(2.0, 160.0), b33=v(5.5, 250.0),
         cal_weight_1=10.0, cal_weight_1_angle=0.0, cal_weight_2=8.0, cal_weight_2_angle=90.0,
         cal_weight_3=12.0, cal_weight_3_angle=45.0),
    dict(unit_system="metric", speed_rpm=3000, radius_plane1=150.0, radius_plane2=200.0, radius_plane3=120.0,
         rotor_weight=900.0, slow_roll_1=v(5.0, 20.0), slow_roll_2=v(4.0, 100.0), slow_roll_3=v(6.0, 330.0),
         initial_vib_1=v(60.0, 80.0), initial_vib_2=v(45.0, 200.0), initial_vib_3=v(70.0, 300.0),
         b11=v(90.0, 100.0), b21=v(50.0, 210.0), b31=v(72.0, 305.0),
         b12=v(66.0, 70.0), b22=v(80.0, 230.0), b32=v(75.0, 290.0),
         b13=v(62.0, 85.0), b23=v(48.0, 190.0), b33=v(95.0, 320.0),
         cal_weight_1=20.0, cal_weight_1_angle=0.0, cal_weight_2=-15.0, cal_weight_2_angle=120.0,
         cal_weight_3=25.0, cal_weight_3_angle=240.0),
]

TORQUE = [
    dict(unit_system="english", modulus_of_elasticity=29_500_000, outer_diameter=9.0, inner_diameter=5.118,
         interference_fit=0.01, friction_coefficient=0.15, axial_length=6.0, shaft_radius=2.2,
         percent_contact=0.95, operating_speed=9180, safety_factor=1.75),
    dict(unit_system="metric", modulus_of_elasticity=203_400_000_000, outer_diameter=228.6,
         inner_diameter=129.997, interference_fit=0.254, friction_coefficient=0.15, axial_length=152.4,
         shaft_radius=55.88, percent_contact=0.95, operating_speed=9180, safety_factor=1.75),
]

DRAW = [
    dict(unit_system="english", large_end_diameter=3.0, taper=0.0417, interference_ratio=0.002),
    dict(unit_system="english", large_end_diameter=4.25, taper=0.0625, interference_ratio=0.0015,
         large_end_diameter_taper=4.25, small_end_diameter=3.875, taper_length=6.0),
    dict(unit_system="metric", large_end_diameter=110.0, taper=0.05, interference_ratio=0.002,
         large_end_diameter_taper=110.0, small_end_diameter=104.0, taper_length=120.0),
]

THRUST = [
    dict(unit_system="english", bearing_od=8.0, bearing_id=6.0, num_pads=12, pad_arc_length=1.75,
         ram_diameter=1.5, desired_pad_loading=200.0),
    dict(unit_system="english", bearing_od=8.0, bearing_id=6.0, num_pads=12, pad_arc_length=2.2,
         ram_diameter=1.5, desired_pad_loading=200.0),  # pad fill > 90 % -> invalid
    dict(unit_system="metric", bearing_od=200.0, bearing_id=150.0, num_pads=8, pad_arc_length=60.0,
         ram_diameter=40.0, desired_pad_loading=14.0),
]


SPLIT = [
    dict(magnitude=10.0, angle=50.0, num_holes=8, first_hole_angle=0.0),
    dict(magnitude=7.5, angle=359.0, num_holes=6, first_hole_angle=0.0),
    dict(magnitude=12.0, angle=15.0, num_holes=12, first_hole_angle=20.0),
    dict(magnitude=5.0, angle=90.0, num_holes=4, first_hole_angle=0.0),
]


def build() -> dict:
    def run(fn, model, inputs):
        return [{"input": inp, "output": fn(model(**inp)).model_dump()} for inp in inputs]

    return {
        "_comment": "Generated by backend/scripts/export_engine_fixtures.py - do not edit by hand.",
        "vibration": run(calculate_vibration, VibrationInput, vibration_cases()),
        "single_plane": run(calculate_single_plane, SinglePlaneInput, SINGLE),
        "two_plane": run(calculate_two_plane, TwoPlaneInput, TWO),
        "three_plane": run(calculate_three_plane, ThreePlaneInput, THREE),
        "split_weight": run(split_weight, SplitWeightInput, SPLIT),
        "coupling_torque": run(calculate_coupling_torque, CouplingTorqueInput, TORQUE),
        "coupling_draw": run(calculate_coupling_draw, CouplingDrawInput, DRAW),
        "thrust_loading": run(calculate_thrust_loading, ThrustLoadingInput, THRUST),
    }


def render() -> str:
    return json.dumps(build(), indent=1, ensure_ascii=False) + "\n"


if __name__ == "__main__":
    FIXTURE_PATH.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE_PATH.write_text(render(), encoding="utf-8")
    print(f"Wrote {FIXTURE_PATH}")
