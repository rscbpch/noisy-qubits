"""Request and response shapes. They mirror frontend/src/api/types.ts (camelCase JSON)."""
from __future__ import annotations

from typing import Annotated, Any, Literal, Optional, Union

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    StrictStr,
    model_validator,
)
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
    # Balanced oracle f(x) = mask . x (mod 2). Send the same mask to get the
    # same circuit in every run (devices, QASM export, compare grid). When it
    # is left out the API picks one and returns it in RunResponse.oracle.
    mask: Optional[StrictInt] = None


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
    # Fixes the simulator's random numbers (and the balanced oracle when no
    # mask is given), so the same request gives the same counts.
    seed: Optional[StrictInt] = Field(default=None, ge=0)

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


class OracleInfo(Camel):
    """Deutsch-Jozsa only: which oracle was run."""
    expected: Literal["constant", "balanced"]
    kind: Literal["constant-0", "constant-1", "balanced", "typed"]
    mask: Optional[int] = None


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
    oracle: Optional[OracleInfo] = None


class AlgorithmInfo(Camel):
    id: AlgorithmId
    label: str
    min_qubits: int
    max_qubits: int


class DeviceInfo(Camel):
    id: DeviceId
    num_qubits: int


# ---------- POST /api/circuit/validate ----------
class ValidateGates(Camel):
    format: Literal["gates"]
    # 200 gate lines need far less; the cap only stops huge requests.
    text: StrictStr = Field(max_length=20_000)
    num_qubits: StrictInt


class ValidateQasm(Camel):
    format: Literal["qasm"]
    # The real limit is 100 KB, reported as a normal error by qasm_io.py.
    text: StrictStr = Field(max_length=200_000)


ValidateRequest = Annotated[Union[ValidateGates, ValidateQasm], Field(discriminator="format")]


class LineErrorBody(Camel):
    line: Optional[int]  # null when no single line is at fault
    message: str


class ValidateOk(Camel):
    ok: Literal[True]
    circuit: Circuit


class ValidateFailed(Camel):
    ok: Literal[False]
    errors: list[LineErrorBody]


# ---------- POST /api/qasm ----------
class QasmRequest(Camel):
    params: Params


class QasmResponse(Camel):
    qasm: str


# ---------- POST /api/run-circuit (docs/run-circuit.md) ----------
class RunNoise(Camel):
    """The noise settings, as in RunRequest, plus the optional expected answer."""

    expected: Optional[StrictStr] = Field(default=None, max_length=10)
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


class RunGates(RunNoise):
    format: Literal["gates"]
    text: StrictStr = Field(max_length=20_000)
    num_qubits: StrictInt


class RunQasm(RunNoise):
    format: Literal["qasm"]
    text: StrictStr = Field(max_length=200_000)


RunCircuitRequest = Annotated[Union[RunGates, RunQasm], Field(discriminator="format")]


class CircuitScoring(Camel):
    expected: str
    ideal_score: float
    score: float
    pass_line: float
    verdict: Literal["PASS", "RECOVERED", "FAIL"]
    mitigation: Optional[ZneData]


class CircuitRunBody(Camel):
    circuit: Circuit
    slider_label: str
    shots: int
    added_measurements: bool
    ideal_probabilities: dict[str, float]
    counts: dict[str, int]
    fidelity: float
    noiseless_fidelity: float
    scoring: Optional[CircuitScoring]  # null without an expected bitstring


class RunCircuitOk(CircuitRunBody):
    ok: Literal[True]

# ---------- POST /api/states ----------
class BlochVector(Camel):
    x: float
    y: float
    z: float


class QubitBloch(Camel):
    qubit: int
    ideal: BlochVector
    noisy: BlochVector


class StateVectorRow(Camel):
    state: str
    ideal_real: float
    ideal_imag: float
    ideal_probability: float
    noisy_probability: float


class StateVectorData(Camel):
    rows: list[StateVectorRow]
    fidelity: float
    purity: float
    num_states: int
    stay_probability: float


class StatesResponse(Camel):
    bloch: list[QubitBloch]
    state_vector: StateVectorData

class ErrorBody(BaseModel):
    message: str