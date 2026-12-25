"""General influence-coefficient balancing (N planes x M points) and tolerances."""

import cmath
import math
import random

import pytest
from pydantic import ValidationError

from app.modules.balancing.engine import calculate_three_plane, calculate_two_plane
from app.modules.balancing.influence import calculate_influence, condition_index, least_squares
from app.modules.balancing.models import (
    InfluenceInput,
    PolarVector,
    ThreePlaneInput,
    ToleranceInput,
    TwoPlaneInput,
)
from app.modules.balancing.tolerance import calculate_tolerance


def c(m, a):
    return cmath.rect(m, math.radians(a))


def pv(z):
    return {"magnitude": abs(z), "angle": math.degrees(cmath.phase(z)) % 360}


def zc(v):
    return c(v.magnitude, v.angle)


def rotor(n, m, seed=0, runout=True):
    """Synthetic rotor: true S (m x n), initial A, runout E, trial weights W."""
    rnd = random.Random(seed)
    s = [[c(rnd.uniform(0.05, 0.5), rnd.uniform(0, 360)) for _ in range(n)] for _ in range(m)]
    a = [c(rnd.uniform(1, 6), rnd.uniform(0, 360)) for _ in range(m)]
    e = [c(rnd.uniform(0, 0.4), rnd.uniform(0, 360)) if runout else 0j for _ in range(m)]
    w = [c(rnd.uniform(5, 20), rnd.uniform(0, 360)) for _ in range(n)]
    return s, a, e, w


def build(s, a, e, w, mode="independent", **kw):
    m, n = len(s), len(s[0])
    points = []
    for i in range(m):
        runs, acc = [], a[i]
        for j in range(n):
            if mode == "cumulative":
                acc = acc + s[i][j] * w[j]
                runs.append(pv(acc + e[i]))
            else:
                runs.append(pv(a[i] + s[i][j] * w[j] + e[i]))
        points.append({"label": f"P{i + 1}", "slow_roll": pv(e[i]), "initial": pv(a[i] + e[i]), "trial_runs": runs})
    planes = [{"radius": 6.0 + j, "trial_weight": abs(w[j]), "trial_angle": math.degrees(cmath.phase(w[j])) % 360}
              for j in range(n)]
    return InfluenceInput(unit_system="english", speed_rpm=3600, rotor_weight=1000, planes=planes,
                          points=points, trial_mode=mode, **kw)


def exact_solution(s, a):
    return least_squares(s, [-z for z in a])


class TestSolver:
    def test_square_solution_cancels_vibration(self):
        for seed in range(20):
            s, a, e, w = rotor(3, 3, seed)
            r = calculate_influence(build(s, a, e, w))
            assert r.exact
            assert r.predicted_rms == pytest.approx(0, abs=2e-3)
            for j, z in enumerate(exact_solution(s, a)):
                assert abs(zc(r.correction[j]) - z) / abs(z) < 1e-3

    def test_overdetermined_recovers_true_correction(self):
        # 2 planes, 4 points (X and Y probe at each bearing), noise-free
        s, a0, e, w = rotor(2, 4, seed=3)
        u = [c(3, 40), c(2, 250)]  # true correction
        a = [-sum(s[i][j] * u[j] for j in range(2)) for i in range(4)]
        r = calculate_influence(build(s, a, e, w))
        assert not r.exact
        for j in range(2):
            assert abs(zc(r.correction[j]) - u[j]) < 2e-3
        assert r.predicted_rms == pytest.approx(0, abs=2e-3)

    def test_least_squares_is_a_minimum(self):
        s, a, e, w = rotor(2, 5, seed=7)
        r = calculate_influence(build(s, a, e, w))
        best = [zc(x) for x in r.correction]

        def rms(x):
            return math.sqrt(sum(abs(a[i] + sum(s[i][j] * x[j] for j in range(2))) ** 2 for i in range(5)) / 5)

        base = rms(best)
        assert base == pytest.approx(r.predicted_rms, rel=2e-3)
        for d in (0.2, 0.2j, -0.2, -0.2j):
            assert rms([best[0] + d, best[1]]) > base
            assert rms([best[0], best[1] + d]) > base

    def test_zero_weight_point_is_ignored(self):
        s, a, e, w = rotor(2, 3, seed=11)
        inp = build(s, a, e, w)
        inp.points[2].weight = 0
        r = calculate_influence(inp)
        sq = [row[:] for row in s[:2]]
        for j, z in enumerate(exact_solution(sq, a[:2])):
            assert abs(zc(r.correction[j]) - z) / abs(z) < 1e-3

    def test_cumulative_mode(self):
        s, a, e, w = rotor(3, 3, seed=5)
        r = calculate_influence(build(s, a, e, w, mode="cumulative"))
        for j, z in enumerate(exact_solution(s, a)):
            assert abs(zc(r.correction[j]) - z) / abs(z) < 1e-3

    def test_known_coefficients_one_shot(self):
        s, a, e, w = rotor(2, 2, seed=2)
        first = calculate_influence(build(s, a, e, w))
        inp = InfluenceInput(
            unit_system="english", speed_rpm=3600, planes=[{"radius": 6}, {"radius": 7}],
            points=[{"slow_roll": pv(e[i]), "initial": pv(a[i] + e[i])} for i in range(2)],
            coefficients=[[x.model_dump() for x in row] for row in first.coefficients],
        )
        r = calculate_influence(inp)
        assert r.trial_effect is None and r.correction_keep_trial is None
        for j in range(2):
            assert abs(zc(r.correction[j]) - zc(first.correction[j])) < 2e-3


class TestMatchesExcelCards:
    def test_two_plane_variants(self):
        base = dict(unit_system="english", speed_rpm=3600, radius_plane1=6.0, radius_plane2=8.0, rotor_weight=1000.0,
                    slow_roll_1=pv(c(0.2, 10)), slow_roll_2=pv(c(0.3, 200)),
                    initial_vib_1=pv(c(3, 30)), initial_vib_2=pv(c(2.5, 120)),
                    vib_cal_plane1_probe1=pv(c(5, 60)), vib_cal_plane1_probe2=pv(c(3, 150)),
                    vib_cal_plane2_probe1=pv(c(4, 45)), vib_cal_plane2_probe2=pv(c(4.5, 100)),
                    cal_weight_1=10.0, cal_weight_1_angle=0.0, cal_weight_2=8.0, cal_weight_2_angle=90.0)
        for variant, mode in (("A", "independent"), ("B", "cumulative")):
            old = calculate_two_plane(TwoPlaneInput(**base, variant=variant))
            new = calculate_influence(InfluenceInput(
                unit_system="english", speed_rpm=3600, rotor_weight=1000, trial_mode=mode,
                planes=[{"radius": 6, "trial_weight": 10, "trial_angle": 0}, {"radius": 8, "trial_weight": 8, "trial_angle": 90}],
                points=[
                    {"slow_roll": base["slow_roll_1"], "initial": base["initial_vib_1"],
                     "trial_runs": [base["vib_cal_plane1_probe1"], base["vib_cal_plane2_probe1"]]},
                    {"slow_roll": base["slow_roll_2"], "initial": base["initial_vib_2"],
                     "trial_runs": [base["vib_cal_plane1_probe2"], base["vib_cal_plane2_probe2"]]},
                ],
            ))
            for j, old_w in enumerate((old.weight_add_1, old.weight_add_2)):
                assert new.correction[j].magnitude == pytest.approx(old_w.magnitude, rel=1e-3)
                assert abs((new.correction[j].angle - old_w.angle + 180) % 360 - 180) < 0.05
            assert new.force[0] == pytest.approx(old.force_1, rel=1e-3)

    def test_three_plane(self):
        s, a, e, w = rotor(3, 3, seed=9)
        new = calculate_influence(build(s, a, e, w))
        d = dict(unit_system="english", speed_rpm=3600, rotor_weight=1000, radius_plane1=6, radius_plane2=7, radius_plane3=8)
        for i in range(3):
            d[f"slow_roll_{i + 1}"] = pv(e[i])
            d[f"initial_vib_{i + 1}"] = pv(a[i] + e[i])
            d[f"cal_weight_{i + 1}"] = abs(w[i])
            d[f"cal_weight_{i + 1}_angle"] = math.degrees(cmath.phase(w[i])) % 360
            for j in range(3):
                d[f"b{i + 1}{j + 1}"] = pv(a[i] + s[i][j] * w[j] + e[i])
        old = calculate_three_plane(ThreePlaneInput(**d))
        for j, old_w in enumerate((old.weight_add_1, old.weight_add_2, old.weight_add_3)):
            assert new.correction[j].magnitude == pytest.approx(old_w.magnitude, rel=1e-3)


class TestConventions:
    def test_consistent_conventions_give_same_answer(self):
        s, a, e, w = rotor(2, 2, seed=4)
        r1 = calculate_influence(build(s, a, e, w))
        r2 = calculate_influence(build(s, a, e, w, phase_convention="lead", weight_angle_direction="with"))
        for x, y in zip(r1.correction, r2.correction):
            assert x == y

    def test_mismatched_weight_direction_mirrors_weights(self):
        # Same physical rotor, but trial and correction angles measured the other way
        s, a, e, w = rotor(2, 2, seed=4)
        ref = calculate_influence(build(s, a, e, w))
        inp = build(s, a, e, w, weight_angle_direction="with")
        for pl in inp.planes:
            pl.trial_angle = (360 - pl.trial_angle) % 360
        r = calculate_influence(inp)
        for x, y in zip(ref.correction, r.correction):
            assert x.magnitude == pytest.approx(y.magnitude, rel=1e-3)
            assert abs(((360 - x.angle) - y.angle + 180) % 360 - 180) < 0.05


class TestTrialEffectAndVerification:
    def test_trial_effect(self):
        s, a, e, w = rotor(2, 2, seed=8)
        r = calculate_influence(build(s, a, e, w))
        for j in range(2):
            col = [s[i][j] * w[j] for i in range(2)]
            exp = math.sqrt(sum(abs(z) ** 2 for z in col) / 2) / math.sqrt(sum(abs(z) ** 2 for z in a) / 2)
            assert r.trial_effect[j] == pytest.approx(exp, rel=1e-3)

    def test_verification_trim(self):
        s, a, e, w = rotor(2, 3, seed=6)
        inp = build(s, a, e, w)
        first = calculate_influence(inp)
        # Residual equal to the prediction -> trim is ~zero
        for i, p in enumerate(inp.points):
            p.residual = PolarVector(**pv(zc(first.predicted_residual[i]) + e[i]))
        r = calculate_influence(inp)
        assert all(t.magnitude < 0.01 for t in r.trim_correction)
        # Correction had no effect (residual = initial) -> trim = full correction
        for i, p in enumerate(inp.points):
            p.residual = PolarVector(**pv(a[i] + e[i]))
        r = calculate_influence(inp)
        for x, y in zip(r.trim_correction, r.correction):
            assert x.magnitude == pytest.approx(y.magnitude, rel=1e-3)
        assert r.measured_rms == pytest.approx(r.initial_rms, rel=1e-3)
        assert r.residual_moment[0] == pytest.approx(r.unbalance_moment[0], rel=1e-3)


class TestTolerance:
    def test_api_and_iso(self):
        r = calculate_tolerance(ToleranceInput(unit_system="english", max_speed_rpm=10000, journal_load=1000,
                                               radius=5, iso_grade=2.5))
        assert r.api_oz_in == pytest.approx(0.4)
        assert r.api_moment == pytest.approx(0.4 * 28.3495, rel=1e-4)
        assert r.api_grams == pytest.approx(0.4 * 28.3495 / 5, rel=1e-4)
        m = calculate_tolerance(ToleranceInput(unit_system="metric", max_speed_rpm=3000, journal_load=1000,
                                               radius=200, iso_grade=2.5))
        assert m.iso_moment == pytest.approx(9549.3 * 2.5 * 1000 / 3000, rel=1e-4)
        assert m.api_moment == pytest.approx(6350 * 1000 / 3000, rel=1e-3)
        assert m.api_oz_in is None

    def test_english_and_metric_agree(self):
        e = calculate_tolerance(ToleranceInput(unit_system="english", max_speed_rpm=3600, journal_load=2204.62,
                                               radius=10, iso_grade=1))
        m = calculate_tolerance(ToleranceInput(unit_system="metric", max_speed_rpm=3600, journal_load=1000,
                                               radius=254, iso_grade=1))
        assert e.api_moment * 25.4 == pytest.approx(m.api_moment, rel=1e-4)
        assert e.iso_moment * 25.4 == pytest.approx(m.iso_moment, rel=1e-4)
        assert e.api_grams == pytest.approx(m.api_grams, rel=1e-4)

    def test_trial_weight_force(self):
        r = calculate_tolerance(ToleranceInput(unit_system="english", max_speed_rpm=4000, journal_load=1000,
                                               radius=10, trial_force_fraction=0.1))
        # F = W * R * (4000/4000)^2 = 100 lb -> W = 10 g
        assert r.trial_weight == pytest.approx(10.0)
        assert r.trial_force == pytest.approx(100.0)

    def test_influence_tolerance_per_plane(self):
        s, a, e, w = rotor(2, 2, seed=1)
        inp = build(s, a, e, w, max_speed_rpm=10000, iso_grade=2.5)
        inp.planes[0].journal_load = 1000
        r = calculate_influence(inp)
        assert r.tolerance[0].api == pytest.approx(0.4 * 28.3495, rel=1e-4)
        assert r.tolerance[1].api is None


class TestValidation:
    def test_fewer_points_than_planes(self):
        with pytest.raises(ValidationError):
            InfluenceInput(unit_system="english", speed_rpm=3600, planes=[{"radius": 1}, {"radius": 1}],
                           points=[{"initial": pv(c(1, 0)), "trial_runs": [pv(c(1, 0)), pv(c(1, 0))]}])

    def test_wrong_number_of_trial_runs(self):
        with pytest.raises(ValidationError):
            InfluenceInput(unit_system="english", speed_rpm=3600, planes=[{"radius": 1}],
                           points=[{"initial": pv(c(1, 0)), "trial_runs": []}])

    def test_singular(self):
        inp = InfluenceInput(unit_system="english", speed_rpm=3600,
                             planes=[{"radius": 1, "trial_weight": 1}, {"radius": 1, "trial_weight": 1}],
                             points=[{"initial": pv(c(1, 0)), "trial_runs": [pv(c(2, 0)), pv(c(2, 0))]},
                                     {"initial": pv(c(1, 90)), "trial_runs": [pv(c(1, 90) + 1), pv(c(1, 90) + 1)]}])
        with pytest.raises(ValueError):
            calculate_influence(inp)

    def test_condition_index_bounds(self):
        assert condition_index([[1, 0], [0, 1]]) == pytest.approx(1.0)
        assert condition_index([[1, 1], [1, 1.0001]]) < 0.01
