"""Circuits + scores the noise experiments run on.

One `Benchmark` per algorithm, built from the algorithm module's own build()
and score(), so the table measures exactly what the website runs. The pass
fraction comes from scoring.py, the same rule the test flow uses.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

from qiskit import QuantumCircuit

from ..algorithms import deutsch_jozsa, qft, qpe, simon, superposition
from ..scoring import pass_fraction

N = 10


@dataclass
class Benchmark:
    name: str
    circuit: QuantumCircuit
    score: Callable[[dict[str, int]], float]
    pass_fraction: float = 0.5   # pass if score >= pass_fraction * ideal (Simon's: 0.75)


def _superposition() -> Benchmark:
    qc = superposition.build(N)                   # H on every qubit
    return Benchmark("superposition", qc, lambda c: superposition.score(c, N))


def _qft_roundtrip(state: str = "0110010110") -> Benchmark:
    qc = qft.build(N, input_state=state)          # x gates, QFT, inverse QFT
    return Benchmark("qft_roundtrip", qc, lambda c: qft.score(c, state))


def _qpe(phase_k: int = 0b101100101) -> Benchmark:
    qc = qpe.build(N, phase_k=phase_k)            # 9 counting qubits + 1 eigenstate qubit
    return Benchmark("qpe", qc, lambda c: qpe.score(c, phase_k, N))


def _simon(secret: str = simon.DEFAULT_SECRET) -> Benchmark:
    qc = simon.build(secret)                      # 5 + 5 qubits
    return Benchmark("simon", qc, lambda c: simon.score(c, secret),
                     pass_fraction=pass_fraction(simon.NAME))


def _deutsch_jozsa(oracle: str, mask: int | None = None) -> Benchmark:
    qc = deutsch_jozsa.build(N, oracle=oracle, mask=mask)
    expected, m = qc.metadata["expected"], qc.metadata["n_inputs"]
    name = "dj_" + oracle.split("-")[0]
    return Benchmark(name, qc, lambda c: deutsch_jozsa.score(c, expected, m))


def all_benchmarks() -> list[Benchmark]:
    return [
        _superposition(),
        _deutsch_jozsa("constant-1"),
        _deutsch_jozsa("balanced", mask=2**(N - 1) - 1),   # every input qubit in the oracle
        _qft_roundtrip(),
        _qpe(),
        _simon(),
    ]
