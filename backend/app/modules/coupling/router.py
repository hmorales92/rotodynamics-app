from fastapi import APIRouter

from app.modules.coupling.engine import (
    calculate_coupling_draw,
    calculate_coupling_torque,
    calculate_thrust_loading,
)
from app.modules.coupling.models import (
    CouplingDrawInput,
    CouplingDrawResult,
    CouplingTorqueInput,
    CouplingTorqueResult,
    ThrustLoadingInput,
    ThrustLoadingResult,
)

router = APIRouter()


@router.post("/torque", response_model=CouplingTorqueResult)
def torque(body: CouplingTorqueInput) -> CouplingTorqueResult:
    return calculate_coupling_torque(body)


@router.post("/draw", response_model=CouplingDrawResult)
def draw(body: CouplingDrawInput) -> CouplingDrawResult:
    return calculate_coupling_draw(body)


@router.post("/thrust", response_model=ThrustLoadingResult)
def thrust(body: ThrustLoadingInput) -> ThrustLoadingResult:
    return calculate_thrust_loading(body)
