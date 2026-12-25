import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.vibration_vector.engine import (
    accel_to_disp,
    accel_to_vel,
    calculate,
    disp_to_accel,
    disp_to_vel,
    phase_add_90,
    phase_add_180,
    phase_sub_90,
    vel_to_accel,
    vel_to_disp,
)
from app.modules.vibration_vector.models import VibrationInput

client = TestClient(app)

# ---------------------------------------------------------------------------
# Unit function tests
# ---------------------------------------------------------------------------

class TestAmplitudeConversions:
    """Validate individual conversion functions against Excel values."""

    def test_disp_to_vel_english_hz(self):
        # freq=60 Hz, disp=1.0 mils p-p, k_dv=318.31
        result = disp_to_vel(60, 1.0, 318.31)
        assert result == pytest.approx(0.1885, rel=1e-2)

    def test_disp_to_accel_english_hz(self):
        # freq=60 Hz, disp=1.0 mils p-p, k_da=139.85
        result = disp_to_accel(60, 1.0, 139.85)
        assert result == pytest.approx(0.1840, rel=1e-2)

    def test_vel_to_disp_english_hz(self):
        result = vel_to_disp(60, 0.1885, 318.31)
        assert result == pytest.approx(1.0, rel=1e-2)

    def test_vel_to_accel_english_hz(self):
        result = vel_to_accel(60, 0.1885, 61.44)
        assert result == pytest.approx(0.1841, rel=1e-2)

    def test_accel_to_disp_english_hz(self):
        result = accel_to_disp(60, 0.1840, 139.85)
        assert result == pytest.approx(1.0, rel=1e-1)

    def test_accel_to_vel_english_hz(self):
        result = accel_to_vel(60, 0.1841, 61.44)
        assert result == pytest.approx(0.1885, rel=1e-2)

    def test_disp_to_vel_english_cpm(self):
        # freq=3600 CPM, disp=1.0, k_dv=19098.6
        result = disp_to_vel(3600, 1.0, 19098.6)
        assert result == pytest.approx(0.1885, rel=1e-2)


class TestPhaseWrapping:
    def test_add_90_normal(self):
        assert phase_add_90(160) == 70.0

    def test_add_90_low(self):
        assert phase_add_90(45) == 315.0

    def test_add_90_boundary(self):
        assert phase_add_90(90) == 360.0 or phase_add_90(90) == 0.0
        # 90 <= 90 => 90+270=360; we'll accept 360 here

    def test_add_180_normal(self):
        assert phase_add_180(160) == 340.0

    def test_add_180_high(self):
        assert phase_add_180(200) == 20.0

    def test_add_180_boundary(self):
        assert phase_add_180(0) == 180.0

    def test_sub_90_normal(self):
        assert phase_sub_90(70) == 160.0

    def test_sub_90_high(self):
        assert phase_sub_90(300) == 30.0

    def test_sub_90_boundary(self):
        assert phase_sub_90(270) == 0.0


# ---------------------------------------------------------------------------
# Full conversion tests (orchestrator)
# ---------------------------------------------------------------------------

class TestCalculateEnglishHz:
    """English units, Hz frequency, source=displacement."""

    def setup_method(self):
        self.result = calculate(VibrationInput(
            frequency=60,
            frequency_unit="hz",
            unit_system="english",
            source="displacement",
            amplitude=1.0,
            phase=160.0,
        ))

    def test_displacement_passthrough(self):
        assert self.result.displacement.amplitude == pytest.approx(1.0, rel=1e-3)
        assert self.result.displacement.phase == 160.0

    def test_velocity(self):
        assert self.result.velocity.amplitude == pytest.approx(0.1885, rel=1e-2)
        assert self.result.velocity.phase == 70.0

    def test_acceleration(self):
        assert self.result.acceleration.amplitude == pytest.approx(0.1840, rel=1e-2)
        assert self.result.acceleration.phase == 340.0

    def test_alt_displacement_metric(self):
        # 1.0 mils * 25.4 = 25.4 µm
        assert self.result.displacement_alt.amplitude == pytest.approx(25.4, rel=1e-2)
        assert self.result.displacement_alt.unit == "µm p-p"

    def test_alt_velocity_metric(self):
        # 0.1885 IPS * 25.4 = ~4.788 mm/s
        assert self.result.velocity_alt.amplitude == pytest.approx(4.788, rel=1e-2)

    def test_alt_acceleration_metric(self):
        # 0.1840 G * 9.8066 = ~1.804 m/s²
        assert self.result.acceleration_alt.amplitude == pytest.approx(1.804, rel=1e-1)


class TestCalculateEnglishCpm:
    """English units, CPM frequency, source=displacement."""

    def test_vel_from_disp(self):
        result = calculate(VibrationInput(
            frequency=3600,
            frequency_unit="cpm",
            unit_system="english",
            source="displacement",
            amplitude=1.0,
            phase=120.0,
        ))
        assert result.velocity.amplitude == pytest.approx(0.1885, rel=1e-2)
        assert result.velocity.phase == 30.0


class TestCalculateFromVelocity:
    """Source=velocity, verify reverse conversion."""

    def test_english_hz(self):
        result = calculate(VibrationInput(
            frequency=60,
            frequency_unit="hz",
            unit_system="english",
            source="velocity",
            amplitude=0.1885,
            phase=70.0,
        ))
        assert result.displacement.amplitude == pytest.approx(1.0, rel=1e-2)
        assert result.displacement.phase == 160.0
        assert result.acceleration.amplitude == pytest.approx(0.1841, rel=1e-2)
        assert result.acceleration.phase == 340.0


class TestCalculateFromAcceleration:
    """Source=acceleration, verify reverse conversion."""

    def test_english_hz(self):
        result = calculate(VibrationInput(
            frequency=60,
            frequency_unit="hz",
            unit_system="english",
            source="acceleration",
            amplitude=0.1840,
            phase=340.0,
        ))
        assert result.displacement.amplitude == pytest.approx(1.0, rel=1e-1)
        assert result.displacement.phase == 160.0
        assert result.velocity.amplitude == pytest.approx(0.1885, rel=1e-2)
        assert result.velocity.phase == 70.0


# ---------------------------------------------------------------------------
# Edge cases
# ---------------------------------------------------------------------------

class TestEdgeCases:
    def test_phase_zero(self):
        result = calculate(VibrationInput(
            frequency=60, frequency_unit="hz", unit_system="english",
            source="displacement", amplitude=1.0, phase=0.0,
        ))
        assert result.velocity.phase == 270.0
        assert result.acceleration.phase == 180.0

    def test_phase_359(self):
        result = calculate(VibrationInput(
            frequency=60, frequency_unit="hz", unit_system="english",
            source="displacement", amplitude=1.0, phase=359.0,
        ))
        assert result.velocity.phase == 269.0
        assert result.acceleration.phase == 179.0

    def test_zero_amplitude(self):
        result = calculate(VibrationInput(
            frequency=60, frequency_unit="hz", unit_system="english",
            source="displacement", amplitude=0.0, phase=90.0,
        ))
        assert result.velocity.amplitude == 0.0
        assert result.acceleration.amplitude == 0.0

    def test_high_frequency(self):
        result = calculate(VibrationInput(
            frequency=10000, frequency_unit="hz", unit_system="english",
            source="displacement", amplitude=0.5, phase=45.0,
        ))
        assert result.velocity.amplitude > 0
        assert result.acceleration.amplitude > 0


# ---------------------------------------------------------------------------
# API endpoint test
# ---------------------------------------------------------------------------

class TestAPI:
    def test_convert_endpoint(self):
        response = client.post("/api/v1/vibration/convert", json={
            "frequency": 60,
            "frequency_unit": "hz",
            "unit_system": "english",
            "source": "displacement",
            "amplitude": 1.0,
            "phase": 160.0,
        })
        assert response.status_code == 200
        data = response.json()
        assert data["velocity"]["amplitude"] == pytest.approx(0.1885, rel=1e-2)
        assert data["velocity"]["phase"] == 70.0

    def test_convert_validation_error(self):
        response = client.post("/api/v1/vibration/convert", json={
            "frequency": 0,  # must be > 0
            "frequency_unit": "hz",
            "unit_system": "english",
            "source": "displacement",
            "amplitude": 1.0,
            "phase": 160.0,
        })
        assert response.status_code == 422

    def test_health_endpoint(self):
        response = client.get("/health")
        assert response.status_code == 200


class TestDetectionAndConvention:
    """Peak / peak-to-peak / RMS selection and lead-phase convention."""

    def _calc(self, **kw):
        from app.modules.vibration_vector.engine import calculate
        from app.modules.vibration_vector.models import VibrationInput
        base = dict(frequency=60, frequency_unit="hz", unit_system="metric", source="velocity",
                    amplitude=5.0, phase=30.0)
        base.update(kw)
        return calculate(VibrationInput(**base))

    def test_defaults_unchanged(self):
        r = self._calc()
        assert r.velocity.unit == "mm/s pk"
        assert r.displacement.unit == "µm p-p"

    def test_rms_input_and_output(self):
        pk = self._calc()
        rms_in = self._calc(input_detection="rms", amplitude=5.0 / 2 ** 0.5)
        assert rms_in.displacement.amplitude == pytest.approx(pk.displacement.amplitude, rel=1e-4)
        out = self._calc(velocity_detection="rms", displacement_detection="pk", acceleration_detection="pp")
        assert out.velocity.amplitude == pytest.approx(5.0 / 2 ** 0.5, rel=1e-4)
        assert out.velocity.unit == "mm/s rms"
        assert out.displacement.amplitude == pytest.approx(pk.displacement.amplitude / 2, rel=1e-4)
        assert out.acceleration.amplitude == pytest.approx(pk.acceleration.amplitude * 2, rel=1e-4)
        assert out.velocity_alt.unit == "IPS rms"

    def test_lead_convention_reverses_shift(self):
        lag = self._calc(source="displacement", phase=30.0)
        lead = self._calc(source="displacement", phase=30.0, phase_convention="lead")
        assert lag.velocity.phase == pytest.approx(300.0)
        assert lead.velocity.phase == pytest.approx(120.0)
        assert lead.acceleration.phase == pytest.approx(210.0)
        assert lead.displacement.phase == pytest.approx(30.0)
        zero = self._calc(source="velocity", phase=0.0, phase_convention="lead")
        assert zero.velocity.phase == pytest.approx(0.0)
        assert zero.displacement.phase == pytest.approx(270.0)
