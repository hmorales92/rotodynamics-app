# Conversion constants organized by (unit_system, freq_unit)
# Keys: dv = displacement-velocity, da = displacement-acceleration, va = velocity-acceleration
CONSTANTS: dict[tuple[str, str], dict[str, float]] = {
    ("english", "hz"):  {"dv": 318.31, "da": 139.85, "va": 61.44},
    ("english", "cpm"): {"dv": 19098.6, "da": 8390.8, "va": 3686.4},
    ("metric", "hz"):   {"dv": 318.31, "da": 225.08, "va": 159.16},
    ("metric", "cpm"):  {"dv": 19098.6, "da": 13504.8, "va": 9549.3},
}

# Factors for converting between English and Metric units
UNIT_FACTORS = {
    "length": 25.4,      # mils -> µm
    "velocity": 25.4,    # IPS -> mm/s
    "accel": 9.8066,     # G's -> m/s²
}
