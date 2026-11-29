"""Circuits + scores the noise experiments run on.

One `Benchmark` per algorithm, built from the algorithm module's own build()
and score(), so the table measures exactly what the website runs. Only
Superposition is defined here: its module still scores with uniformity()
(about 0.64 ideal), and the contract asks for the per-qubit bias score below.
Deutsch-Jozsa has no score() yet, so its success_rate() is wrapped here.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

import numpy as np
from qiskit import QuantumCircuit

from ..algorithms import deutsch_jozsa, qft, qpe, simon

N = 10


@dataclass
class Benchmark:
    name: str
    circuit: QuantumCircuit
    score: Callable[[dict[str, int]], float]
    pass_fraction: float = 0.5   # pass if score >= pass_fraction * ideal (Simon's: 0.75)


def _superposition() -> Benchmark:
    qc = QuantumCircuit(N, N)
    qc.h(range(N))
    qc.measure(range(N), range(N))

    def score(counts):  # 1 - 2*mean|P(qubit=1) - 0.5|: ~0.97 ideal at 1024 shots
        tot = sum(counts.values())
        p1 = np.zeros(N)
        for key, v in counts.items():
            for i, ch in enumerate(reversed(key.replace(" ", ""))):
                p1[i] += v * (ch == "1")
        return float(1 - 2 * np.mean(np.abs(p1 / tot - 0.5)))

    return Benchmark("superposition", qc, score)


def _qft_roundtrip(state: str = "0110010110") -> Benchmark:
    qc = qft.build(N, input_state=state)          # x gates, QFT, inverse QFT
    return Benchmark("qft_roundtrip", qc, lambda c: qft.score(c, state))


def _qpe(phase_k: int = 0b101100101) -> Benchmark:
    qc = qpe.build(N, phase_k=phase_k)            # 9 counting qubits + 1 eigenstate qubit
    return Benchmark("qpe", qc, lambda c: qpe.score(c, phase_k, N))


def _simon(secret: str = simon.DEFAULT_SECRET) -> Benchmark:
    qc = simon.build(secret)                      # 5 + 5 qubits
    return Benchmark("simon", qc, lambda c: simon.score(c, secret), pass_fraction=simon.PASS_LINE)


def _deutsch_jozsa(oracle: str, mask: int | None = None) -> Benchmark:
    qc = deutsch_jozsa.build(N, oracle=oracle, mask=mask)
    expected, m = qc.metadata["expected"], qc.metadata["n_inputs"]
    name = "dj_" + oracle.split("-")[0]
    return Benchmark(name, qc, lambda c: deutsch_jozsa.success_rate(c, expected, m))


def all_benchmarks() -> list[Benchmark]:
    return [
        _superposition(),
        _deutsch_jozsa("constant-1"),
        _deutsch_jozsa("balanced", mask=2**(N - 1) - 1),   # every input qubit in the oracle
        _qft_roundtrip(),
        _qpe(),
        _simon(),
    ]
