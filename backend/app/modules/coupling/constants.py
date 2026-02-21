import math

PI = math.pi

# Torque calculator constants
TORQUE_CONSTANTS = {
    "english": {
        "hp_factor": 63000,       # HP = RPM * Torque(in-lb) / 63000
        "hp_to_kw": 0.7457,       # 1 HP = 0.7457 kW
        "torque_unit_factor": 1.0, # No conversion needed
    },
    "metric": {
        "kw_factor": 9548.8,      # kW = Torque(N·m) * RPM / 9548.8
        "kw_to_hp": 1.341,        # 1 kW = 1.341 HP
        "torque_unit_factor": 1e-9, # mm³·Pa → N·m
    },
}

# Draw calculator constants
DRAW_CONSTANTS = {
    "english": {"mils_factor": 1000.0},    # 1 inch = 1000 mils
    "metric": {"mils_factor": 39.37},      # 1 mm = 39.37 mils
}

# Thrust loading constants
THRUST_CONSTANTS = {
    "english": {"pressure_factor": 1.0},
    "metric": {"bar_mm2_to_kgf": 0.010197},
}

# Reference tables (dimensionless, same in both unit systems)
COMMON_TAPERS = [
    {"name": "API-671, Dresser-Rand", "desc": "1/2 Inch/Foot", "value": 0.0417},
    {"name": "European, GHH (1:20)", "desc": "0.6 Inches/Foot", "value": 0.0500},
    {"name": "Carrier, Allis Chalmers", "desc": "5/8 Inch/Foot", "value": 0.0521},
    {"name": "Elliott, Allis Chalmers, NEMA", "desc": "3/4 Inch/Foot", "value": 0.0625},
    {"name": "Various", "desc": "1.25 Inches/Foot", "value": 0.1042},
    {"name": "Various", "desc": "1.50 Inches/Foot", "value": 0.1250},
    {"name": "1 deg Included Angle", "desc": "0.2095 Inches/Foot", "value": 0.01746},
    {"name": "2 deg Included Angle", "desc": "0.419 Inches/Foot", "value": 0.03492},
]

INTERFERENCE_RATIOS = [
    {"desc": "Minimum (Two Keys)", "value": 0.0010},
    {"desc": "Average Mechanical (One Key)", "value": 0.0015},
    {"desc": "Typical Hydraulic (No Key)", "value": 0.0020},
    {"desc": "Maximum", "value": 0.0025},
]

UNITS = {
    "english": {
        "pressure": "Psi",
        "torque": "Inch-Pounds",
        "torque_alt": "Foot-Pounds",
        "power_hp": "Horsepower",
        "power_kw": "Kilowatts",
        "length": "Inches",
        "taper": "Inches/Inch",
        "loading": "Psi",
        "force": "Pounds",
        "area": "Inches²",
    },
    "metric": {
        "pressure": "N/m²",
        "torque": "Newton-Meter",
        "power_hp": "Horsepower",
        "power_kw": "Kilowatts",
        "length": "Millimeters",
        "taper": "mm/mm",
        "loading": "Bar",
        "force": "Kilogramsforce",
        "area": "mm²",
    },
}
