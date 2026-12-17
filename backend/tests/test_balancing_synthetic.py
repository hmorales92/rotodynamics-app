"""Ground-truth tests for the influence-coefficient balancing solvers.

A "synthetic rotor" is built from a known sensitivity matrix S and a known
unbalance U. The readings a field balancer would take are generated from the
linear model (vibration = runout + S · weights), fed to the engine, and the
engine must recover U. This checks the mathematics independently of the
Excel workbook, so it catches errors such as a wrong Cramer's-rule cofactor.
"""

import cmath
import math

import pytest

from app.modules.balancing.engine import (
    calculate_single_plane,
    calculate_three_plane,
    calculate_two_plane,
)
from app.modules.balancing.models import (
    PolarVector,
    SinglePlaneInput,
    ThreePlaneInput,
    TwoPlaneInput,
)


def cx(mag: float, ang: float) -> complex:
    return cmath.rect(mag, math.radians(ang))


def pv(z: complex) -> PolarVector:
    mag = abs(z)
    ang = math.degrees(cmath.phase(z)) % 360.0 if mag > 0 else 0.0
    if ang >= 360.0:
        ang = 0.0
    return PolarVector(magnitude=mag, angle=ang)


def to_cx(v: PolarVector) -> complex:
    return cx(v.magnitude, v.angle)


def matvec(S, w):
    return [sum(S[i][j] * w[j] for j in range(len(w))) for i in range(len(S))]


def assert_close(z_engine: complex, z_true: complex, scale: float):
    # Engine outputs are rounded to 4 decimals / 0.01°, so compare with a
    # tolerance relative to the size of the vectors involved.
    assert abs(z_engine - z_true) <= 2e-3 * scale


# Sensitivity matrices (vibration units per gram) and unbalances (grams)
S1 = cx(0.21, 35.0)
U1 = cx(14.0, 250.0)

S2 = [[cx(0.20, 30.0), cx(0.08, 110.0)],
      [cx(0.07, 200.0), cx(0.25, 75.0)]]
U2 = [cx(12.0, 40.0), cx(9.0, 300.0)]

S3 = [[cx(0.20, 30.0), cx(0.06, 110.0), cx(0.03, 250.0)],
      [cx(0.07, 200.0), cx(0.25, 75.0), cx(0.05, 15.0)],
      [cx(0.02, 320.0), cx(0.09, 160.0), cx(0.18, 95.0)]]
U3 = [cx(12.0, 40.0), cx(9.0, 300.0), cx(15.0, 170.0)]

RUNOUT = [cx(0.3, 15.0), cx(0.2, 200.0), cx(0.25, 300.0)]


@pytest.mark.parametrize("unit_system", ["english", "metric"])
@pytest.mark.parametrize("cal", [(10.0, 0.0), (-8.0, 135.0)])
def test_single_plane_recovers_unbalance(unit_system, cal):
    w = cx(abs(cal[0]), cal[1] if cal[0] > 0 else cal[1] + 180.0)
    a = RUNOUT[0] + S1 * U1
    b = a + S1 * w
    r = calculate_single_plane(SinglePlaneInput(
        unit_system=unit_system, speed_rpm=3600, radius=6.0, rotor_weight=500.0,
        slow_roll=pv(RUNOUT[0]), initial_vibration=pv(a), vibration_with_cal=pv(b),
        cal_weight=cal[0], cal_weight_angle=cal[1],
    ))
    assert_close(to_cx(r.unbalance), U1, abs(U1))
    assert_close(to_cx(r.weight_add), -U1, abs(U1))
    assert_close(to_cx(r.sensitivity), S1, abs(S1))
    # Trial effect ratio = |C| / |Ac| = |S·W| / |S·U|
    assert r.trial_effect_ratio == pytest.approx(abs(w) / abs(U1), rel=2e-3)


@pytest.mark.parametrize("variant", ["A", "B", "C"])
def test_two_plane_recovers_unbalance(variant):
    w1, w2 = cx(10.0, 0.0), cx(8.0, 90.0)
    e = RUNOUT[:2]
    a = [e[i] + matvec(S2, U2)[i] for i in range(2)]
    if variant == "A":   # each weight alone
        b_p1 = [a[i] + S2[i][0] * w1 for i in range(2)]
        b_p2 = [a[i] + S2[i][1] * w2 for i in range(2)]
    elif variant == "B":  # W1, then W2 added with W1 left in
        b_p1 = [a[i] + S2[i][0] * w1 for i in range(2)]
        b_p2 = [b_p1[i] + S2[i][1] * w2 for i in range(2)]
    else:                 # W2, then W1 added with W2 left in
        b_p2 = [a[i] + S2[i][1] * w2 for i in range(2)]
        b_p1 = [b_p2[i] + S2[i][0] * w1 for i in range(2)]

    r = calculate_two_plane(TwoPlaneInput(
        unit_system="english", variant=variant, speed_rpm=3600,
        radius_plane1=6.0, radius_plane2=8.0, rotor_weight=1000.0,
        slow_roll_1=pv(e[0]), slow_roll_2=pv(e[1]),
        initial_vib_1=pv(a[0]), initial_vib_2=pv(a[1]),
        vib_cal_plane1_probe1=pv(b_p1[0]), vib_cal_plane1_probe2=pv(b_p1[1]),
        vib_cal_plane2_probe1=pv(b_p2[0]), vib_cal_plane2_probe2=pv(b_p2[1]),
        cal_weight_1=10.0, cal_weight_1_angle=0.0,
        cal_weight_2=8.0, cal_weight_2_angle=90.0,
    ))
    for got, true in [(r.unbalance_1, U2[0]), (r.unbalance_2, U2[1])]:
        assert_close(to_cx(got), true, abs(true))
    for got, true in [(r.weight_add_1, U2[0]), (r.weight_add_2, U2[1])]:
        assert_close(to_cx(got), -true, abs(true))
    assert 0.0 < r.condition_index <= 1.0


def _three_plane_case(S, U, weights):
    e = RUNOUT
    a = [e[i] + matvec(S, U)[i] for i in range(3)]
    b = {}
    for j, w in enumerate(weights):
        for i in range(3):
            b[f"b{i + 1}{j + 1}"] = pv(a[i] + S[i][j] * w)
    return ThreePlaneInput(
        unit_system="english", speed_rpm=3600,
        radius_plane1=6.0, radius_plane2=8.0, radius_plane3=5.0, rotor_weight=2000.0,
        slow_roll_1=pv(e[0]), slow_roll_2=pv(e[1]), slow_roll_3=pv(e[2]),
        initial_vib_1=pv(a[0]), initial_vib_2=pv(a[1]), initial_vib_3=pv(a[2]),
        cal_weight_1=10.0, cal_weight_1_angle=0.0,
        cal_weight_2=8.0, cal_weight_2_angle=90.0,
        cal_weight_3=12.0, cal_weight_3_angle=45.0,
        **b,
    )


def test_three_plane_recovers_unbalance():
    weights = [cx(10.0, 0.0), cx(8.0, 90.0), cx(12.0, 45.0)]
    r = calculate_three_plane(_three_plane_case(S3, U3, weights))
    for got, true in [(r.unbalance_1, U3[0]), (r.unbalance_2, U3[1]), (r.unbalance_3, U3[2])]:
        assert_close(to_cx(got), true, abs(true))
    for got, true in [(r.weight_add_1, U3[0]), (r.weight_add_2, U3[1]), (r.weight_add_3, U3[2])]:
        assert_close(to_cx(got), -true, abs(true))
    assert 0.0 < r.condition_index <= 1.0


def test_three_plane_solution_satisfies_linear_system():
    """For arbitrary readings, S · U must reproduce the compensated vibration."""
    from tests.test_balancing import TestThreePlane

    case = TestThreePlane()
    case.setup_method()
    r = case.result
    S = [[to_cx(getattr(r, f"s{i}{j}")) for j in (1, 2, 3)] for i in (1, 2, 3)]
    A = [to_cx(r.a1c), to_cx(r.a2c), to_cx(r.a3c)]
    U = [to_cx(r.unbalance_1), to_cx(r.unbalance_2), to_cx(r.unbalance_3)]
    residual = [abs(x - y) for x, y in zip(matvec(S, U), A)]
    # Before the fix the residuals were 4-7 units for vibrations of 2.5-4.
    assert max(residual) < 5e-3


def test_condition_index_detects_nearly_dependent_planes():
    # Plane 2 response almost identical to plane 1 -> nearly singular system
    S_bad = [[cx(0.20, 30.0), cx(0.20, 31.0)],
             [cx(0.10, 200.0), cx(0.10, 201.0)]]
    w1, w2 = cx(10.0, 0.0), cx(10.0, 0.0)
    a = matvec(S_bad, U2)
    zero = PolarVector(magnitude=0.0, angle=0.0)
    r = calculate_two_plane(TwoPlaneInput(
        unit_system="english", variant="A", speed_rpm=3600,
        radius_plane1=6.0, radius_plane2=6.0, rotor_weight=1000.0,
        slow_roll_1=zero, slow_roll_2=zero,
        initial_vib_1=pv(a[0]), initial_vib_2=pv(a[1]),
        vib_cal_plane1_probe1=pv(a[0] + S_bad[0][0] * w1),
        vib_cal_plane1_probe2=pv(a[1] + S_bad[1][0] * w1),
        vib_cal_plane2_probe1=pv(a[0] + S_bad[0][1] * w2),
        vib_cal_plane2_probe2=pv(a[1] + S_bad[1][1] * w2),
        cal_weight_1=10.0, cal_weight_1_angle=0.0,
        cal_weight_2=10.0, cal_weight_2_angle=0.0,
    ))
    assert r.condition_index < 0.05


def test_zero_calibration_weight_rejected():
    with pytest.raises(ValueError):
        SinglePlaneInput(
            unit_system="english", speed_rpm=3600, radius=6.0, rotor_weight=500.0,
            slow_roll=PolarVector(magnitude=0, angle=0),
            initial_vibration=PolarVector(magnitude=3, angle=45),
            vibration_with_cal=PolarVector(magnitude=5, angle=80),
            cal_weight=0.0, cal_weight_angle=0.0,
        )


def test_result_angles_never_360():
    # An unbalance whose angle rounds to 360.00 must be reported as 0.00
    S = cx(0.2, 0.0)
    U = cx(10.0, 359.999)
    a = S * U
    b = a + S * cx(10.0, 0.0)
    r = calculate_single_plane(SinglePlaneInput(
        unit_system="english", speed_rpm=3600, radius=6.0, rotor_weight=500.0,
        slow_roll=PolarVector(magnitude=0, angle=0),
        initial_vibration=pv(a), vibration_with_cal=pv(b),
        cal_weight=10.0, cal_weight_angle=0.0,
    ))
    for v in (r.unbalance, r.weight_add, r.sensitivity, r.initial_compensated):
        assert 0.0 <= v.angle < 360.0


# ---------------------------------------------------------------------------
# Trial weight left installed, and weight splitting
# ---------------------------------------------------------------------------

def test_keep_trial_weight_adds_only_the_difference():
    w = cx(10.0, 0.0)
    a = S1 * U1
    b = a + S1 * w
    zero = PolarVector(magnitude=0.0, angle=0.0)
    r = calculate_single_plane(SinglePlaneInput(
        unit_system="english", speed_rpm=3600, radius=6.0, rotor_weight=500.0,
        slow_roll=zero, initial_vibration=pv(a), vibration_with_cal=pv(b),
        cal_weight=10.0, cal_weight_angle=0.0,
    ))
    # trial + extra = full correction  ->  extra = -U - W
    assert_close(to_cx(r.weight_add_keep_trial), -U1 - w, abs(U1))


@pytest.mark.parametrize("magnitude,angle,holes,first", [
    (10.0, 50.0, 8, 0.0),
    (7.5, 359.0, 6, 0.0),
    (12.0, 15.0, 12, 20.0),   # angle before hole 1 -> wraps to last/first holes
    (5.0, 90.0, 4, 0.0),      # exactly on a hole
])
def test_split_weight_vector_sum(magnitude, angle, holes, first):
    from app.modules.balancing.engine import split_weight
    from app.modules.balancing.models import SplitWeightInput

    r = split_weight(SplitWeightInput(magnitude=magnitude, angle=angle,
                                      num_holes=holes, first_hole_angle=first))
    assert r.weight_1 >= 0 and r.weight_2 >= 0
    total = cx(r.weight_1, r.hole_1_angle) + cx(r.weight_2, r.hole_2_angle)
    assert_close(total, cx(magnitude, angle), magnitude)
    assert r.hole_2 == r.hole_1 % holes + 1


def test_split_weight_endpoint():
    from fastapi.testclient import TestClient
    from app.main import app

    res = TestClient(app).post("/api/v1/balancing/split-weight", json={
        "magnitude": 10.0, "angle": 50.0, "num_holes": 8, "first_hole_angle": 0.0})
    assert res.status_code == 200
    data = res.json()
    assert (data["hole_1"], data["hole_2"]) == (2, 3)
