"""Bloch vectors and the state vector view (plan, Section 7). Member 3.

Ideal side: the Statevector of the circuit. Noisy side: a density matrix from Aer
with the noise model. Both use the circuit before measurement, so the final
measurements are removed first.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import DensityMatrix, Statevector, partial_trace, state_fidelity
from qiskit_aer import AerSimulator

TOP_STATES = 8  # rows of the state vector table (Section 7.2)

PAULI_X = np.array([[0, 1], [1, 0]], dtype=complex)
PAULI_Y = np.array([[0, -1j], [1j, 0]], dtype=complex)
PAULI_Z = np.array([[1, 0], [0, -1]], dtype=complex)


@dataclass
class QubitBloch:
    qubit: int
    ideal: tuple[float, float, float]
    noisy: tuple[float, float, float]


@dataclass
class StateRow:
    state: str  # like "0110010110"; the last character is qubit 0, as in the counts
    ideal_real: float
    ideal_imag: float
    ideal_probability: float
    noisy_probability: float


@dataclass
class StatesResult:
    bloch: list[QubitBloch]
    rows: list[StateRow]
    fidelity: float          # <ideal| rho |ideal>, 0 to 1
    purity: float            # Tr(rho^2), 0 to 1
    num_states: int          # 2^n
    stay_probability: float  # share of the probability that stays where the ideal put it


def ideal_state(circuit: QuantumCircuit) -> Statevector:
    """The noise-free state before measurement."""
    return Statevector.from_instruction(circuit.remove_final_measurements(inplace=False))


def noisy_state(circuit: QuantumCircuit, noise_model) -> DensityMatrix:
    """The state before measurement with noise: a density matrix from Aer."""
    qc = circuit.remove_final_measurements(inplace=False)
    qc.save_density_matrix()
    simulator = AerSimulator(method="density_matrix", noise_model=noise_model)
    # Level 0 keeps every gate, so every gate gets its noise (as in the diagram).
    compiled = transpile(qc, simulator, optimization_level=0)
    result = simulator.run(compiled, shots=1).result()
    return DensityMatrix(result.data(0)["density_matrix"])


def bloch_vector(rho: DensityMatrix, qubit: int) -> tuple[float, float, float]:
    """(x, y, z) of one qubit: trace out all the others, then read the three Paulis.

    A pure single qubit has length 1. Noise or entanglement makes it shorter.
    """
    others = []
    for i in range(rho.num_qubits):
        if i != qubit:
            others.append(i)
    small = partial_trace(rho, others) if others else rho
    m = small.data
    x = float(np.trace(m @ PAULI_X).real)
    y = float(np.trace(m @ PAULI_Y).real)
    z = float(np.trace(m @ PAULI_Z).real)
    return (x, y, z)


def bloch_list(ideal: Statevector, noisy: DensityMatrix) -> list[QubitBloch]:
    ideal_rho = DensityMatrix(ideal)
    result = []
    for q in range(ideal.num_qubits):
        result.append(QubitBloch(q, bloch_vector(ideal_rho, q), bloch_vector(noisy, q)))
    return result


def state_rows(ideal: Statevector, noisy: DensityMatrix, top: int = TOP_STATES) -> list[StateRow]:
    """The most likely basis states. Ranked by the larger of the two probabilities,
    so wrong states that only noise creates are shown too."""
    n = ideal.num_qubits
    amplitudes = ideal.data
    ideal_p = np.abs(amplitudes) ** 2
    noisy_p = np.real(np.diag(noisy.data))
    order = np.argsort(-np.maximum(ideal_p, noisy_p), kind="stable")
    rows = []
    for i in range(min(top, len(order))):
        index = int(order[i])
        rows.append(StateRow(
            state=format(index, f"0{n}b"),
            ideal_real=float(amplitudes[index].real),
            ideal_imag=float(amplitudes[index].imag),
            ideal_probability=float(ideal_p[index]),
            noisy_probability=float(noisy_p[index]),
        ))
    return rows


def compute_states(circuit: QuantumCircuit, noise_model) -> StatesResult:
    """Everything the Bloch tab and the State vector tab show."""
    ideal = ideal_state(circuit)
    noisy = noisy_state(circuit, noise_model)

    ideal_p = np.abs(ideal.data) ** 2
    noisy_p = np.real(np.diag(noisy.data))
    fidelity = float(state_fidelity(ideal, noisy, validate=False))
    return StatesResult(
        bloch=bloch_list(ideal, noisy),
        rows=state_rows(ideal, noisy),
        fidelity=min(1.0, max(0.0, fidelity)),
        purity=min(1.0, max(0.0, float(noisy.purity().real))),
        num_states=2 ** ideal.num_qubits,
        stay_probability=min(1.0, max(0.0, float(np.minimum(ideal_p, noisy_p).sum()))),
    )