"""Noisy Qubits: test quantum algorithms under noise, then mitigate.

Public surface (what the API, the notebooks and the report import):

    from noisy_qubits import run_test, REGISTRY, AlgorithmResult, RunOutcome
"""
from .algorithms import ALGORITHM_INFO, REGISTRY
from .result import AlgorithmResult, QubitProbability, RunOutcome, Verdict
from .scoring import pass_fraction, pass_line, passes, score_function
from .testflow import run_test

__all__ = [
    "AlgorithmResult", "RunOutcome", "QubitProbability", "Verdict",
    "REGISTRY", "ALGORITHM_INFO",
    "run_test", "passes", "pass_fraction", "pass_line", "score_function",
]