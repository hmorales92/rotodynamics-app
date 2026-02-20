from fastapi import APIRouter

from app.modules.vibration_vector.engine import calculate
from app.modules.vibration_vector.models import ConversionResult, VibrationInput

router = APIRouter()


@router.post("/convert", response_model=ConversionResult)
def convert(body: VibrationInput) -> ConversionResult:
    return calculate(body)
