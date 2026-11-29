"""Run the user's own circuit (from the gate box or QASM). See docs/run-circuit.md.

An imported circuit has no known correct answer, so the result is the ideal and
noisy distributions and their fidelity. With an expected bitstring it is also
scored with the same test flow as the built-in algorithms (testflow.py).

Bit order is Qiskit's: the RIGHTMOST character is the lowest classical bit.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np
from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector, hellinger_fidelity

from .algorithms.deutsch_jozsa import InputError
from .mitigation import ZNEResult, zne
from .noise import (
    DEFAULT_READOUT,
    DEVICES,
    NOISE_TYPES,
    build_noise_model,
    run_counts,
    slider_label,
)
from .noise.slider import validate_slider
from .scoring import pass_line, reaches
from .testflow import MAX_SHOTS, MIN_SHOTS

NAME = "custom"          # takes the default pass rule: 50% of the ideal
_NEVER = 1e-9            # a smaller ideal probability counts as "never appears"


@dataclass
class Prepared:
    circuit: QuantumCircuit   # measures into one register with no unused bits
    measured: list[int]       # measured[i] is the qubit read into classical bit i
    added_measurements: bool


@dataclass
class Scoring:
    expected: str
    ideal_score: float   # exact probability of "expected" without noise
    score: float         # share of noisy shots that read "expected"
    pass_line: float
    verdict: str         # PASS, RECOVERED or FAIL
    mitigation: Optional[ZNEResult]


@dataclass
class CircuitRun:
    shots: int
    slider_label: str
    added_measurements: bool
    ideal_probabilities: dict[str, float]  # exact
    counts: dict[str, int]                 # noisy
    fidelity: float                        # noisy counts against the exact ideal
    noiseless_fidelity: float              # the same for a noise-free sample
    scoring: Optional[Scoring]             # None without an expected bitstring


def prepare(circuit: QuantumCircuit) -> Prepared:
    """A copy that is ready to simulate.

    No measurements: every qubit is measured. Otherwise only the classical bits
    that are used are kept, in their original order, so an 8-bit register with
    two measurements gives 2-character results.
    """
    gates, measures = [], {}
    for inst in circuit.data:
        qubits = [circuit.find_bit(q).index for q in inst.qubits]
        if inst.operation.name == "measure":
            measures[circuit.find_bit(inst.clbits[0]).index] = qubits[0]
        elif inst.operation.name != "barrier":
            gates.append((inst.operation, qubits))

    added = not measures
    measured = list(range(circuit.num_qubits)) if added else [measures[c] for c in sorted(measures)]
    ready = QuantumCircuit(circuit.num_qubits, len(measured))
    for operation, qubits in gates:
        ready.append(operation, qubits)
    # Safe at the end: the import rejects gates on a qubit after it is measured.
    for clbit, qubit in enumerate(measured):
        ready.measure(qubit, clbit)
    return Prepared(ready, measured, added)


def _exact_ideal(prepared: Prepared) -> dict[str, float]:
    gates_only = prepared.circuit.remove_final_measurements(inplace=False)
    # Result i of "probabilities" has bit 0 for the first qubit listed.
    values = Statevector.from_instruction(gates_only).probabilities(prepared.measured)
    width = len(prepared.measured)
    return {format(i, f"0{width}b"): float(p) for i, p in enumerate(values) if p > 1e-12}


def _noiseless_fidelity(ideal: dict[str, float], shots: int, seed: Optional[int]) -> float:
    """Fidelity of a perfect run with this many shots: only shot noise lowers it."""
    probabilities = np.array(list(ideal.values()))
    drawn = np.random.default_rng(seed).multinomial(shots, probabilities / probabilities.sum())
    sample = {key: int(n) for key, n in zip(ideal, drawn) if n}
    return float(hellinger_fidelity(sample, ideal))


def _check_expected(expected: str, width: int, ideal: dict[str, float]) -> None:
    if not isinstance(expected, str) or not expected or set(expected) - {"0", "1"}:
        raise InputError("The expected bitstring may only contain 0 and 1.")
    if len(expected) != width:
        raise InputError(
            f"The expected bitstring must have exactly {width} characters, one for each measured bit."
        )
    if ideal.get(expected, 0.0) <= _NEVER:
        raise InputError(
            "The expected bitstring never appears without noise, so it cannot be scored. "
            "Remember that the rightmost character is the lowest bit."
        )


def run_circuit(
    circuit: QuantumCircuit,
    *,
    mode: str = "uniform",
    slider: int = 50,
    noise_type: str = "depolarizing",
    readout_error: bool = False,
    device: Optional[str] = None,
    shots: int = 1024,
    expected: Optional[str] = None,
    zne_on: bool = False,
    zne_method: str = "exponential",
    seed: Optional[int] = None,
) -> CircuitRun:
    """Run a circuit with noise and compare it with the ideal.

    noise_type and readout_error apply to uniform mode only.
    Raises ValueError (usually InputError) for invalid input, before simulating.
    """
    if mode not in ("uniform", "device"):
        raise InputError(f"Unknown noise mode {mode!r}; use 'uniform' or 'device'.")
    validate_slider(slider)
    if noise_type not in NOISE_TYPES:
        raise InputError(f"Unknown noise type {noise_type!r}; choose one of {NOISE_TYPES}.")
    if mode == "device" and device not in DEVICES:
        raise InputError(f"Pick a device: {', '.join(DEVICES)}.")
    if type(shots) is not int or not MIN_SHOTS <= shots <= MAX_SHOTS:
        raise InputError(f"Shots must be a whole number from {MIN_SHOTS} to {MAX_SHOTS}.")

    prepared = prepare(circuit)
    ideal = _exact_ideal(prepared)
    if expected is not None:
        _check_expected(expected, len(prepared.measured), ideal)

    if mode == "uniform":
        device = None
        noise_model = build_noise_model(
            "uniform", slider, noise_type, readout=DEFAULT_READOUT if readout_error else 0.0
        )
    else:
        noise_model = build_noise_model("device", slider, device=device)
    counts = run_counts(prepared.circuit, shots, noise_model, device=device, seed=seed)

    scoring = None
    if expected is not None:
        def score_of(result: dict[str, int]) -> float:
            return result.get(expected, 0) / sum(result.values())

        score = score_of(counts)
        line = pass_line(NAME, ideal[expected])
        mitigation = None
        if reaches(score, line):
            verdict = "PASS"
        elif not zne_on:
            verdict = "FAIL"
        else:
            mitigation = zne(prepared.circuit, noise_model, shots, score_of,
                             device=device, method=zne_method, seed=seed)
            recovered = mitigation.reliable and reaches(mitigation.mitigated, line)
            verdict = "RECOVERED" if recovered else "FAIL"
        scoring = Scoring(expected, ideal[expected], score, line, verdict, mitigation)

    return CircuitRun(
        shots=shots,
        slider_label=slider_label(mode, slider),
        added_measurements=prepared.added_measurements,
        ideal_probabilities=ideal,
        counts=counts,
        fidelity=float(hellinger_fidelity(counts, ideal)),
        noiseless_fidelity=_noiseless_fidelity(ideal, shots, seed),
        scoring=scoring,
    )
