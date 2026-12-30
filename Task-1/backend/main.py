"""FastAPI backend for Task-01 Temperature Converter."""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

Unit = Literal["c", "f", "k"]

ABSOLUTE_ZERO_C = -273.15
ABSOLUTE_ZERO_EPS = 1e-9

VISUAL_STATES = [
    {
        "id": "extreme-freezing",
        "label": "Extreme Freezing",
        "range": "−273°C to −30°C",
        "description": "Thick frost, ice crystals, and icicles encase the frozen windowpane over snow-covered grounds.",
        "max_c": -30.0,
    },
    {
        "id": "freezing-cold",
        "label": "Freezing Cold",
        "range": "−30°C to 0°C",
        "description": "Frost creeps steadily across the glass edges as snow settles under cool blue light.",
        "max_c": 0.0,
    },
    {
        "id": "cold",
        "label": "Cold",
        "range": "0°C to 12°C",
        "description": "Water condensation beads and light fog gather along the cool, muted window glass.",
        "max_c": 12.0,
    },
    {
        "id": "comfortable",
        "label": "Comfortable",
        "range": "12°C to 25°C",
        "description": "Clear glass looks into a warm, balanced living room bathed in calm interior light.",
        "max_c": 25.0,
    },
    {
        "id": "warm",
        "label": "Warm",
        "range": "25°C to 38°C",
        "description": "Golden-orange sunlight and faint heat haze soften the dry afternoon air.",
        "max_c": 38.0,
    },
    {
        "id": "extreme-heat",
        "label": "Extreme Heat",
        "range": "38°C to 60°C",
        "description": "Intense orange sunlight and shimmering heat distortion ripple across the window frame.",
        "max_c": 60.0,
    },
    {
        "id": "apocalyptic-heat",
        "label": "Apocalyptic Heat",
        "range": "60°C and above",
        "description": "Blazing molten-glass reflections, softening panes, and rising embers overwhelm the view.",
        "max_c": None,
    },
]

PRESETS = [-100, -15, 5, 20, 32, 48, 120]


class ConvertRequest(BaseModel):
    value: float = Field(..., description="Temperature value to convert")
    unit: Unit = Field(..., description="Source unit: c (Celsius), f (Fahrenheit), k (Kelvin)")


class StateInfo(BaseModel):
    id: str
    label: str
    range: str
    description: str


class ConvertResponse(BaseModel):
    input_value: float
    input_unit: Unit
    celsius: float
    fahrenheit: float
    kelvin: float
    state: StateInfo


def to_celsius(value: float, unit: Unit) -> float:
    if unit == "c":
        return value
    if unit == "f":
        return ((value - 32.0) * 5.0) / 9.0
    if unit == "k":
        return value - 273.15
    raise ValueError(f"Unsupported unit: {unit}")


def get_visual_state(celsius: float) -> dict[str, str]:
    for state in VISUAL_STATES:
        max_c = state["max_c"]
        if max_c is None or celsius < max_c:
            return {
                "id": str(state["id"]),
                "label": str(state["label"]),
                "range": str(state["range"]),
                "description": str(state["description"]),
            }
    last = VISUAL_STATES[-1]
    return {
        "id": str(last["id"]),
        "label": str(last["label"]),
        "range": str(last["range"]),
        "description": str(last["description"]),
    }


def _round_clean(value: float) -> float:
    rounded = round(value, 4)
    return 0.0 if rounded == 0.0 else rounded


app = FastAPI(
    title="Temperature Converter API",
    description="FastAPI backend for Task-01 Temperature Converter with 7 weather states.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "task-1-temperature-converter"}


@app.get("/api/states")
def list_states() -> dict[str, object]:
    return {
        "presets_c": PRESETS,
        "states": [
            {
                "id": s["id"],
                "label": s["label"],
                "range": s["range"],
                "description": s["description"],
                "max_c": s["max_c"],
            }
            for s in VISUAL_STATES
        ],
    }


@app.post("/api/convert", response_model=ConvertResponse)
def convert_temperature(payload: ConvertRequest) -> ConvertResponse:
    celsius = to_celsius(payload.value, payload.unit)
    if celsius < ABSOLUTE_ZERO_C - ABSOLUTE_ZERO_EPS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Temperature cannot be below absolute zero (−273.15°C / −459.67°F / 0 K).",
        )

    fahrenheit = (celsius * 9.0) / 5.0 + 32.0
    kelvin = celsius + 273.15

    return ConvertResponse(
        input_value=payload.value,
        input_unit=payload.unit,
        celsius=_round_clean(celsius),
        fahrenheit=_round_clean(fahrenheit),
        kelvin=_round_clean(kelvin),
        state=StateInfo(**get_visual_state(celsius)),
    )


if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        if (
            full_path
            and candidate.is_file()
            and str(candidate).startswith(str(FRONTEND_DIST.resolve()))
        ):
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
