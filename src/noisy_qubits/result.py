"""The shared formats: what one algorithm run returns, and what one test returns."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Literal

from qiskit import QuantumCircuit

if TYPE_CHECKING:  # only for type hints, so importing result.py stays light
    from .mitigation import ZNEResult

Verdict = Literal["PASS", "RECOVERED", "FAIL"]


@dataclass
class AlgorithmResult:
    name: str
    circuit: QuantumCircuit
    counts: dict[str, int]
    shots: int
    ideal_score: float          # theory value for a noise-free run
    baseline: float             # classical baseline
    score: float                # measured score
    meta: dict = field(default_factory=dict)

    @property
    def normalized(self) -> float:
        """(measured - baseline) / (ideal - baseline); PASS if >= T (plan 8.2)."""
        return (self.score - self.baseline) / (self.ideal_score - self.baseline)


@dataclass
class QubitProbability:
    """Chance that one measured bit reads 1, without and with noise."""
    qubit: int
    ideal: float
    noisy: float


@dataclass
class RunOutcome:
    """One finished test (plan Section 9.2): raw run, verdict, optional ZNE.

    The API turns this into the RunResponse JSON (docs/api-contract.md).
    """
    verdict: Verdict
    raw: AlgorithmResult        # the run with no error handling
    pass_line: float            # pass_fraction * ideal score
    mode: str                   # "uniform" or "device"
    slider: int
    slider_label: str           # e.g. "Slider 40 means 2% error per gate"
    noise_type: str
    readout_error: bool
    device: str | None
    mitigation: "ZNEResult | None"   # None when ZNE was off or not needed
    per_qubit: list[QubitProbability] = field(default_factory=list)

    @property
    def final_score(self) -> float:
        """The score the verdict rests on: the mitigated one if it rescued the run."""
        if self.verdict == "RECOVERED" and self.mitigation is not None:
            return self.mitigation.mitigated
        return self.raw.score