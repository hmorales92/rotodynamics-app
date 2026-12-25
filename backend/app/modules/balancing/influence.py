"""General influence-coefficient balancing: N planes, M >= N measurement points.

Each measurement point is one probe at one speed. With trial weight W_j at
plane j, the response at point i is C_ij = B_ij - A_i (independent runs) or
C_ij = B_ij - B_i,j-1 (trial weights left in, B_i,0 = A_i). The influence
coefficients are S_ij = C_ij / W_j, and the correction W solves

    A + S W = 0                 (M = N, exact)
    min || D (A + S W) ||       (M > N, weighted least squares, D = diag(sqrt(w_i)))

Complex numbers carry the polar vectors (magnitude, angle in degrees).
"""

from __future__ import annotations

import cmath
import math

from app.modules.balancing.constants import FORCE_CONSTANTS
from app.modules.balancing.models import (
    InfluenceInput,
    InfluenceResult,
    PlaneTolerance,
    PolarVector,
)
from app.modules.balancing.tolerance import api_moment, iso_moment
from app.modules.balancing.vector_math import normalize_angle

Matrix = list[list[complex]]


def to_c(mag: float, angle_deg: float) -> complex:
    return cmath.rect(mag, math.radians(angle_deg))


def to_pv(z: complex) -> PolarVector:
    mag = abs(z)
    if mag < 1e-12:
        return PolarVector(magnitude=0.0, angle=0.0)
    ang = normalize_angle(math.degrees(cmath.phase(z)))
    return PolarVector(magnitude=round(mag, 4), angle=normalize_angle(round(ang, 2)))


def _rms(v: list[complex]) -> float:
    return math.sqrt(sum(abs(z) ** 2 for z in v) / len(v)) if v else 0.0


def least_squares(s: Matrix, b: list[complex]) -> list[complex]:
    """Solve min ||S x - b|| (complex, M x N, M >= N) by modified Gram-Schmidt QR."""
    m, n = len(s), len(s[0])
    q = [[s[i][j] for i in range(m)] for j in range(n)]  # columns
    r = [[0j] * n for _ in range(n)]
    for j in range(n):
        for k in range(j):
            r[k][j] = sum(q[k][i].conjugate() * q[j][i] for i in range(m))
            q[j] = [q[j][i] - r[k][j] * q[k][i] for i in range(m)]
        norm = math.sqrt(sum(abs(z) ** 2 for z in q[j]))
        if norm < 1e-12:
            raise ValueError("influence matrix is singular: two planes respond alike or a trial had no effect")
        r[j][j] = complex(norm)
        q[j] = [z / norm for z in q[j]]
    qtb = [sum(q[j][i].conjugate() * b[i] for i in range(m)) for j in range(n)]
    x = [0j] * n
    for j in reversed(range(n)):
        x[j] = (qtb[j] - sum(r[j][k] * x[k] for k in range(j + 1, n))) / r[j][j]
    return x


def condition_index(s: Matrix) -> float:
    """Hadamard ratio of the columns: sqrt|det(S^H S)| / prod ||S_:j||, between 0 and 1."""
    m, n = len(s), len(s[0])
    norms = [math.sqrt(sum(abs(s[i][j]) ** 2 for i in range(m))) for j in range(n)]
    if any(x < 1e-12 for x in norms):
        return 0.0
    # Normalised columns; the QR diagonal gives sqrt(det(G)) directly
    cols = [[s[i][j] / norms[j] for i in range(m)] for j in range(n)]
    prod = 1.0
    for j in range(n):
        for k in range(j):
            dot = sum(cols[k][i].conjugate() * cols[j][i] for i in range(m))
            cols[j] = [cols[j][i] - dot * cols[k][i] for i in range(m)]
        norm = math.sqrt(sum(abs(z) ** 2 for z in cols[j]))
        prod *= norm
        if norm < 1e-12:
            return 0.0
        cols[j] = [z / norm for z in cols[j]]
    return prod


def _weight_sign(inp: InfluenceInput) -> bool:
    """True when weight angles must be mirrored to match the phase convention."""
    consistent = (inp.phase_convention == "lag") == (inp.weight_angle_direction == "against")
    return not consistent


def calculate_influence(inp: InfluenceInput) -> InfluenceResult:
    n, m = len(inp.planes), len(inp.points)
    mirror = _weight_sign(inp)

    def w_in(mag: float, ang: float) -> complex:
        z = to_c(mag, ang)
        return z.conjugate() if mirror else z

    def w_out(z: complex) -> complex:
        return z.conjugate() if mirror else z

    e = [to_c(p.slow_roll.magnitude, p.slow_roll.angle) for p in inp.points]
    a = [to_c(p.initial.magnitude, p.initial.angle) - e[i] for i, p in enumerate(inp.points)]

    trials: list[complex] | None = None
    effect: list[float] | None = None
    if inp.coefficients is not None:
        s = [[to_c(c.magnitude, c.angle) for c in row] for row in inp.coefficients]
    else:
        trials = [w_in(pl.trial_weight, pl.trial_angle) for pl in inp.planes]
        b = [[to_c(r.magnitude, r.angle) - e[i] for r in p.trial_runs] for i, p in enumerate(inp.points)]
        s = [[0j] * n for _ in range(m)]
        resp_cols: list[list[complex]] = []
        for j in range(n):
            col = []
            for i in range(m):
                ref = a[i] if (inp.trial_mode == "independent" or j == 0) else b[i][j - 1]
                c = b[i][j] - ref
                col.append(c)
                s[i][j] = c / trials[j]
            resp_cols.append(col)
        a_rms = _rms(a)
        effect = [round(_rms(col) / a_rms, 4) if a_rms > 1e-12 else 0.0 for col in resp_cols]

    sq = [math.sqrt(p.weight) for p in inp.points]
    sw = [[s[i][j] * sq[i] for j in range(n)] for i in range(m)]
    corr = least_squares(sw, [-a[i] * sq[i] for i in range(m)])
    pred = [a[i] + sum(s[i][j] * corr[j] for j in range(n)) for i in range(m)]

    k = FORCE_CONSTANTS[inp.unit_system]
    radii = [pl.radius for pl in inp.planes]
    force = [abs(corr[j]) * radii[j] * (inp.speed_rpm / k) ** 2 for j in range(n)]
    moment = [abs(corr[j]) * radii[j] for j in range(n)]

    tol: list[PlaneTolerance] | None = None
    if any(pl.journal_load for pl in inp.planes):
        n_max = inp.max_speed_rpm or inp.speed_rpm
        tol = []
        for pl in inp.planes:
            if pl.journal_load is None:
                tol.append(PlaneTolerance(api=None, iso=None, api_grams=None, iso_grams=None))
                continue
            api = api_moment(inp.unit_system, pl.journal_load, n_max)
            iso = iso_moment(inp.unit_system, pl.journal_load, n_max, inp.iso_grade) if inp.iso_grade else None
            tol.append(PlaneTolerance(
                api=round(api, 4), iso=round(iso, 4) if iso is not None else None,
                api_grams=round(api / pl.radius, 4),
                iso_grams=round(iso / pl.radius, 4) if iso is not None else None,
            ))

    measured = None
    measured_rms = None
    trim = None
    residual_moment = None
    if all(p.residual is not None for p in inp.points):
        measured = [to_c(p.residual.magnitude, p.residual.angle) - e[i] for i, p in enumerate(inp.points)]
        measured_rms = round(_rms(measured), 4)
        trim = least_squares(sw, [-measured[i] * sq[i] for i in range(m)])
        residual_moment = [round(abs(trim[j]) * radii[j], 4) for j in range(n)]

    keep = None
    if trials is not None:
        keep = [to_pv(w_out(corr[j] - trials[j])) for j in range(n)]

    return InfluenceResult(
        exact=(m == n),
        coefficients=[[to_pv(z) for z in row] for row in s],
        initial_compensated=[to_pv(z) for z in a],
        trial_effect=effect,
        correction=[to_pv(w_out(z)) for z in corr],
        unbalance=[to_pv(w_out(-z)) for z in corr],
        correction_keep_trial=keep,
        predicted_residual=[to_pv(z) for z in pred],
        initial_rms=round(_rms(a), 4),
        predicted_rms=round(_rms(pred), 4),
        condition_index=round(condition_index(sw), 4),
        force=[round(f, 4) for f in force],
        force_ratio=[round(f / inp.rotor_weight, 4) for f in force] if inp.rotor_weight else None,
        unbalance_moment=[round(x, 4) for x in moment],
        tolerance=tol,
        measured_residual=[to_pv(z) for z in measured] if measured is not None else None,
        measured_rms=measured_rms,
        trim_correction=[to_pv(w_out(z)) for z in trim] if trim is not None else None,
        residual_moment=residual_moment,
    )
