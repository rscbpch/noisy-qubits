import pytest
from qiskit import ClassicalRegister, QuantumCircuit, QuantumRegister

from noisy_qubits.circuit_run import prepare, run_circuit
from noisy_qubits.gate_text import parse_gates
from noisy_qubits.qasm_io import parse_qasm

HEADER = 'OPENQASM 2.0;\ninclude "qelib1.inc";\n'


def gates(text, n=3):
    return parse_gates(text, n).circuit


def qasm(body):
    result = parse_qasm(HEADER + body)
    assert result.errors == [], result.errors
    return result.circuit


BELL = gates("H 0\nCX 0 1", 2)


def run(circuit, **kwargs):
    options = {"slider": 1, "shots": 1024, "seed": 3, **kwargs}
    return run_circuit(circuit, **options)


# ---------- measurements and bit order ----------
def test_no_measurement_means_measure_all():
    prepared = prepare(gates("X 0", 3))
    assert prepared.added_measurements and prepared.circuit.num_clbits == 3
    r = run(gates("X 0", 3))
    assert r.ideal_probabilities == pytest.approx({"001": 1.0})  # rightmost is qubit 0
    assert r.added_measurements


def test_only_measured_bits_are_scored_in_classical_bit_order():
    # c[5] <- q[0] (reads 1), c[2] <- q[1] (reads 0). c[2] is the lower bit.
    circuit = qasm("qreg q[3];\ncreg c[8];\nx q[0];\nmeasure q[0] -> c[5];\nmeasure q[1] -> c[2];")
    r = run(circuit)
    assert not r.added_measurements
    assert r.ideal_probabilities == pytest.approx({"10": 1.0})
    assert set(max(r.counts, key=r.counts.get)) == {"0", "1"} and len(next(iter(r.counts))) == 2


def test_several_classical_registers_give_one_bitstring():
    circuit = qasm("qreg q[2];\ncreg a[1];\ncreg b[1];\nx q[1];\nmeasure q[0] -> a[0];\nmeasure q[1] -> b[0];")
    r = run(circuit)
    assert r.ideal_probabilities == pytest.approx({"10": 1.0})
    assert all(len(key) == 2 and " " not in key for key in r.counts)


def test_the_given_circuit_is_not_changed():
    circuit = gates("H 0", 2)
    run(circuit)
    assert circuit.count_ops() == {"h": 1}


# ---------- distributions and fidelity ----------
def test_ideal_probabilities_are_exact():
    assert run(BELL).ideal_probabilities == pytest.approx({"00": 0.5, "11": 0.5})


def test_more_noise_lowers_fidelity():
    circuit = qft_like = gates("X 0\n" + "H 0\nCX 0 1\nCX 1 2\n" * 10, 3)
    low = run(circuit, slider=1).fidelity
    high = run(qft_like, slider=100).fidelity
    assert 0 <= high < low <= 1


def test_noiseless_fidelity_shows_what_shot_noise_alone_does():
    spread = gates("\n".join(f"H {q}" for q in range(10)), 10)
    r = run(spread)
    assert r.noiseless_fidelity < 0.75   # 1024 shots cannot cover 1024 outcomes
    sharp = run(gates("X 0", 2))
    assert sharp.noiseless_fidelity == pytest.approx(1.0)


# ---------- without and with an expected bitstring ----------
def test_no_expected_bitstring_means_no_verdict_and_no_zne():
    r = run(BELL, slider=100, zne_on=True)
    assert r.scoring is None


def test_pass_uses_half_of_the_ideal_rate():
    r = run(BELL, expected="11")
    s = r.scoring
    assert s.expected == "11"
    assert s.ideal_score == pytest.approx(0.5)
    assert s.pass_line == pytest.approx(0.25)
    assert s.score == r.counts["11"] / r.shots
    assert s.verdict == "PASS" and s.mitigation is None


def test_fail_without_zne():
    noisy = gates("X 0\n" + "CX 0 1\nCX 0 1\n" * 40, 2)
    s = run(noisy, slider=100, expected="01").scoring
    assert s.verdict == "FAIL" and s.mitigation is None


def test_zne_runs_only_after_a_failure():
    noisy = gates("X 0\n" + "CX 0 1\nCX 0 1\n" * 25, 2)
    assert run(BELL, expected="00", zne_on=True).scoring.mitigation is None
    s = run(noisy, slider=80, expected="01", zne_on=True).scoring
    assert s.score < s.pass_line and s.mitigation is not None
    recovered = s.mitigation.reliable and s.mitigation.mitigated >= s.pass_line
    assert s.verdict == ("RECOVERED" if recovered else "FAIL")


def test_device_mode():
    r = run(BELL, mode="device", device="FakeKolkata", slider=50, expected="00")
    assert r.scoring.verdict == "PASS" and "real device" in r.slider_label.lower()


def test_readout_error_applies_to_uniform_mode():
    clean = run(gates("X 0", 10), expected="0000000001").scoring.score
    noisy = run(gates("X 0", 10), expected="0000000001", readout_error=True).scoring.score
    assert noisy < clean


# ---------- rejected input ----------
@pytest.mark.parametrize(
    "kwargs, words",
    [
        ({"expected": "1"}, "exactly 2"),
        ({"expected": "111"}, "exactly 2"),
        ({"expected": "1a"}, "0 and 1"),
        ({"expected": ""}, "0 and 1"),
        ({"expected": "01"}, "never appears"),
        ({"slider": 0}, "1 to 100"),
        ({"shots": 99}, "Shots"),
        ({"mode": "magic"}, "noise mode"),
        ({"noise_type": "magic"}, "noise type"),
        ({"mode": "device"}, "Pick a device"),
    ],
)
def test_bad_input(kwargs, words):
    with pytest.raises(ValueError, match=words):
        run(BELL, **kwargs)


def test_circuit_with_separate_registers_from_qiskit():
    qc = QuantumCircuit(QuantumRegister(2, "a"), ClassicalRegister(2, "z"))
    qc.x(0)
    qc.measure([0, 1], [0, 1])
    assert run(qc).ideal_probabilities == pytest.approx({"01": 1.0})
