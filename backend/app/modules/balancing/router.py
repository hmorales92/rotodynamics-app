from fastapi import APIRouter

from app.modules.balancing.engine import (
    calculate_single_plane,
    calculate_three_plane,
    calculate_two_plane,
)
from app.modules.balancing.models import (
    SinglePlaneInput,
    SinglePlaneResult,
    ThreePlaneInput,
    ThreePlaneResult,
    TwoPlaneInput,
    TwoPlaneResult,
)

router = APIRouter()


@router.post("/single-plane", response_model=SinglePlaneResult)
def single_plane(body: SinglePlaneInput) -> SinglePlaneResult:
    return calculate_single_plane(body)


@router.post("/two-plane", response_model=TwoPlaneResult)
def two_plane(body: TwoPlaneInput) -> TwoPlaneResult:
    return calculate_two_plane(body)


@router.post("/three-plane", response_model=ThreePlaneResult)
def three_plane(body: ThreePlaneInput) -> ThreePlaneResult:
    return calculate_three_plane(body)
