FORCE_CONSTANTS = {
    "english": 4000,    # Force(lb) = W_grams * R_inches * (RPM/4000)^2
    "metric": 29900,    # Force(kg) = W_grams * R_mm * (RPM/29900)^2
}

UNITS = {
    "english": {
        "vibration": "Mils,pp",
        "radius": "Inches",
        "weight": "Pounds",
        "cal_weight": "Grams",
        "force": "Pounds",
        "sensitivity": "Mils,pp/Gram",
        "sensitivity_inv": "Grams/Mil,pp",
    },
    "metric": {
        "vibration": "µm,pp",
        "radius": "mm",
        "weight": "Kilograms",
        "cal_weight": "Grams",
        "force": "Kilograms",
        "sensitivity": "µm,pp/Gram",
        "sensitivity_inv": "Grams/µm,pp",
    },
}
