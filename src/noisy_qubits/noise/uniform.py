"""Uniform noise mode: one error probability per gate (plan, Section 6)."""
from __future__ import annotations

from qiskit_aer.noise import (
    NoiseModel,
    ReadoutError,
    amplitude_damping_error,
    depolarizing_error,
    pauli_error,
)

from .slider import uniform_errors

NOISE_TYPES = ("depolarizing", "bit_flip", "phase_flip", "amplitude_damping", "readout")

# Gate names the noise attaches to. Circuits are simulated as written, so
# a cp or swap counts as ONE two-qubit gate here (the device mode transpiles
# and therefore pays for the real gate count).
GATES_1Q = ["id", "x", "y", "z", "h", "s", "sdg", "t", "tdg", "sx", "rx", "ry", "rz", "p", "u"]
GATES_2Q = ["cx", "cy", "cz", "cp", "swap", "crx", "cry", "crz"]
GATES_3Q = ["ccx"]


# What the "Add readout error" checkbox adds in uniform mode: close to the
# median readout error of the three fake devices (1.0% to 1.6%).
DEFAULT_READOUT = 0.02

# A 1 is misread as 0 this many times as often as a 0 is misread as 1.
# The fake devices give about 2 (Guadalupe 4, Kolkata 1, Montreal 2): a |1>
# can decay during the measurement, a |0> cannot.
READOUT_ASYMMETRY = 2.0

MAX_READOUT = 0.5  # above this a reading is worse than a coin flip


def readout_flips(r: float) -> tuple[float, float]:
    """(P(read 1 | 0), P(read 0 | 1)) for an average readout error r."""
    k = READOUT_ASYMMETRY
    return 2 * r / (1 + k), 2 * k * r / (1 + k)


def _readout_error(r: float) -> ReadoutError:
    """Asymmetric readout error with average flip probability r."""
    p01, p10 = readout_flips(r)
    return ReadoutError([[1 - p01, p01], [p10, 1 - p10]])


def _per_qubit_error(noise_type: str, p: float):
    """One-qubit error with probability p (gamma = p for T1)."""
    if noise_type == "bit_flip":
        return pauli_error([("X", p), ("I", 1 - p)])
    if noise_type == "phase_flip":
        return pauli_error([("Z", p), ("I", 1 - p)])
    return amplitude_damping_error(p)  # "amplitude_damping"


def _on_n_qubits(err, n: int):
    """The same independent one-qubit error on each of n qubits of a gate."""
    out = err
    for _ in range(n - 1):
        out = out.tensor(err)
    return out


def build_uniform_noise_model(
    slider: int, noise_type: str = "depolarizing", readout: float = 0.0
) -> NoiseModel:
    if noise_type not in NOISE_TYPES:
        raise ValueError(f"Unknown noise type {noise_type!r}; choose one of {NOISE_TYPES}.")
    if not 0 <= readout <= MAX_READOUT:
        raise ValueError(f"Readout error must be between 0 and {MAX_READOUT}, got {readout}.")
    p1, p2 = uniform_errors(slider)
    nm = NoiseModel(basis_gates=GATES_1Q + GATES_2Q + GATES_3Q)

    if noise_type == "depolarizing":
        nm.add_all_qubit_quantum_error(depolarizing_error(p1, 1), GATES_1Q)
        nm.add_all_qubit_quantum_error(depolarizing_error(p2, 2), GATES_2Q)
        nm.add_all_qubit_quantum_error(depolarizing_error(p2, 3), GATES_3Q)
    elif noise_type != "readout":
        # bit_flip / phase_flip / amplitude_damping: each qubit a gate touches
        # gets the error independently, with the same p as depolarizing uses.
        for gates, n, p in ((GATES_1Q, 1, p1), (GATES_2Q, 2, p2), (GATES_3Q, 3, p2)):
            nm.add_all_qubit_quantum_error(_on_n_qubits(_per_qubit_error(noise_type, p), n), gates)
    else:  # "readout": no gate noise, readout error on the same scale as p2
        readout = max(readout, p2)

    if readout > 0:
        nm.add_all_qubit_readout_error(_readout_error(readout))
    return nm
