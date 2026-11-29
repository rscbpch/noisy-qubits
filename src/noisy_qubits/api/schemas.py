"""Request and response shapes. They mirror frontend/src/api/types.ts (camelCase JSON)."""
from __future__ import annotations

from typing import Annotated, Any, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr, model_validator
from pydantic.alias_generators import to_camel

from ..noise import DEVICES, NOISE_TYPES
from ..testflow import MAX_SHOTS, MIN_SHOTS

AlgorithmId = Literal["superposition", "deutsch_jozsa", "qft", "qpe", "simon"]
DeviceId = Literal[DEVICES]  # type: ignore[valid-type]
NoiseTypeId = Literal[NOISE_TYPES]  # type: ignore[valid-type]


class Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


# ---------- request: the typed inputs of each algorithm ----------
# Ranges (2..10 qubits, bit lengths, phase k) are checked by the algorithm
# modules, which give the user-facing messages. Here only the types are checked.
class SuperpositionParams(Camel):
    algorithm: Literal["superposition"]
    n_qubits: StrictInt


class DeutschJozsaParams(Camel):
    algorithm: Literal["deutsch_jozsa"]
    n_qubits: StrictInt
    oracle: Literal["constant-0", "constant-1", "balanced"]
    truth_table: Optional[StrictStr] = None


class QftParams(Camel):
    algorithm: Literal["qft"]
    n_qubits: StrictInt
    input_state: StrictStr


class QpeParams(Camel):
    algorithm: Literal["qpe"]
    n_qubits: StrictInt
    phase_k: StrictInt


class SimonParams(Camel):
    algorithm: Literal["simon"]
    secret: StrictStr


Params = Annotated[
    Union[SuperpositionParams, DeutschJozsaParams, QftParams, QpeParams, SimonParams],
    Field(discriminator="algorithm"),
]


class RunRequest(Camel):
    params: Params
    mode: Literal["uniform", "device"]
    device: Optional[DeviceId] = None
    noise_type: NoiseTypeId = "depolarizing"
    readout_error: StrictBool = False
    slider: StrictInt = Field(ge=1, le=100)
    shots: StrictInt = Field(ge=MIN_SHOTS, le=MAX_SHOTS)
    zne: StrictBool = False

    @model_validator(mode="after")
    def _device_needed(self):
        if self.mode == "device" and self.device is None:
            raise ValueError("Pick a device when the noise mode is 'device'.")
        return self


# ---------- response ----------
class Circuit(Camel):
    num_qubits: int
    # Each op is {name, qubits, angle?, clbit?}. "angle" and "clbit" are left
    # out (not null) when they do not apply, as in frontend/src/api/types.ts.
    ops: list[dict[str, Any]]


class ZneData(Camel):
    factors: list[float]
    scores: list[float]
    raw: float
    mitigated: float
    method: Literal["exponential", "linear", "richardson"]
    curve: list[tuple[float, float]]
    reliable: bool


class QubitProbability(Camel):
    qubit: int
    ideal: float
    noisy: float


class RunResponse(Camel):
    circuit: Circuit
    slider_label: str
    shots: int
    counts: dict[str, int]
    ideal_score: float
    score: float
    baseline: float
    pass_line: float
    verdict: Literal["PASS", "RECOVERED", "FAIL"]
    mitigation: Optional[ZneData]
    per_qubit: list[QubitProbability]


class AlgorithmInfo(Camel):
    id: AlgorithmId
    label: str
    min_qubits: int
    max_qubits: int


class DeviceInfo(Camel):
    id: DeviceId
    num_qubits: int


# ---------- POST /api/circuit/validate ----------
class ValidateRequest(Camel):
    # "qasm" is added with the QASM import.
    format: Literal["gates"]
    # 200 gate lines need far less; the cap only stops huge requests.
    text: StrictStr = Field(max_length=20_000)
    num_qubits: StrictInt


class LineErrorBody(Camel):
    line: Optional[int]  # null when no single line is at fault
    message: str


class ValidateOk(Camel):
    ok: Literal[True]
    circuit: Circuit


class ValidateFailed(Camel):
    ok: Literal[False]
    errors: list[LineErrorBody]


class ErrorBody(BaseModel):
    message: str