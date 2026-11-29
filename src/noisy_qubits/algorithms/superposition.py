"""Algorithm 1: superposition / quantum randomness (H on every qubit).

Score = 1 - 2 * mean over qubits of |P(qubit reads 1) - 1/2|.
A fair coin on every qubit scores 1.0 (about 0.97 at 1024 shots because of shot
noise). A qubit stuck on 0 or 1 scores 0, so a fixed classical output has
baseline 0. Gate noise leaves the distribution almost uniform, so this control
case passes at nearly every level; only readout error pushes it down.

uniformity() (closeness of the whole 2**n distribution to uniform) is kept
for the notebook and is stored in meta, but it is not the score: at 10 qubits
and 1024 shots it is only about 0.64 even with no noise.
"""
from __future__ import annotations

from typing import Optional

from qiskit import QuantumCircuit

from ..noise import run_counts
from ..result import AlgorithmResult
from .deutsch_jozsa import InputError

NAME = "superposition"
MIN_QUBITS = 2
MAX_QUBITS = 10
BASELINE = 0.0  # a fixed classical output (every qubit stuck) scores 0


def _check_qubits(n_qubits: int) -> None:
    if isinstance(n_qubits, bool) or not isinstance(n_qubits, int) \
            or not MIN_QUBITS <= n_qubits <= MAX_QUBITS:
        raise InputError("Qubit count must be a whole number from 2 to 10.")


def build(n_qubits: int = 10) -> QuantumCircuit:
    _check_qubits(n_qubits)
    qc = QuantumCircuit(n_qubits, n_qubits)
    qc.h(range(n_qubits))
    qc.measure(range(n_qubits), range(n_qubits))
    qc.metadata = {"n_qubits": n_qubits}
    return qc


def uniformity(counts: dict[str, int], n_qubits: int) -> float:
    """1 - total variation distance to the uniform distribution."""
    shots = sum(counts.values())
    uni = 1 / 2**n_qubits
    seen = sum(abs(c / shots - uni) for c in counts.values())
    unseen = (2**n_qubits - len(counts)) * uni
    return 1 - 0.5 * (seen + unseen)


def score(counts: dict[str, int], n_qubits: int) -> float:
    """1 - 2 * mean|P(qubit = 1) - 1/2| over the n qubits."""
    shots = sum(counts.values())
    ones = [0] * n_qubits
    for key, value in counts.items():
        for i, ch in enumerate(reversed(key.replace(" ", ""))):  # rightmost = qubit 0
            if ch == "1":
                ones[i] += value
    return 1 - 2 * sum(abs(o / shots - 0.5) for o in ones) / n_qubits


def run(
    n_qubits: int = 10,
    shots: int = 1024,
    noise_model=None,
    *,
    device: Optional[str] = None,
    seed: Optional[int] = None,
) -> AlgorithmResult:
    if isinstance(shots, bool) or not isinstance(shots, int) or shots < 1:
        raise InputError("Shots must be a positive whole number.")
    qc = build(n_qubits)
    counts = run_counts(qc, shots, noise_model, device=device, seed=seed)
    return AlgorithmResult(
        name=NAME,
        circuit=qc,
        counts=counts,
        shots=shots,
        ideal_score=1.0,
        baseline=BASELINE,
        score=score(counts, n_qubits),
        meta={"n_qubits": n_qubits, "uniformity": uniformity(counts, n_qubits)},
    )