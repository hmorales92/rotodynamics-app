import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.balancing.vector_math import (
    polar_to_rect,
    rect_to_polar,
    polar_add,
    polar_subtract,
    polar_multiply,
    polar_divide,
    normalize_angle,
    opposite_angle,
    equivalent_weight,
)
from app.modules.balancing.engine import (
    calculate_single_plane,
    calculate_two_plane,
    calculate_three_plane,
)
from app.modules.balancing.models import (
    PolarVector,
    SinglePlaneInput,
    TwoPlaneInput,
    ThreePlaneInput,
)

client = TestClient(app)


# ---------------------------------------------------------------------------
# Vector math unit tests
# ---------------------------------------------------------------------------

class TestPolarRectConversion:
    def test_roundtrip(self):
        mag, angle = 5.0, 53.13
        x, y = polar_to_rect(mag, angle)
        m2, a2 = rect_to_polar(x, y)
        assert m2 == pytest.approx(mag, rel=1e-4)
        assert a2 == pytest.approx(angle, rel=1e-3)

    def test_zero_vector(self):
        x, y = polar_to_rect(0, 45)
        assert x == pytest.approx(0, abs=1e-12)
        assert y == pytest.approx(0, abs=1e-12)
        m, a = rect_to_polar(0, 0)
        assert m == 0.0
        assert a == 0.0

    def test_known_values(self):
        # 1 @ 0 deg = (1, 0)
        x, y = polar_to_rect(1, 0)
        assert x == pytest.approx(1.0, abs=1e-10)
        assert y == pytest.approx(0.0, abs=1e-10)

        # 1 @ 90 deg = (0, 1)
        x, y = polar_to_rect(1, 90)
        assert x == pytest.approx(0.0, abs=1e-10)
        assert y == pytest.approx(1.0, abs=1e-10)

        # 1 @ 180 deg = (-1, 0)
        x, y = polar_to_rect(1, 180)
        assert x == pytest.approx(-1.0, abs=1e-10)
        assert y == pytest.approx(0.0, abs=1e-10)


class TestPolarArithmetic:
    def test_add(self):
        # 1@0 + 1@90 = sqrt(2) @ 45
        m, a = polar_add(1, 0, 1, 90)
        assert m == pytest.approx(1.4142, rel=1e-3)
        assert a == pytest.approx(45.0, rel=1e-3)

    def test_subtract(self):
        # 2@0 - 1@0 = 1@0
        m, a = polar_subtract(2, 0, 1, 0)
        assert m == pytest.approx(1.0, rel=1e-4)
        assert a == pytest.approx(0.0, abs=1e-4)

    def test_subtract_opposite(self):
        # 1@0 - 1@180 = 2@0
        m, a = polar_subtract(1, 0, 1, 180)
        assert m == pytest.approx(2.0, rel=1e-4)
        assert a % 360 == pytest.approx(0.0, abs=0.01)

    def test_multiply(self):
        m, a = polar_multiply(3, 30, 2, 60)
        assert m == pytest.approx(6.0, rel=1e-4)
        assert a == pytest.approx(90.0, rel=1e-4)

    def test_divide(self):
        m, a = polar_divide(6, 90, 2, 60)
        assert m == pytest.approx(3.0, rel=1e-4)
        assert a == pytest.approx(30.0, rel=1e-4)

    def test_divide_by_zero(self):
        m, a = polar_divide(6, 90, 0, 0)
        assert m == 0.0
        assert a == 0.0


class TestAngleHelpers:
    def test_normalize(self):
        assert normalize_angle(370) == pytest.approx(10.0)
        assert normalize_angle(-10) == pytest.approx(350.0)
        assert normalize_angle(0) == pytest.approx(0.0)
        assert normalize_angle(360) == pytest.approx(0.0)

    def test_opposite(self):
        assert opposite_angle(0) == pytest.approx(180.0)
        assert opposite_angle(90) == pytest.approx(270.0)
        assert opposite_angle(200) == pytest.approx(20.0)

    def test_equivalent_weight_positive(self):
        m, a = equivalent_weight(5, 30)
        assert m == 5.0
        assert a == 30.0

    def test_equivalent_weight_negative(self):
        m, a = equivalent_weight(-5, 30)
        assert m == 5.0
        assert a == pytest.approx(210.0)


# ---------------------------------------------------------------------------
# Single-plane balancing tests
# ---------------------------------------------------------------------------

class TestSinglePlaneEnglish:
    """Single-plane balancing test with known values."""

    def setup_method(self):
        self.result = calculate_single_plane(SinglePlaneInput(
            unit_system="english",
            speed_rpm=3600,
            radius=6.0,
            rotor_weight=500.0,
            slow_roll=PolarVector(magnitude=0.5, angle=180.0),
            initial_vibration=PolarVector(magnitude=3.0, angle=45.0),
            vibration_with_cal=PolarVector(magnitude=5.0, angle=80.0),
            cal_weight=10.0,
            cal_weight_angle=0.0,
        ))

    def test_initial_compensated(self):
        # A - E = 3@45 - 0.5@180
        m, a = polar_subtract(3, 45, 0.5, 180)
        assert self.result.initial_compensated.magnitude == pytest.approx(m, rel=1e-3)

    def test_response(self):
        # C = B - A = 5@80 - 3@45
        m, a = polar_subtract(5, 80, 3, 45)
        assert self.result.response.magnitude == pytest.approx(m, rel=1e-3)

    def test_sensitivity_nonzero(self):
        assert self.result.sensitivity.magnitude > 0

    def test_unbalance_nonzero(self):
        assert self.result.unbalance.magnitude > 0

    def test_weight_add_opposite_of_unbalance(self):
        # Weight add angle = unbalance angle + 180
        expected_angle = normalize_angle(self.result.unbalance.angle + 180)
        assert self.result.weight_add.angle == pytest.approx(expected_angle, abs=0.1)
        assert self.result.weight_add.magnitude == pytest.approx(
            self.result.unbalance.magnitude, rel=1e-3
        )

    def test_force_positive(self):
        assert self.result.force > 0

    def test_force_ratio(self):
        assert self.result.force_ratio == pytest.approx(
            self.result.force / 500.0, rel=1e-3
        )


class TestSinglePlaneNegativeWeight:
    """Test with negative cal weight (weight removal)."""

    def test_negative_weight_handled(self):
        result = calculate_single_plane(SinglePlaneInput(
            unit_system="english",
            speed_rpm=3600,
            radius=6.0,
            rotor_weight=500.0,
            slow_roll=PolarVector(magnitude=0.0, angle=0.0),
            initial_vibration=PolarVector(magnitude=2.0, angle=30.0),
            vibration_with_cal=PolarVector(magnitude=4.0, angle=60.0),
            cal_weight=-5.0,
            cal_weight_angle=90.0,
        ))
        assert result.sensitivity.magnitude > 0
        assert result.unbalance.magnitude > 0


class TestSinglePlaneMetric:
    """Verify metric uses the correct force constant."""

    def test_metric_force_constant(self):
        result = calculate_single_plane(SinglePlaneInput(
            unit_system="metric",
            speed_rpm=3600,
            radius=150.0,
            rotor_weight=250.0,
            slow_roll=PolarVector(magnitude=0.0, angle=0.0),
            initial_vibration=PolarVector(magnitude=10.0, angle=45.0),
            vibration_with_cal=PolarVector(magnitude=15.0, angle=90.0),
            cal_weight=10.0,
            cal_weight_angle=0.0,
        ))
        # Force = W * R * (RPM/29900)^2
        expected_force = result.weight_add.magnitude * 150.0 * (3600 / 29900) ** 2
        assert result.force == pytest.approx(expected_force, rel=1e-3)


# ---------------------------------------------------------------------------
# Two-plane balancing tests
# ---------------------------------------------------------------------------

class TestTwoPlaneVariantA:
    """Two-plane variant A test."""

    def setup_method(self):
        self.result = calculate_two_plane(TwoPlaneInput(
            unit_system="english",
            variant="A",
            speed_rpm=3600,
            radius_plane1=6.0,
            radius_plane2=8.0,
            rotor_weight=1000.0,
            slow_roll_1=PolarVector(magnitude=0.0, angle=0.0),
            slow_roll_2=PolarVector(magnitude=0.0, angle=0.0),
            initial_vib_1=PolarVector(magnitude=3.0, angle=30.0),
            initial_vib_2=PolarVector(magnitude=2.5, angle=120.0),
            vib_cal_plane1_probe1=PolarVector(magnitude=5.0, angle=60.0),
            vib_cal_plane1_probe2=PolarVector(magnitude=3.0, angle=150.0),
            vib_cal_plane2_probe1=PolarVector(magnitude=4.0, angle=45.0),
            vib_cal_plane2_probe2=PolarVector(magnitude=4.5, angle=100.0),
            cal_weight_1=10.0,
            cal_weight_1_angle=0.0,
            cal_weight_2=8.0,
            cal_weight_2_angle=90.0,
        ))

    def test_sensitivity_matrix_nonzero(self):
        assert self.result.s11.magnitude > 0
        assert self.result.s12.magnitude > 0
        assert self.result.s21.magnitude > 0
        assert self.result.s22.magnitude > 0

    def test_unbalance_nonzero(self):
        assert self.result.unbalance_1.magnitude > 0
        assert self.result.unbalance_2.magnitude > 0

    def test_weight_add_opposite_unbalance(self):
        expected_1 = normalize_angle(self.result.unbalance_1.angle + 180)
        assert self.result.weight_add_1.angle == pytest.approx(expected_1, abs=0.1)
        expected_2 = normalize_angle(self.result.unbalance_2.angle + 180)
        assert self.result.weight_add_2.angle == pytest.approx(expected_2, abs=0.1)

    def test_c_matrix_variant_a(self):
        # C11 = B11 - A1 (compensated)
        c11_m, c11_a = polar_subtract(5.0, 60.0, 3.0, 30.0)
        assert self.result.c11.magnitude == pytest.approx(c11_m, rel=1e-3)


class TestTwoPlaneVariantB:
    """Variant B: W1 first, then W2 added on top."""

    def test_variant_b_c_matrix(self):
        result = calculate_two_plane(TwoPlaneInput(
            unit_system="english",
            variant="B",
            speed_rpm=3600,
            radius_plane1=6.0,
            radius_plane2=8.0,
            rotor_weight=1000.0,
            slow_roll_1=PolarVector(magnitude=0.0, angle=0.0),
            slow_roll_2=PolarVector(magnitude=0.0, angle=0.0),
            initial_vib_1=PolarVector(magnitude=3.0, angle=30.0),
            initial_vib_2=PolarVector(magnitude=2.5, angle=120.0),
            vib_cal_plane1_probe1=PolarVector(magnitude=5.0, angle=60.0),
            vib_cal_plane1_probe2=PolarVector(magnitude=3.0, angle=150.0),
            vib_cal_plane2_probe1=PolarVector(magnitude=4.0, angle=45.0),
            vib_cal_plane2_probe2=PolarVector(magnitude=4.5, angle=100.0),
            cal_weight_1=10.0,
            cal_weight_1_angle=0.0,
            cal_weight_2=8.0,
            cal_weight_2_angle=90.0,
        ))
        # In variant B: C12 = B12 - B11, C22 = B22 - B21
        c12_m, _ = polar_subtract(4.0, 45.0, 5.0, 60.0)
        assert result.c12.magnitude == pytest.approx(c12_m, rel=1e-3)


class TestTwoPlaneVariantC:
    """Variant C: W2 first, then W1 added on top."""

    def test_variant_c_c_matrix(self):
        result = calculate_two_plane(TwoPlaneInput(
            unit_system="english",
            variant="C",
            speed_rpm=3600,
            radius_plane1=6.0,
            radius_plane2=8.0,
            rotor_weight=1000.0,
            slow_roll_1=PolarVector(magnitude=0.0, angle=0.0),
            slow_roll_2=PolarVector(magnitude=0.0, angle=0.0),
            initial_vib_1=PolarVector(magnitude=3.0, angle=30.0),
            initial_vib_2=PolarVector(magnitude=2.5, angle=120.0),
            vib_cal_plane1_probe1=PolarVector(magnitude=5.0, angle=60.0),
            vib_cal_plane1_probe2=PolarVector(magnitude=3.0, angle=150.0),
            vib_cal_plane2_probe1=PolarVector(magnitude=4.0, angle=45.0),
            vib_cal_plane2_probe2=PolarVector(magnitude=4.5, angle=100.0),
            cal_weight_1=10.0,
            cal_weight_1_angle=0.0,
            cal_weight_2=8.0,
            cal_weight_2_angle=90.0,
        ))
        # In variant C: C11 = B11 - B12, C21 = B21 - B22
        c11_m, _ = polar_subtract(5.0, 60.0, 4.0, 45.0)
        assert result.c11.magnitude == pytest.approx(c11_m, rel=1e-3)
        # C12 = B12 - A1, C22 = B22 - A2
        c12_m, _ = polar_subtract(4.0, 45.0, 3.0, 30.0)
        assert result.c12.magnitude == pytest.approx(c12_m, rel=1e-3)


# ---------------------------------------------------------------------------
# Three-plane balancing tests
# ---------------------------------------------------------------------------

class TestThreePlane:
    """Three-plane balancing with known values."""

    def setup_method(self):
        self.result = calculate_three_plane(ThreePlaneInput(
            unit_system="english",
            speed_rpm=3600,
            radius_plane1=6.0,
            radius_plane2=8.0,
            radius_plane3=5.0,
            rotor_weight=2000.0,
            slow_roll_1=PolarVector(magnitude=0.0, angle=0.0),
            slow_roll_2=PolarVector(magnitude=0.0, angle=0.0),
            slow_roll_3=PolarVector(magnitude=0.0, angle=0.0),
            initial_vib_1=PolarVector(magnitude=3.0, angle=30.0),
            initial_vib_2=PolarVector(magnitude=2.5, angle=120.0),
            initial_vib_3=PolarVector(magnitude=4.0, angle=210.0),
            b11=PolarVector(magnitude=5.0, angle=60.0),
            b21=PolarVector(magnitude=3.5, angle=150.0),
            b31=PolarVector(magnitude=6.0, angle=240.0),
            b12=PolarVector(magnitude=4.0, angle=45.0),
            b22=PolarVector(magnitude=4.5, angle=100.0),
            b32=PolarVector(magnitude=3.0, angle=190.0),
            b13=PolarVector(magnitude=3.5, angle=70.0),
            b23=PolarVector(magnitude=2.0, angle=160.0),
            b33=PolarVector(magnitude=5.5, angle=250.0),
            cal_weight_1=10.0,
            cal_weight_1_angle=0.0,
            cal_weight_2=8.0,
            cal_weight_2_angle=90.0,
            cal_weight_3=12.0,
            cal_weight_3_angle=45.0,
        ))

    def test_sensitivity_matrix_nonzero(self):
        for attr in ["s11", "s12", "s13", "s21", "s22", "s23", "s31", "s32", "s33"]:
            vec = getattr(self.result, attr)
            assert vec.magnitude > 0, f"{attr} magnitude should be > 0"

    def test_unbalance_nonzero(self):
        assert self.result.unbalance_1.magnitude > 0
        assert self.result.unbalance_2.magnitude > 0
        assert self.result.unbalance_3.magnitude > 0

    def test_weight_add_opposite_unbalance(self):
        for i in range(1, 4):
            u = getattr(self.result, f"unbalance_{i}")
            w = getattr(self.result, f"weight_add_{i}")
            expected = normalize_angle(u.angle + 180)
            assert w.angle == pytest.approx(expected, abs=0.1)
            assert w.magnitude == pytest.approx(u.magnitude, rel=1e-3)

    def test_forces_positive(self):
        assert self.result.force_1 > 0
        assert self.result.force_2 > 0
        assert self.result.force_3 > 0


# ---------------------------------------------------------------------------
# API endpoint tests
# ---------------------------------------------------------------------------

class TestBalancingAPI:
    def test_single_plane_endpoint(self):
        response = client.post("/api/v1/balancing/single-plane", json={
            "unit_system": "english",
            "speed_rpm": 3600,
            "radius": 6.0,
            "rotor_weight": 500.0,
            "slow_roll": {"magnitude": 0.5, "angle": 180.0},
            "initial_vibration": {"magnitude": 3.0, "angle": 45.0},
            "vibration_with_cal": {"magnitude": 5.0, "angle": 80.0},
            "cal_weight": 10.0,
            "cal_weight_angle": 0.0,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["sensitivity"]["magnitude"] > 0
        assert data["unbalance"]["magnitude"] > 0

    def test_two_plane_endpoint(self):
        response = client.post("/api/v1/balancing/two-plane", json={
            "unit_system": "english",
            "variant": "A",
            "speed_rpm": 3600,
            "radius_plane1": 6.0,
            "radius_plane2": 8.0,
            "rotor_weight": 1000.0,
            "slow_roll_1": {"magnitude": 0.0, "angle": 0.0},
            "slow_roll_2": {"magnitude": 0.0, "angle": 0.0},
            "initial_vib_1": {"magnitude": 3.0, "angle": 30.0},
            "initial_vib_2": {"magnitude": 2.5, "angle": 120.0},
            "vib_cal_plane1_probe1": {"magnitude": 5.0, "angle": 60.0},
            "vib_cal_plane1_probe2": {"magnitude": 3.0, "angle": 150.0},
            "vib_cal_plane2_probe1": {"magnitude": 4.0, "angle": 45.0},
            "vib_cal_plane2_probe2": {"magnitude": 4.5, "angle": 100.0},
            "cal_weight_1": 10.0,
            "cal_weight_1_angle": 0.0,
            "cal_weight_2": 8.0,
            "cal_weight_2_angle": 90.0,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["unbalance_1"]["magnitude"] > 0

    def test_three_plane_endpoint(self):
        response = client.post("/api/v1/balancing/three-plane", json={
            "unit_system": "english",
            "speed_rpm": 3600,
            "radius_plane1": 6.0,
            "radius_plane2": 8.0,
            "radius_plane3": 5.0,
            "rotor_weight": 2000.0,
            "slow_roll_1": {"magnitude": 0.0, "angle": 0.0},
            "slow_roll_2": {"magnitude": 0.0, "angle": 0.0},
            "slow_roll_3": {"magnitude": 0.0, "angle": 0.0},
            "initial_vib_1": {"magnitude": 3.0, "angle": 30.0},
            "initial_vib_2": {"magnitude": 2.5, "angle": 120.0},
            "initial_vib_3": {"magnitude": 4.0, "angle": 210.0},
            "b11": {"magnitude": 5.0, "angle": 60.0},
            "b21": {"magnitude": 3.5, "angle": 150.0},
            "b31": {"magnitude": 6.0, "angle": 240.0},
            "b12": {"magnitude": 4.0, "angle": 45.0},
            "b22": {"magnitude": 4.5, "angle": 100.0},
            "b32": {"magnitude": 3.0, "angle": 190.0},
            "b13": {"magnitude": 3.5, "angle": 70.0},
            "b23": {"magnitude": 2.0, "angle": 160.0},
            "b33": {"magnitude": 5.5, "angle": 250.0},
            "cal_weight_1": 10.0,
            "cal_weight_1_angle": 0.0,
            "cal_weight_2": 8.0,
            "cal_weight_2_angle": 90.0,
            "cal_weight_3": 12.0,
            "cal_weight_3_angle": 45.0,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["unbalance_1"]["magnitude"] > 0

    def test_validation_error(self):
        response = client.post("/api/v1/balancing/single-plane", json={
            "unit_system": "english",
            "speed_rpm": 0,  # must be > 0
            "radius": 6.0,
            "rotor_weight": 500.0,
            "slow_roll": {"magnitude": 0.5, "angle": 180.0},
            "initial_vibration": {"magnitude": 3.0, "angle": 45.0},
            "vibration_with_cal": {"magnitude": 5.0, "angle": 80.0},
            "cal_weight": 10.0,
            "cal_weight_angle": 0.0,
        })
        assert response.status_code == 422
