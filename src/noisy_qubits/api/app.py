"""The FastAPI app. Run it with:

    uv run uvicorn noisy_qubits.api:app --reload

In development Vite forwards /api to port 8000 (frontend/vite.config.ts).
When the website is hosted elsewhere (e.g. Vercel), list its address in the
ALLOWED_ORIGINS environment variable, comma separated, so the browser may call
this API: ALLOWED_ORIGINS=https://noisy-qubits.vercel.app
Every error has the body {"message": "..."} so the website can show it as is.
"""
from __future__ import annotations

import logging
import os
from dataclasses import asdict
from typing import Union

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from ..algorithms import ALGORITHM_INFO, deutsch_jozsa, qft, qpe, simon, superposition
from ..circuit_run import run_circuit
from ..gate_text import parse_gates
from ..noise import DEVICES, build_noise_model
from ..noise.devices import get_backend
from ..qasm_io import export_qasm, parse_qasm
from ..states import compute_states
from ..testflow import run_test
from .schemas import (
    AlgorithmInfo, DeviceInfo, ErrorBody, QasmRequest, QasmResponse, RunRequest, RunResponse,
    RunCircuitOk, RunCircuitRequest, StatesResponse, ValidateFailed, ValidateOk, ValidateRequest,
)
from .serialize import (
    circuit_run_to_json, circuit_to_json, outcome_to_json, params_to_kwargs, states_to_json,
)

log = logging.getLogger("noisy_qubits.api")
app = FastAPI(title="Noisy Qubits API")

# Only needed when the website and the API are on different addresses.
_origins = [o.strip().rstrip("/") for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
if _origins:
    app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_methods=["GET", "POST"],
                       allow_headers=["Content-Type"])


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
        seed=request.seed,
    )
    return outcome_to_json(outcome)


def _parse(request):
    """Gate text or QASM -> ParseResult."""
    if request.format == "qasm":
        return parse_qasm(request.text)
    return parse_gates(request.text, request.num_qubits)


def _text_errors(result) -> dict:
    return {"ok": False, "errors": [asdict(e) for e in result.errors]}


@app.post("/api/circuit/validate", response_model=Union[ValidateOk, ValidateFailed],
          responses={422: {"model": ErrorBody}})
def validate_circuit(request: ValidateRequest) -> dict:
    # Mistakes in the typed text are a normal answer (ok: false), not a 422.
    result = _parse(request)
    if result.circuit is None:
        return _text_errors(result)
    return {"ok": True, "circuit": circuit_to_json(result.circuit)}


_BUILDERS = {
    "superposition": superposition.build,
    "deutsch_jozsa": deutsch_jozsa.build,
    "qft": qft.build,
    "qpe": qpe.build,
    "simon": simon.build,
}


@app.post("/api/qasm", response_model=QasmResponse, responses={422: {"model": ErrorBody}})
def qasm(request: QasmRequest) -> dict:
    # The user-level circuit, not run and not transpiled for a device.
    circuit = _BUILDERS[request.params.algorithm](**params_to_kwargs(request))
    notes = []
    meta = circuit.metadata or {}
    if meta.get("oracle") == "balanced":
        notes.append(f"Balanced oracle mask = {meta['mask']}.")
        if getattr(request.params, "mask", None) is None:
            # No mask sent: build() picked one at random.
            notes.append("The balanced oracle is chosen at random, so a test run may use a different one. "
                         "Send this mask to run the same oracle.")
    return {"qasm": export_qasm(circuit, notes)}


@app.post("/api/run-circuit", response_model=Union[RunCircuitOk, ValidateFailed],
          responses={422: {"model": ErrorBody}, 500: {"model": ErrorBody}})
def run_own_circuit(request: RunCircuitRequest) -> dict:
    # A plain def, like /api/run, so a slow simulation runs in a worker thread.
    # Mistakes in the text are answered as in /api/circuit/validate.
    parsed = _parse(request)
    if parsed.circuit is None:
        return _text_errors(parsed)
    outcome = run_circuit(
        parsed.circuit,
        mode=request.mode,
        slider=request.slider,
        noise_type=request.noise_type,
        readout_error=request.readout_error,
        device=request.device,
        shots=request.shots,
        expected=request.expected,
        zne_on=request.zne,
    )
    return circuit_run_to_json(parsed.circuit, outcome)


def _noise_model(request: RunRequest):
    """The noise model of a /api/run request. Readout error is left out: it only
    changes the final measurement, and the state views are before measurement."""
    if request.mode == "uniform":
        return build_noise_model("uniform", request.slider, request.noise_type)
    return build_noise_model("device", request.slider, device=request.device)


@app.post("/api/states", response_model=StatesResponse,
          responses={422: {"model": ErrorBody}, 500: {"model": ErrorBody}})
def states(request: RunRequest) -> dict:
    # The same body as /api/run (shots and zne are ignored). A separate endpoint, so
    # /api/run stays fast: the density matrix costs a few seconds at 10 qubits.
    circuit = _BUILDERS[request.params.algorithm](**params_to_kwargs(request))
    return states_to_json(compute_states(circuit, _noise_model(request)))