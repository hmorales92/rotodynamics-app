import math

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.coupling.engine import (
    calculate_coupling_draw,
    calculate_coupling_torque,
    calculate_thrust_loading,
)
from app.modules.coupling.models import (
    CouplingDrawInput,
    CouplingTorqueInput,
    ThrustLoadingInput,
)

client = TestClient(app)


# ---------------------------------------------------------------------------
# Coupling Torque — English (Excel default values)
# ---------------------------------------------------------------------------

class TestCouplingTorqueEnglish:
    def setup_method(self):
        self.result = calculate_coupling_torque(CouplingTorqueInput(
            unit_system="english",
            modulus_of_elasticity=29_500_000,
            outer_diameter=9.0,
            inner_diameter=5.118,
            interference_fit=0.01,
            friction_coefficient=0.15,
            axial_length=6.0,
            shaft_radius=2.2,
            percent_contact=0.95,
            operating_speed=9180,
            safety_factor=1.75,
        ))

    def test_hub_bore_ratio(self):
        assert self.result.hub_bore_ratio == pytest.approx(9.0 / 5.118, rel=1e-3)

    def test_shrink_pressure(self):
        assert self.result.shrink_pressure == pytest.approx(19500, rel=2e-2)

    def test_torque_inch_pounds(self):
        assert self.result.torque == pytest.approx(507022, rel=2e-2)

    def test_torque_foot_pounds(self):
        assert self.result.torque_ft_lb is not None
        assert self.result.torque_ft_lb == pytest.approx(42252, rel=2e-2)

    def test_horsepower(self):
        assert self.result.horsepower == pytest.approx(73880, rel=2e-2)

    def test_kilowatts(self):
        assert self.result.kilowatts == pytest.approx(55093, rel=2e-2)

    def test_hp_with_safety(self):
        assert self.result.hp_with_safety == pytest.approx(42217, rel=2e-2)

    def test_kw_with_safety(self):
        assert self.result.kw_with_safety == pytest.approx(31481, rel=2e-2)


# ---------------------------------------------------------------------------
# Coupling Torque — Metric (Excel default values)
# ---------------------------------------------------------------------------

class TestCouplingTorqueMetric:
    def setup_method(self):
        self.result = calculate_coupling_torque(CouplingTorqueInput(
            unit_system="metric",
            modulus_of_elasticity=2.034e11,
            outer_diameter=228.6,
            inner_diameter=129.997,
            interference_fit=0.254,
            friction_coefficient=0.15,
            axial_length=152.4,
            shaft_radius=55.88,
            percent_contact=0.95,
            operating_speed=9180,
            safety_factor=1.75,
        ))

    def test_torque_newton_meters(self):
        assert self.result.torque == pytest.approx(57287, rel=2e-2)

    def test_no_ft_lb(self):
        assert self.result.torque_ft_lb is None

    def test_kilowatts(self):
        assert self.result.kilowatts == pytest.approx(55075, rel=2e-2)

    def test_horsepower(self):
        assert self.result.horsepower == pytest.approx(73855, rel=2e-2)

    def test_kw_with_safety(self):
        assert self.result.kw_with_safety == pytest.approx(31471, rel=2e-2)

    def test_hp_with_safety(self):
        assert self.result.hp_with_safety == pytest.approx(42203, rel=2e-2)


# ---------------------------------------------------------------------------
# Coupling Draw — English (Excel default values)
# ---------------------------------------------------------------------------

class TestCouplingDrawEnglish:
    def test_taper_calculation(self):
        result = calculate_coupling_draw(CouplingDrawInput(
            unit_system="english",
            large_end_diameter_taper=3.0,
            small_end_diameter=2.782,
            taper_length=3.5,
            large_end_diameter=3.0,
            taper=0.0417,
            interference_ratio=0.002,
        ))
        assert result.calculated_taper == pytest.approx(0.0623, rel=1e-2)

    def test_draw_calculation(self):
        result = calculate_coupling_draw(CouplingDrawInput(
            unit_system="english",
            large_end_diameter=3.0,
            taper=0.0417,
            interference_ratio=0.002,
        ))
        assert result.interference_fit == pytest.approx(0.006, rel=1e-3)
        assert result.interference_fit_mils == pytest.approx(6.0, rel=1e-3)
        assert result.coupling_draw == pytest.approx(0.1439, rel=1e-2)
        assert result.coupling_draw_mils == pytest.approx(143.9, rel=1e-2)
        assert result.calculated_taper is None


class TestCouplingDrawMetric:
    def test_draw_calculation(self):
        result = calculate_coupling_draw(CouplingDrawInput(
            unit_system="metric",
            large_end_diameter=76.2,
            taper=0.0417,
            interference_ratio=0.002,
        ))
        assert result.interference_fit == pytest.approx(0.1524, rel=1e-3)
        # 0.1524 mm * 39.37 = ~6.0 mils
        assert result.interference_fit_mils == pytest.approx(6.0, rel=1e-2)
        assert result.coupling_draw == pytest.approx(3.6547, rel=1e-2)
        # 3.6547 mm * 39.37 = ~143.9 mils
        assert result.coupling_draw_mils == pytest.approx(143.9, rel=1e-2)


# ---------------------------------------------------------------------------
# Thrust Loading — English (Excel default values)
# ---------------------------------------------------------------------------

class TestThrustLoadingEnglish:
    def setup_method(self):
        self.result = calculate_thrust_loading(ThrustLoadingInput(
            unit_system="english",
            bearing_od=8.0,
            bearing_id=6.0,
            num_pads=12,
            pad_arc_length=1.75,
            ram_diameter=1.5,
            desired_pad_loading=200,
        ))

    def test_circumference(self):
        assert self.result.circumference == pytest.approx(math.pi * 8.0, rel=1e-3)

    def test_total_pad_length(self):
        assert self.result.total_pad_length == pytest.approx(21.0, rel=1e-3)

    def test_pad_fill_valid(self):
        assert self.result.pad_fill_valid is True

    def test_pad_fill_ratio(self):
        assert self.result.pad_fill_ratio == pytest.approx(0.836, rel=1e-2)

    def test_bearing_area(self):
        expected = math.pi * (64 - 36) / 4
        assert self.result.bearing_area == pytest.approx(expected, rel=1e-3)

    def test_jack_pressure(self):
        assert self.result.jack_pressure == pytest.approx(2080, rel=2e-2)


class TestThrustLoadingMetric:
    def test_metric_calculation(self):
        result = calculate_thrust_loading(ThrustLoadingInput(
            unit_system="metric",
            bearing_od=203.2,
            bearing_id=152.4,
            num_pads=12,
            pad_arc_length=44.45,
            ram_diameter=38.1,
            desired_pad_loading=13.8,
        ))
        assert result.pad_fill_valid is True
        assert result.jack_pressure == pytest.approx(143.5, rel=2e-2)


class TestThrustLoadingInvalidFill:
    def test_pad_fill_too_large(self):
        result = calculate_thrust_loading(ThrustLoadingInput(
            unit_system="english",
            bearing_od=8.0,
            bearing_id=6.0,
            num_pads=20,
            pad_arc_length=1.75,
            ram_diameter=1.5,
            desired_pad_loading=200,
        ))
        # 20 * 1.75 = 35 > 0.9 * π * 8 ≈ 22.6
        assert result.pad_fill_valid is False
        assert result.pad_fill_ratio is None
        assert result.jack_pressure is None


# ---------------------------------------------------------------------------
# API endpoint tests
# ---------------------------------------------------------------------------

class TestCouplingAPI:
    def test_torque_endpoint(self):
        response = client.post("/api/v1/coupling/torque", json={
            "unit_system": "english",
            "modulus_of_elasticity": 29500000,
            "outer_diameter": 9.0,
            "inner_diameter": 5.118,
            "interference_fit": 0.01,
            "friction_coefficient": 0.15,
            "axial_length": 6.0,
            "shaft_radius": 2.2,
            "percent_contact": 0.95,
            "operating_speed": 9180,
            "safety_factor": 1.75,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["shrink_pressure"] > 0
        assert data["torque"] > 0

    def test_draw_endpoint(self):
        response = client.post("/api/v1/coupling/draw", json={
            "unit_system": "english",
            "large_end_diameter": 3.0,
            "taper": 0.0417,
            "interference_ratio": 0.002,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["interference_fit_mils"] == pytest.approx(6.0, rel=1e-2)

    def test_thrust_endpoint(self):
        response = client.post("/api/v1/coupling/thrust", json={
            "unit_system": "english",
            "bearing_od": 8.0,
            "bearing_id": 6.0,
            "num_pads": 12,
            "pad_arc_length": 1.75,
            "ram_diameter": 1.5,
            "desired_pad_loading": 200,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["jack_pressure"] == pytest.approx(2080, rel=2e-2)

    def test_validation_error(self):
        response = client.post("/api/v1/coupling/torque", json={
            "unit_system": "english",
            "modulus_of_elasticity": 0,
            "outer_diameter": 9.0,
            "inner_diameter": 5.118,
            "interference_fit": 0.01,
            "friction_coefficient": 0.15,
            "axial_length": 6.0,
            "shaft_radius": 2.2,
            "percent_contact": 0.95,
            "operating_speed": 9180,
            "safety_factor": 1.75,
        })
        assert response.status_code == 422
