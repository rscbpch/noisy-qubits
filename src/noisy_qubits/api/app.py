"""The FastAPI app. Run it with:

    uv run uvicorn noisy_qubits.api:app --reload

In development Vite forwards /api to port 8000 (frontend/vite.config.ts).
Every error has the body {"message": "..."} so the website can show it as is.
"""
from __future__ import annotations

import logging
from dataclasses import asdict
from typing import Union

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from ..algorithms import ALGORITHM_INFO
from ..gate_text import parse_gates
from ..noise import DEVICES
from ..noise.devices import get_backend
from ..testflow import run_test
from .schemas import (
    AlgorithmInfo, DeviceInfo, ErrorBody, RunRequest, RunResponse,
    ValidateFailed, ValidateOk, ValidateRequest,
)
from .serialize import circuit_to_json, outcome_to_json, params_to_kwargs

log = logging.getLogger("noisy_qubits.api")
app = FastAPI(title="Noisy Qubits API")


def _error(status: int, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"message": message})


@app.exception_handler(RequestValidationError)
async def _bad_request(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0]
    where = ".".join(str(p) for p in first["loc"] if p not in ("body", "params"))
    text = first["msg"].removeprefix("Value error, ")
    return _error(422, f"{where}: {text}" if where else text)


@app.exception_handler(ValueError)
async def _invalid_input(_: Request, exc: ValueError) -> JSONResponse:
    # InputError and the noise/device checks (e.g. "circuit does not fit") are ValueErrors.
    return _error(422, str(exc))


@app.exception_handler(Exception)
async def _unexpected(_: Request, exc: Exception) -> JSONResponse:
    log.exception("Unhandled error", exc_info=exc)
    return _error(500, "The simulation failed. Try fewer qubits or fewer shots.")


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.get("/api/algorithms", response_model=list[AlgorithmInfo])
def algorithms() -> list[dict]:
    return [{"id": k, **v} for k, v in ALGORITHM_INFO.items()]


@app.get("/api/devices", response_model=list[DeviceInfo])
def devices() -> list[dict]:
    return [{"id": d, "numQubits": get_backend(d).num_qubits} for d in DEVICES]


@app.post("/api/run", response_model=RunResponse,
          responses={422: {"model": ErrorBody}, 500: {"model": ErrorBody}})
def run(request: RunRequest) -> dict:
    # A plain def: FastAPI runs it in a worker thread, so a slow simulation
    # does not block other requests.
    outcome = run_test(
        request.params.algorithm,
        params_to_kwargs(request),
        mode=request.mode,
        slider=request.slider,
        noise_type=request.noise_type,
        readout_error=request.readout_error,
        device=request.device,
        shots=request.shots,
        zne_on=request.zne,
    )
    return outcome_to_json(outcome)


@app.post("/api/circuit/validate", response_model=Union[ValidateOk, ValidateFailed],
          responses={422: {"model": ErrorBody}})
def validate_circuit(request: ValidateRequest) -> dict:
    # Mistakes in the typed text are a normal answer (ok: false), not a 422.
    result = parse_gates(request.text, request.num_qubits)
    if result.circuit is None:
        return {"ok": False, "errors": [asdict(e) for e in result.errors]}
    return {"ok": True, "circuit": circuit_to_json(result.circuit)}
