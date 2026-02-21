import math

from app.modules.coupling.constants import (
    DRAW_CONSTANTS,
    THRUST_CONSTANTS,
    TORQUE_CONSTANTS,
)
from app.modules.coupling.models import (
    CouplingDrawInput,
    CouplingDrawResult,
    CouplingTorqueInput,
    CouplingTorqueResult,
    ThrustLoadingInput,
    ThrustLoadingResult,
)


def calculate_coupling_torque(inp: CouplingTorqueInput) -> CouplingTorqueResult:
    od = inp.outer_diameter
    id_ = inp.inner_diameter
    e = inp.modulus_of_elasticity
    interf = inp.interference_fit

    hub_bore_ratio = round(od / id_, 4)

    # Shrink pressure: (OD² - ID²) * (Interference * E) / (2 * ID * OD²)
    shrink_pressure = (od**2 - id_**2) * (interf * e) / (2 * id_ * od**2)

    # Torque: 2π * μ * P * L * Contact * R²
    torque_raw = (2 * math.pi * inp.friction_coefficient * shrink_pressure
                  * inp.axial_length * inp.percent_contact * inp.shaft_radius**2)

    if inp.unit_system == "english":
        torque = torque_raw  # inch-pounds
        torque_ft_lb = torque / 12.0
        k = TORQUE_CONSTANTS["english"]
        hp = inp.operating_speed * torque / k["hp_factor"]
        kw = hp * k["hp_to_kw"]
    else:
        k = TORQUE_CONSTANTS["metric"]
        torque = torque_raw * k["torque_unit_factor"]  # N·m
        torque_ft_lb = None
        kw = torque * inp.operating_speed / k["kw_factor"]
        hp = kw * k["kw_to_hp"]

    hp_safe = hp / inp.safety_factor
    kw_safe = kw / inp.safety_factor

    return CouplingTorqueResult(
        hub_bore_ratio=hub_bore_ratio,
        shrink_pressure=round(shrink_pressure, 4),
        torque=round(torque, 4),
        torque_ft_lb=round(torque_ft_lb, 4) if torque_ft_lb is not None else None,
        horsepower=round(hp, 4),
        kilowatts=round(kw, 4),
        hp_with_safety=round(hp_safe, 4),
        kw_with_safety=round(kw_safe, 4),
    )


def calculate_coupling_draw(inp: CouplingDrawInput) -> CouplingDrawResult:
    mils = DRAW_CONSTANTS[inp.unit_system]["mils_factor"]

    # Optional taper calculation
    calc_taper = None
    if (inp.large_end_diameter_taper is not None
            and inp.small_end_diameter is not None
            and inp.taper_length is not None):
        calc_taper = round(
            (inp.large_end_diameter_taper - inp.small_end_diameter) / inp.taper_length, 4
        )

    # Draw calculation
    interference_fit = inp.large_end_diameter * inp.interference_ratio
    coupling_draw = interference_fit / inp.taper

    return CouplingDrawResult(
        calculated_taper=calc_taper,
        interference_fit=round(interference_fit, 4),
        interference_fit_mils=round(interference_fit * mils, 4),
        coupling_draw=round(coupling_draw, 4),
        coupling_draw_mils=round(coupling_draw * mils, 4),
    )


def calculate_thrust_loading(inp: ThrustLoadingInput) -> ThrustLoadingResult:
    circumference = math.pi * inp.bearing_od
    total_pad_length = inp.num_pads * inp.pad_arc_length

    # Validate pad fill: must be < 90% of circumference
    pad_fill_valid = total_pad_length < 0.9 * circumference
    pad_fill_ratio = (total_pad_length / circumference) if pad_fill_valid else None

    bearing_area = math.pi * (inp.bearing_od**2 - inp.bearing_id**2) / 4

    if pad_fill_valid and pad_fill_ratio is not None:
        pad_area = bearing_area * pad_fill_ratio

        if inp.unit_system == "english":
            axial_load = inp.desired_pad_loading * pad_area
        else:
            axial_load = inp.desired_pad_loading * pad_area * THRUST_CONSTANTS["metric"]["bar_mm2_to_kgf"]

        ram_area = math.pi * inp.ram_diameter**2 / 4

        if inp.unit_system == "english":
            jack_pressure = axial_load / ram_area
        else:
            jack_pressure = (axial_load / ram_area) / THRUST_CONSTANTS["metric"]["bar_mm2_to_kgf"]
    else:
        pad_area = None
        axial_load = None
        ram_area = math.pi * inp.ram_diameter**2 / 4
        jack_pressure = None

    return ThrustLoadingResult(
        circumference=round(circumference, 4),
        total_pad_length=round(total_pad_length, 4),
        pad_fill_ratio=round(pad_fill_ratio, 4) if pad_fill_ratio is not None else None,
        pad_fill_valid=pad_fill_valid,
        bearing_area=round(bearing_area, 4),
        pad_area=round(pad_area, 4) if pad_area is not None else None,
        axial_load=round(axial_load, 4) if axial_load is not None else None,
        ram_area=round(ram_area, 4),
        jack_pressure=round(jack_pressure, 4) if jack_pressure is not None else None,
    )
