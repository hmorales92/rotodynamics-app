from fastapi import APIRouter, HTTPException

from app.modules.balancing.engine import (
    calculate_single_plane,
    calculate_three_plane,
    calculate_two_plane,
    split_weight,
)
from app.modules.balancing.models import (
    SinglePlaneInput,
    SinglePlaneResult,
    SplitWeightInput,
    SplitWeightResult,
    ThreePlaneInput,
    ThreePlaneResult,
    TwoPlaneInput,
    TwoPlaneResult,
)

from app.modules.balancing.influence import calculate_influence
from app.modules.balancing.models import InfluenceInput, InfluenceResult, ToleranceInput, ToleranceResult
from app.modules.balancing.tolerance import calculate_tolerance

router = APIRouter()


@router.post("/influence", response_model=InfluenceResult)
def influence(body: InfluenceInput) -> InfluenceResult:
    try:
        return calculate_influence(body)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/tolerance", response_model=ToleranceResult)
def tolerance(body: ToleranceInput) -> ToleranceResult:
    return calculate_tolerance(body)


@router.post("/single-plane", response_model=SinglePlaneResult)
def single_plane(body: SinglePlaneInput) -> SinglePlaneResult:
    return calculate_single_plane(body)


@router.post("/two-plane", response_model=TwoPlaneResult)
def two_plane(body: TwoPlaneInput) -> TwoPlaneResult:
    return calculate_two_plane(body)


@router.post("/three-plane", response_model=ThreePlaneResult)
def three_plane(body: ThreePlaneInput) -> ThreePlaneResult:
    return calculate_three_plane(body)


@router.post("/split-weight", response_model=SplitWeightResult)
def split_weight_endpoint(body: SplitWeightInput) -> SplitWeightResult:
    return split_weight(body)
