import pytest
from qiskit import QuantumCircuit

from noisy_qubits.noise import build_noise_model
from noisy_qubits.states import TOP_STATES, compute_states, ideal_state, noisy_state


def length(v):
    return (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) ** 0.5


def test_h_gate_points_along_x():
    qc = QuantumCircuit(2, 2)
    qc.h(0)
    qc.measure([0, 1], [0, 1])  # the final measurements are removed first
    r = compute_states(qc, None)
    assert r.bloch[0].ideal == pytest.approx((1, 0, 0), abs=1e-9)
    assert r.bloch[1].ideal == pytest.approx((0, 0, 1), abs=1e-9)


def test_no_noise_matches_the_ideal_state():
    qc = QuantumCircuit(3)
    qc.h(0)
    qc.cx(0, 1)
    qc.ry(0.7, 2)
    r = compute_states(qc, None)
    assert r.fidelity == pytest.approx(1.0, abs=1e-9)
    assert r.purity == pytest.approx(1.0, abs=1e-9)
    assert r.stay_probability == pytest.approx(1.0, abs=1e-9)
    for q in r.bloch:
        assert q.noisy == pytest.approx(q.ideal, abs=1e-9)


def test_entangled_qubit_has_a_short_arrow_without_noise():
    qc = QuantumCircuit(2)
    qc.h(0)
    qc.cx(0, 1)
    r = compute_states(qc, None)
    assert length(r.bloch[0].ideal) == pytest.approx(0.0, abs=1e-9)
    assert {row.state for row in r.rows[:2]} == {"00", "11"}


def test_state_string_puts_qubit_zero_last():
    qc = QuantumCircuit(3)
    qc.x(0)
    r = compute_states(qc, None)
    assert r.rows[0].state == "001"
    assert r.rows[0].ideal_probability == pytest.approx(1.0)


def test_noise_shrinks_the_arrow_and_the_purity():
    qc = QuantumCircuit(2, 2)
    qc.x(0)
    for _ in range(40):  # 40 CX = identity, so the ideal state is |01>
        qc.cx(0, 1)
    qc.measure([0, 1], [0, 1])
    r = compute_states(qc, build_noise_model("uniform", 100))
    assert length(r.bloch[0].noisy) < length(r.bloch[0].ideal) - 0.3
    assert r.purity < 0.8
    assert r.fidelity < 0.8
    assert r.rows[0].state == "01"
    assert r.rows[0].noisy_probability < r.rows[0].ideal_probability


def test_table_has_at_most_eight_rows_and_all_the_states_are_counted():
    qc = QuantumCircuit(10)
    for q in range(10):
        qc.h(q)
    r = compute_states(qc, None)
    assert len(r.rows) == TOP_STATES
    assert r.num_states == 1024
    assert len(r.bloch) == 10
    assert len(r.rows[0].state) == 10


def test_gates_that_the_noise_model_does_not_know_still_get_noise():
    qc = QuantumCircuit(2)
    qc.h(0)
    for _ in range(30):
        qc.cp(0.5, 0, 1)
    assert noisy_state(qc, build_noise_model("uniform", 100)).purity() < ideal_state(qc).purity()