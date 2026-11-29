"""Scoring and the pass rule (plan, Section 9.1).

    PASS if measured score >= pass_fraction * ideal score

pass_fraction is 50% for every algorithm and 75% for Simon's (its baseline is
1/2, so 50% would be random guessing). Change a fraction in PASS_FRACTIONS only;
the test flow, the API and the experiments all read it from here.

The classical baseline is NOT part of the pass rule. It is only drawn as a line.
"""
from __future__ import annotations

from typing import Callable

from .algorithms import deutsch_jozsa, qft, qpe, simon, superposition
from .algorithms.deutsch_jozsa import InputError
from .result import AlgorithmResult, QubitProbability

DEFAULT_PASS_FRACTION = 0.5
PASS_FRACTIONS: dict[str, float] = {
    "simon": simon.PASS_LINE,   # 0.75: halfway between random (0.5) and perfect (1.0)
}
_EPS = 1e-9   # so a score exactly on the line passes despite float rounding


def pass_fraction(algorithm: str) -> float:
    return PASS_FRACTIONS.get(algorithm, DEFAULT_PASS_FRACTION)


def pass_line(algorithm: str, ideal_score: float) -> float:
    """The score a run must reach. Relative to the ideal, not to 100%."""
    return pass_fraction(algorithm) * ideal_score


def reaches(value: float, line: float) -> bool:
    return value >= line - _EPS


def passes(result: AlgorithmResult) -> bool:
    """The pass rule applied to one algorithm run."""
    return reaches(result.score, pass_line(result.name, result.ideal_score))


def score_function(result: AlgorithmResult) -> Callable[[dict[str, int]], float]:
    """counts -> score, for the same algorithm settings as `result`.

    Needed to re-score the extra runs that zero-noise extrapolation makes.
    """
    m, name = result.meta, result.name
    if name == superposition.NAME:
        return lambda c: superposition.score(c, m["n_qubits"])
    if name == deutsch_jozsa.NAME:
        return lambda c: deutsch_jozsa.score(c, m["expected"], m["n_inputs"])
    if name == qft.NAME:
        return lambda c: qft.score(c, m["input_state"])
    if name == qpe.NAME:
        return lambda c: qpe.score(c, m["phase_k"], m["n_qubits"])
    if name == simon.NAME:
        return lambda c: simon.score(c, m["secret"])
    raise InputError(f"Unknown algorithm {name!r}.")


def bit_probabilities(counts: dict[str, int], n_bits: int) -> list[float]:
    """P(bit i reads 1) for each measured bit. Bit 0 is the rightmost character."""
    shots = sum(counts.values())
    ones = [0] * n_bits
    for key, value in counts.items():
        for i, ch in enumerate(reversed(key.replace(" ", ""))):
            if ch == "1" and i < n_bits:
                ones[i] += value
    return [o / shots for o in ones]


def per_qubit(ideal_counts: dict[str, int], noisy_counts: dict[str, int], n_bits: int) -> list[QubitProbability]:
    """The per-qubit graph data: chance each measured qubit reads 1, ideal vs noisy."""
    ideal = bit_probabilities(ideal_counts, n_bits)
    noisy = bit_probabilities(noisy_counts, n_bits)
    return [QubitProbability(i, ideal[i], noisy[i]) for i in range(n_bits)]