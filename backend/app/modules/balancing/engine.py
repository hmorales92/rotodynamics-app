import math

from app.modules.balancing.constants import FORCE_CONSTANTS
from app.modules.balancing.models import (
    PolarVector,
    SplitWeightInput,
    SplitWeightResult,
    SinglePlaneInput,
    SinglePlaneResult,
    TwoPlaneInput,
    TwoPlaneResult,
    ThreePlaneInput,
    ThreePlaneResult,
)
from app.modules.balancing.vector_math import (
    equivalent_weight,
    normalize_angle,
    opposite_angle,
    polar_add,
    polar_divide,
    polar_multiply,
    polar_subtract,
)


def _pv(mag: float, angle: float) -> PolarVector:
    """Build a PolarVector, normalizing angle to [0, 360)."""
    # Normalize again after rounding: 359.996 would otherwise round to 360.0
    return PolarVector(magnitude=round(mag, 4), angle=normalize_angle(round(normalize_angle(angle), 2)))


def _condition_index(rows: list[list[tuple[float, float]]], det_m: float) -> float:
    """Dimensionless independence index of the sensitivity matrix (Hadamard ratio).

    |det(S)| / prod(row norms). 1.0 = planes/probes fully independent,
    values near 0 = nearly singular (ill-conditioned) system, where small
    reading errors produce large changes in the correction weights.
    """
    norm_product = 1.0
    for row in rows:
        norm_product *= sum(m**2 for m, _ in row) ** 0.5
    if norm_product < 1e-12:
        return 0.0
    return det_m / norm_product


def _trial_effect(cols: list[list[float]], a_mags: list[float]) -> list[float]:
    """RMS over probes of each response column |C_:j| divided by the RMS of |A|."""
    a_rms = (sum(x**2 for x in a_mags) / len(a_mags)) ** 0.5
    if a_rms < 1e-12:
        return [0.0 for _ in cols]
    return [round((sum(x**2 for x in col) / len(col)) ** 0.5 / a_rms, 4) for col in cols]


def _force(weight_grams: float, radius: float, rpm: float, k: int) -> float:
    return weight_grams * radius * (rpm / k) ** 2


# ---------------------------------------------------------------------------
# Single-plane balancing
# ---------------------------------------------------------------------------

def calculate_single_plane(inp: SinglePlaneInput) -> SinglePlaneResult:
    k = FORCE_CONSTANTS[inp.unit_system]

    # Equivalent cal weight (handle negative = removal)
    w_mag, w_ang = equivalent_weight(inp.cal_weight, inp.cal_weight_angle)

    # Runout compensation
    e_m, e_a = inp.slow_roll.magnitude, inp.slow_roll.angle
    a_m, a_a = inp.initial_vibration.magnitude, inp.initial_vibration.angle
    b_m, b_a = inp.vibration_with_cal.magnitude, inp.vibration_with_cal.angle

    ac_m, ac_a = polar_subtract(a_m, a_a, e_m, e_a)  # Ac = A - E
    bc_m, bc_a = polar_subtract(b_m, b_a, e_m, e_a)  # Bc = B - E

    # Response: C = B - A (using original, not compensated — matches Excel)
    c_m, c_a = polar_subtract(b_m, b_a, a_m, a_a)

    # Sensitivity: S = C / We
    s_m, s_a = polar_divide(c_m, c_a, w_mag, w_ang)

    # Inverse sensitivity: 1/S
    if s_m > 1e-12:
        si_m = 1.0 / s_m
        si_a = normalize_angle(360.0 - s_a)
    else:
        si_m, si_a = 0.0, 0.0

    # Unbalance: U = Ac / S
    u_m, u_a = polar_divide(ac_m, ac_a, s_m, s_a)

    # Weight to add (opposite of unbalance direction)
    wa_m = u_m
    wa_a = opposite_angle(u_a)

    # Force
    force = _force(wa_m, inp.radius, inp.speed_rpm, k)
    force_ratio = force / inp.rotor_weight if inp.rotor_weight > 0 else 0.0

    return SinglePlaneResult(
        initial_compensated=_pv(ac_m, ac_a),
        cal_compensated=_pv(bc_m, bc_a),
        response=_pv(c_m, c_a),
        sensitivity=_pv(s_m, s_a),
        sensitivity_inverse=_pv(si_m, si_a),
        unbalance=_pv(u_m, u_a),
        weight_add=_pv(wa_m, wa_a),
        force=round(force, 4),
        force_ratio=round(force_ratio, 4),
        trial_effect_ratio=round(c_m / ac_m, 4) if ac_m > 1e-12 else 0.0,
        # If the trial weight is left installed, only the difference is added
        weight_add_keep_trial=_pv(*polar_subtract(wa_m, wa_a, w_mag, w_ang)),
    )


# ---------------------------------------------------------------------------
# Two-plane balancing
# ---------------------------------------------------------------------------

def calculate_two_plane(inp: TwoPlaneInput) -> TwoPlaneResult:
    k = FORCE_CONSTANTS[inp.unit_system]

    # Equivalent cal weights
    w1_m, w1_a = equivalent_weight(inp.cal_weight_1, inp.cal_weight_1_angle)
    w2_m, w2_a = equivalent_weight(inp.cal_weight_2, inp.cal_weight_2_angle)

    # Runout compensation
    e1_m, e1_a = inp.slow_roll_1.magnitude, inp.slow_roll_1.angle
    e2_m, e2_a = inp.slow_roll_2.magnitude, inp.slow_roll_2.angle

    a1_m, a1_a = polar_subtract(inp.initial_vib_1.magnitude, inp.initial_vib_1.angle, e1_m, e1_a)
    a2_m, a2_a = polar_subtract(inp.initial_vib_2.magnitude, inp.initial_vib_2.angle, e2_m, e2_a)

    b11_m, b11_a = polar_subtract(inp.vib_cal_plane1_probe1.magnitude, inp.vib_cal_plane1_probe1.angle, e1_m, e1_a)
    b21_m, b21_a = polar_subtract(inp.vib_cal_plane1_probe2.magnitude, inp.vib_cal_plane1_probe2.angle, e2_m, e2_a)
    b12_m, b12_a = polar_subtract(inp.vib_cal_plane2_probe1.magnitude, inp.vib_cal_plane2_probe1.angle, e1_m, e1_a)
    b22_m, b22_a = polar_subtract(inp.vib_cal_plane2_probe2.magnitude, inp.vib_cal_plane2_probe2.angle, e2_m, e2_a)

    # C matrix depends on variant
    if inp.variant == "A":
        # Standard: Cij = Bij - Ai
        c11_m, c11_a = polar_subtract(b11_m, b11_a, a1_m, a1_a)
        c21_m, c21_a = polar_subtract(b21_m, b21_a, a2_m, a2_a)
        c12_m, c12_a = polar_subtract(b12_m, b12_a, a1_m, a1_a)
        c22_m, c22_a = polar_subtract(b22_m, b22_a, a2_m, a2_a)
    elif inp.variant == "B":
        # B: W1 added first, then W2 added (W1 remains)
        c11_m, c11_a = polar_subtract(b11_m, b11_a, a1_m, a1_a)
        c21_m, c21_a = polar_subtract(b21_m, b21_a, a2_m, a2_a)
        c12_m, c12_a = polar_subtract(b12_m, b12_a, b11_m, b11_a)
        c22_m, c22_a = polar_subtract(b22_m, b22_a, b21_m, b21_a)
    else:  # variant C
        # C: W2 added first, then W1 added (W2 remains)
        c11_m, c11_a = polar_subtract(b11_m, b11_a, b12_m, b12_a)
        c21_m, c21_a = polar_subtract(b21_m, b21_a, b22_m, b22_a)
        c12_m, c12_a = polar_subtract(b12_m, b12_a, a1_m, a1_a)
        c22_m, c22_a = polar_subtract(b22_m, b22_a, a2_m, a2_a)

    # Sensitivity matrix: Sij = Cij / Wj
    s11_m, s11_a = polar_divide(c11_m, c11_a, w1_m, w1_a)
    s21_m, s21_a = polar_divide(c21_m, c21_a, w1_m, w1_a)
    s12_m, s12_a = polar_divide(c12_m, c12_a, w2_m, w2_a)
    s22_m, s22_a = polar_divide(c22_m, c22_a, w2_m, w2_a)

    # Determinant: L = S11*S22 - S12*S21
    p1_m, p1_a = polar_multiply(s11_m, s11_a, s22_m, s22_a)
    p2_m, p2_a = polar_multiply(s12_m, s12_a, s21_m, s21_a)
    l_m, l_a = polar_subtract(p1_m, p1_a, p2_m, p2_a)
    cond = _condition_index([[(s11_m, s11_a), (s12_m, s12_a)], [(s21_m, s21_a), (s22_m, s22_a)]], l_m)

    # X coefficients: Xij = Sij / L
    x11_m, x11_a = polar_divide(s11_m, s11_a, l_m, l_a)
    x12_m, x12_a = polar_divide(s12_m, s12_a, l_m, l_a)
    x21_m, x21_a = polar_divide(s21_m, s21_a, l_m, l_a)
    x22_m, x22_a = polar_divide(s22_m, s22_a, l_m, l_a)

    # Unbalance: U1 = A1c*X22 - A2c*X12, U2 = A2c*X11 - A1c*X21
    t1_m, t1_a = polar_multiply(a1_m, a1_a, x22_m, x22_a)
    t2_m, t2_a = polar_multiply(a2_m, a2_a, x12_m, x12_a)
    u1_m, u1_a = polar_subtract(t1_m, t1_a, t2_m, t2_a)

    t3_m, t3_a = polar_multiply(a2_m, a2_a, x11_m, x11_a)
    t4_m, t4_a = polar_multiply(a1_m, a1_a, x21_m, x21_a)
    u2_m, u2_a = polar_subtract(t3_m, t3_a, t4_m, t4_a)

    # Weight add (opposite direction)
    wa1_m, wa1_a = u1_m, opposite_angle(u1_a)
    wa2_m, wa2_a = u2_m, opposite_angle(u2_a)

    # Forces
    force_1 = _force(wa1_m, inp.radius_plane1, inp.speed_rpm, k)
    force_2 = _force(wa2_m, inp.radius_plane2, inp.speed_rpm, k)
    fr1 = force_1 / inp.rotor_weight if inp.rotor_weight > 0 else 0.0
    fr2 = force_2 / inp.rotor_weight if inp.rotor_weight > 0 else 0.0

    return TwoPlaneResult(
        a1c=_pv(a1_m, a1_a),
        a2c=_pv(a2_m, a2_a),
        b11c=_pv(b11_m, b11_a),
        b21c=_pv(b21_m, b21_a),
        b12c=_pv(b12_m, b12_a),
        b22c=_pv(b22_m, b22_a),
        c11=_pv(c11_m, c11_a),
        c21=_pv(c21_m, c21_a),
        c12=_pv(c12_m, c12_a),
        c22=_pv(c22_m, c22_a),
        s11=_pv(s11_m, s11_a),
        s12=_pv(s12_m, s12_a),
        s21=_pv(s21_m, s21_a),
        s22=_pv(s22_m, s22_a),
        unbalance_1=_pv(u1_m, u1_a),
        unbalance_2=_pv(u2_m, u2_a),
        weight_add_1=_pv(wa1_m, wa1_a),
        weight_add_2=_pv(wa2_m, wa2_a),
        force_1=round(force_1, 4),
        force_ratio_1=round(fr1, 4),
        force_2=round(force_2, 4),
        force_ratio_2=round(fr2, 4),
        condition_index=round(cond, 4),
        weight_add_keep_trial_1=_pv(*polar_subtract(wa1_m, wa1_a, w1_m, w1_a)),
        weight_add_keep_trial_2=_pv(*polar_subtract(wa2_m, wa2_a, w2_m, w2_a)),
        **dict(zip(("trial_effect_1", "trial_effect_2"),
                   _trial_effect([[c11_m, c21_m], [c12_m, c22_m]], [a1_m, a2_m]))),
    )


# ---------------------------------------------------------------------------
# Three-plane balancing
# ---------------------------------------------------------------------------

def _det2(a_m, a_a, b_m, b_a, c_m, c_a, d_m, d_a):
    """2x2 determinant: a*d - b*c in polar arithmetic."""
    p1_m, p1_a = polar_multiply(a_m, a_a, d_m, d_a)
    p2_m, p2_a = polar_multiply(b_m, b_a, c_m, c_a)
    return polar_subtract(p1_m, p1_a, p2_m, p2_a)


def calculate_three_plane(inp: ThreePlaneInput) -> ThreePlaneResult:
    k = FORCE_CONSTANTS[inp.unit_system]

    # Equivalent cal weights
    w1_m, w1_a = equivalent_weight(inp.cal_weight_1, inp.cal_weight_1_angle)
    w2_m, w2_a = equivalent_weight(inp.cal_weight_2, inp.cal_weight_2_angle)
    w3_m, w3_a = equivalent_weight(inp.cal_weight_3, inp.cal_weight_3_angle)

    # Runout compensation for initial vibrations
    e1_m, e1_a = inp.slow_roll_1.magnitude, inp.slow_roll_1.angle
    e2_m, e2_a = inp.slow_roll_2.magnitude, inp.slow_roll_2.angle
    e3_m, e3_a = inp.slow_roll_3.magnitude, inp.slow_roll_3.angle

    a1_m, a1_a = polar_subtract(inp.initial_vib_1.magnitude, inp.initial_vib_1.angle, e1_m, e1_a)
    a2_m, a2_a = polar_subtract(inp.initial_vib_2.magnitude, inp.initial_vib_2.angle, e2_m, e2_a)
    a3_m, a3_a = polar_subtract(inp.initial_vib_3.magnitude, inp.initial_vib_3.angle, e3_m, e3_a)

    # Runout compensation for B matrix
    b11_m, b11_a = polar_subtract(inp.b11.magnitude, inp.b11.angle, e1_m, e1_a)
    b21_m, b21_a = polar_subtract(inp.b21.magnitude, inp.b21.angle, e2_m, e2_a)
    b31_m, b31_a = polar_subtract(inp.b31.magnitude, inp.b31.angle, e3_m, e3_a)
    b12_m, b12_a = polar_subtract(inp.b12.magnitude, inp.b12.angle, e1_m, e1_a)
    b22_m, b22_a = polar_subtract(inp.b22.magnitude, inp.b22.angle, e2_m, e2_a)
    b32_m, b32_a = polar_subtract(inp.b32.magnitude, inp.b32.angle, e3_m, e3_a)
    b13_m, b13_a = polar_subtract(inp.b13.magnitude, inp.b13.angle, e1_m, e1_a)
    b23_m, b23_a = polar_subtract(inp.b23.magnitude, inp.b23.angle, e2_m, e2_a)
    b33_m, b33_a = polar_subtract(inp.b33.magnitude, inp.b33.angle, e3_m, e3_a)

    # C matrix: Cij = Bij - Ai
    c11_m, c11_a = polar_subtract(b11_m, b11_a, a1_m, a1_a)
    c21_m, c21_a = polar_subtract(b21_m, b21_a, a2_m, a2_a)
    c31_m, c31_a = polar_subtract(b31_m, b31_a, a3_m, a3_a)
    c12_m, c12_a = polar_subtract(b12_m, b12_a, a1_m, a1_a)
    c22_m, c22_a = polar_subtract(b22_m, b22_a, a2_m, a2_a)
    c32_m, c32_a = polar_subtract(b32_m, b32_a, a3_m, a3_a)
    c13_m, c13_a = polar_subtract(b13_m, b13_a, a1_m, a1_a)
    c23_m, c23_a = polar_subtract(b23_m, b23_a, a2_m, a2_a)
    c33_m, c33_a = polar_subtract(b33_m, b33_a, a3_m, a3_a)

    # Sensitivity matrix: Sij = Cij / Wj
    s11_m, s11_a = polar_divide(c11_m, c11_a, w1_m, w1_a)
    s21_m, s21_a = polar_divide(c21_m, c21_a, w1_m, w1_a)
    s31_m, s31_a = polar_divide(c31_m, c31_a, w1_m, w1_a)
    s12_m, s12_a = polar_divide(c12_m, c12_a, w2_m, w2_a)
    s22_m, s22_a = polar_divide(c22_m, c22_a, w2_m, w2_a)
    s32_m, s32_a = polar_divide(c32_m, c32_a, w2_m, w2_a)
    s13_m, s13_a = polar_divide(c13_m, c13_a, w3_m, w3_a)
    s23_m, s23_a = polar_divide(c23_m, c23_a, w3_m, w3_a)
    s33_m, s33_a = polar_divide(c33_m, c33_a, w3_m, w3_a)

    # 3x3 determinant via cofactor expansion along first row:
    # det = S11*(S22*S33 - S23*S32) - S12*(S21*S33 - S23*S31) + S13*(S21*S32 - S22*S31)
    cof11_m, cof11_a = _det2(s22_m, s22_a, s23_m, s23_a, s32_m, s32_a, s33_m, s33_a)
    cof12_m, cof12_a = _det2(s21_m, s21_a, s23_m, s23_a, s31_m, s31_a, s33_m, s33_a)
    cof13_m, cof13_a = _det2(s21_m, s21_a, s22_m, s22_a, s31_m, s31_a, s32_m, s32_a)

    t1_m, t1_a = polar_multiply(s11_m, s11_a, cof11_m, cof11_a)
    t2_m, t2_a = polar_multiply(s12_m, s12_a, cof12_m, cof12_a)
    t3_m, t3_a = polar_multiply(s13_m, s13_a, cof13_m, cof13_a)

    # det = t1 - t2 + t3
    det_m, det_a = polar_subtract(t1_m, t1_a, t2_m, t2_a)
    det_m, det_a = polar_add(det_m, det_a, t3_m, t3_a)
    cond = _condition_index([
        [(s11_m, s11_a), (s12_m, s12_a), (s13_m, s13_a)],
        [(s21_m, s21_a), (s22_m, s22_a), (s23_m, s23_a)],
        [(s31_m, s31_a), (s32_m, s32_a), (s33_m, s33_a)],
    ], det_m)

    # Cramer's rule for U1: replace column 1 with Ac
    # Num1 = A1c*(S22*S33-S23*S32) - A2c*(S12*S33-S13*S32) + A3c*(S12*S23-S13*S22)
    n1_cof1_m, n1_cof1_a = _det2(s22_m, s22_a, s23_m, s23_a, s32_m, s32_a, s33_m, s33_a)
    n1_cof2_m, n1_cof2_a = _det2(s12_m, s12_a, s13_m, s13_a, s32_m, s32_a, s33_m, s33_a)
    n1_cof3_m, n1_cof3_a = _det2(s12_m, s12_a, s13_m, s13_a, s22_m, s22_a, s23_m, s23_a)

    n1t1_m, n1t1_a = polar_multiply(a1_m, a1_a, n1_cof1_m, n1_cof1_a)
    n1t2_m, n1t2_a = polar_multiply(a2_m, a2_a, n1_cof2_m, n1_cof2_a)
    n1t3_m, n1t3_a = polar_multiply(a3_m, a3_a, n1_cof3_m, n1_cof3_a)

    num1_m, num1_a = polar_subtract(n1t1_m, n1t1_a, n1t2_m, n1t2_a)
    num1_m, num1_a = polar_add(num1_m, num1_a, n1t3_m, n1t3_a)

    u1_m, u1_a = polar_divide(num1_m, num1_a, det_m, det_a)

    # Cramer's rule for U2: replace column 2 with Ac
    # | S11  A1c  S13 |
    # | S21  A2c  S23 |   expanded along column 1:
    # | S31  A3c  S33 |
    # Num2 = S11*(A2c*S33 - S23*A3c) - S21*(A1c*S33 - S13*A3c) + S31*(A1c*S23 - S13*A2c)
    n2_cof1_m, n2_cof1_a = _det2(a2_m, a2_a, s23_m, s23_a, a3_m, a3_a, s33_m, s33_a)
    n2_cof2_m, n2_cof2_a = _det2(a1_m, a1_a, s13_m, s13_a, a3_m, a3_a, s33_m, s33_a)
    n2_cof3_m, n2_cof3_a = _det2(a1_m, a1_a, s13_m, s13_a, a2_m, a2_a, s23_m, s23_a)

    n2t1_m, n2t1_a = polar_multiply(s11_m, s11_a, n2_cof1_m, n2_cof1_a)
    n2t2_m, n2t2_a = polar_multiply(s21_m, s21_a, n2_cof2_m, n2_cof2_a)
    n2t3_m, n2t3_a = polar_multiply(s31_m, s31_a, n2_cof3_m, n2_cof3_a)

    num2_m, num2_a = polar_subtract(n2t1_m, n2t1_a, n2t2_m, n2t2_a)
    num2_m, num2_a = polar_add(num2_m, num2_a, n2t3_m, n2t3_a)

    u2_m, u2_a = polar_divide(num2_m, num2_a, det_m, det_a)

    # Cramer's rule for U3: replace column 3 with Ac
    # | S11  S12  A1c |
    # | S21  S22  A2c |   expanded along row 1:
    # | S31  S32  A3c |
    # Num3 = S11*(S22*A3c - A2c*S32) - S12*(S21*A3c - A2c*S31) + A1c*(S21*S32 - S22*S31)
    n3_cof1_m, n3_cof1_a = _det2(s22_m, s22_a, a2_m, a2_a, s32_m, s32_a, a3_m, a3_a)
    n3_cof2_m, n3_cof2_a = _det2(s21_m, s21_a, a2_m, a2_a, s31_m, s31_a, a3_m, a3_a)
    n3_cof3_m, n3_cof3_a = _det2(s21_m, s21_a, s22_m, s22_a, s31_m, s31_a, s32_m, s32_a)

    n3t1_m, n3t1_a = polar_multiply(s11_m, s11_a, n3_cof1_m, n3_cof1_a)
    n3t2_m, n3t2_a = polar_multiply(s12_m, s12_a, n3_cof2_m, n3_cof2_a)
    n3t3_m, n3t3_a = polar_multiply(a1_m, a1_a, n3_cof3_m, n3_cof3_a)

    num3_m, num3_a = polar_subtract(n3t1_m, n3t1_a, n3t2_m, n3t2_a)
    num3_m, num3_a = polar_add(num3_m, num3_a, n3t3_m, n3t3_a)

    u3_m, u3_a = polar_divide(num3_m, num3_a, det_m, det_a)

    # Weight add (opposite direction)
    wa1_m, wa1_a = u1_m, opposite_angle(u1_a)
    wa2_m, wa2_a = u2_m, opposite_angle(u2_a)
    wa3_m, wa3_a = u3_m, opposite_angle(u3_a)

    # Forces
    force_1 = _force(wa1_m, inp.radius_plane1, inp.speed_rpm, k)
    force_2 = _force(wa2_m, inp.radius_plane2, inp.speed_rpm, k)
    force_3 = _force(wa3_m, inp.radius_plane3, inp.speed_rpm, k)
    fr1 = force_1 / inp.rotor_weight if inp.rotor_weight > 0 else 0.0
    fr2 = force_2 / inp.rotor_weight if inp.rotor_weight > 0 else 0.0
    fr3 = force_3 / inp.rotor_weight if inp.rotor_weight > 0 else 0.0

    return ThreePlaneResult(
        a1c=_pv(a1_m, a1_a),
        a2c=_pv(a2_m, a2_a),
        a3c=_pv(a3_m, a3_a),
        s11=_pv(s11_m, s11_a), s12=_pv(s12_m, s12_a), s13=_pv(s13_m, s13_a),
        s21=_pv(s21_m, s21_a), s22=_pv(s22_m, s22_a), s23=_pv(s23_m, s23_a),
        s31=_pv(s31_m, s31_a), s32=_pv(s32_m, s32_a), s33=_pv(s33_m, s33_a),
        unbalance_1=_pv(u1_m, u1_a),
        unbalance_2=_pv(u2_m, u2_a),
        unbalance_3=_pv(u3_m, u3_a),
        weight_add_1=_pv(wa1_m, wa1_a),
        weight_add_2=_pv(wa2_m, wa2_a),
        weight_add_3=_pv(wa3_m, wa3_a),
        force_1=round(force_1, 4),
        force_ratio_1=round(fr1, 4),
        force_2=round(force_2, 4),
        force_ratio_2=round(fr2, 4),
        force_3=round(force_3, 4),
        force_ratio_3=round(fr3, 4),
        condition_index=round(cond, 4),
        weight_add_keep_trial_1=_pv(*polar_subtract(wa1_m, wa1_a, w1_m, w1_a)),
        weight_add_keep_trial_2=_pv(*polar_subtract(wa2_m, wa2_a, w2_m, w2_a)),
        weight_add_keep_trial_3=_pv(*polar_subtract(wa3_m, wa3_a, w3_m, w3_a)),
        **dict(zip(("trial_effect_1", "trial_effect_2", "trial_effect_3"),
                   _trial_effect([[c11_m, c21_m, c31_m], [c12_m, c22_m, c32_m], [c13_m, c23_m, c33_m]],
                                 [a1_m, a2_m, a3_m]))),
    )


# ---------------------------------------------------------------------------
# Weight splitting
# ---------------------------------------------------------------------------

def split_weight(inp: SplitWeightInput) -> SplitWeightResult:
    """Split a correction weight between the two adjacent holes of N equally spaced holes.

    Hole 1 is at ``first_hole_angle``; holes are numbered in the direction of
    increasing angle. With holes at angles t1 < t < t2 (t2 - t1 = 360/N < 180):
        w1 = W * sin(t2 - t) / sin(t2 - t1)
        w2 = W * sin(t - t1) / sin(t2 - t1)
    so that w1 @ t1 + w2 @ t2 = W @ t (vector sum).
    """
    spacing = 360.0 / inp.num_holes
    rel = normalize_angle(inp.angle - inp.first_hole_angle)
    k = int(rel // spacing) % inp.num_holes
    frac = rel - k * spacing  # 0 <= frac < spacing
    s = math.sin(math.radians(spacing))
    w1 = inp.magnitude * math.sin(math.radians(spacing - frac)) / s
    w2 = inp.magnitude * math.sin(math.radians(frac)) / s
    h1 = k + 1
    h2 = (k + 1) % inp.num_holes + 1
    return SplitWeightResult(
        hole_1=h1,
        hole_1_angle=round(normalize_angle(inp.first_hole_angle + k * spacing), 2),
        weight_1=round(w1, 4),
        hole_2=h2,
        hole_2_angle=round(normalize_angle(inp.first_hole_angle + (k + 1) * spacing), 2),
        weight_2=round(w2, 4),
    )
