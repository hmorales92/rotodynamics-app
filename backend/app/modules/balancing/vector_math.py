import math


def polar_to_rect(mag: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    return mag * math.cos(rad), mag * math.sin(rad)


def rect_to_polar(x: float, y: float) -> tuple[float, float]:
    mag = math.sqrt(x**2 + y**2)
    if mag < 1e-12:
        return 0.0, 0.0
    angle = math.degrees(math.atan2(y, x))
    if angle < 0:
        angle += 360.0
    return mag, angle


def normalize_angle(a: float) -> float:
    a = a % 360.0
    return a if a >= 0 else a + 360.0


def opposite_angle(a: float) -> float:
    """Add 180 degrees (for weight-add = opposite of unbalance)."""
    return normalize_angle(a + 180.0)


def polar_multiply(m1: float, a1: float, m2: float, a2: float) -> tuple[float, float]:
    """Multiply two polar vectors: magnitudes multiply, angles add."""
    return m1 * m2, normalize_angle(a1 + a2)


def polar_divide(m1: float, a1: float, m2: float, a2: float) -> tuple[float, float]:
    """Divide two polar vectors: magnitudes divide, angles subtract."""
    if m2 < 1e-12:
        return 0.0, 0.0
    return m1 / m2, normalize_angle(a1 - a2)


def polar_add(m1: float, a1: float, m2: float, a2: float) -> tuple[float, float]:
    """Add two polar vectors via rectangular conversion."""
    x1, y1 = polar_to_rect(m1, a1)
    x2, y2 = polar_to_rect(m2, a2)
    return rect_to_polar(x1 + x2, y1 + y2)


def polar_subtract(m1: float, a1: float, m2: float, a2: float) -> tuple[float, float]:
    """Subtract two polar vectors via rectangular conversion."""
    x1, y1 = polar_to_rect(m1, a1)
    x2, y2 = polar_to_rect(m2, a2)
    return rect_to_polar(x1 - x2, y1 - y2)


def equivalent_weight(mag: float, angle: float) -> tuple[float, float]:
    """Negative weight -> positive magnitude with angle rotated 180 degrees."""
    if mag >= 0:
        return mag, angle
    return abs(mag), opposite_angle(angle)
