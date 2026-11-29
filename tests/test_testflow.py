import pytest

from noisy_qubits import run_test
from noisy_qubits import testflow
from noisy_qubits.algorithms.deutsch_jozsa import InputError
from noisy_qubits.mitigation import ZNEResult


def _fake_zne(mitigated, reliable=True):
    def fake(circuit, noise_model, shots, score_fn, **kwargs):
        return ZNEResult((1, 2, 3), [0.1, 0.05, 0.02], mitigated, 0.1, "exponential", [(0, mitigated)], reliable)
    return fake


QFT = {"n_qubits": 10, "input_state": "0110010110"}


def test_pass_needs_no_mitigation():
    o = run_test("deutsch_jozsa", {"n_qubits": 5, "oracle": "balanced"}, slider=10, zne_on=True, seed=1)
    assert o.verdict == "PASS" and o.mitigation is None
    assert o.pass_line == 0.5 and o.final_score == o.raw.score
    assert o.slider_label == "Slider 10 means 0.5% error per gate"


def test_fail_when_zne_is_off():
    o = run_test("qft", QFT, slider=100, zne_on=False, seed=1)
    assert o.verdict == "FAIL" and o.mitigation is None and o.raw.score < o.pass_line


def test_recovered_when_zne_lifts_it_over_the_line(monkeypatch):
    monkeypatch.setattr(testflow, "zne", _fake_zne(0.9))
    o = run_test("qft", QFT, slider=100, zne_on=True, seed=1)
    assert o.verdict == "RECOVERED" and o.final_score == 0.9 and o.raw.score < 0.5


def test_fail_when_zne_stays_below_the_line(monkeypatch):
    monkeypatch.setattr(testflow, "zne", _fake_zne(0.3))
    assert run_test("qft", QFT, slider=100, zne_on=True, seed=1).verdict == "FAIL"


def test_unreliable_zne_is_never_recovered(monkeypatch):
    monkeypatch.setattr(testflow, "zne", _fake_zne(0.9, reliable=False))
    assert run_test("qft", QFT, slider=100, zne_on=True, seed=1).verdict == "FAIL"


def test_real_zne_runs_and_keeps_both_scores():
    o = run_test("qpe", {"n_qubits": 10, "phase_k": 181}, slider=60, zne_on=True, seed=1)
    assert o.verdict in ("RECOVERED", "FAIL")
    assert o.mitigation is not None and o.mitigation.raw == pytest.approx(o.raw.score, abs=0.1)


def test_simon_uses_the_75_percent_line():
    o = run_test("simon", {"secret": "10101"}, slider=1, seed=1)
    assert o.pass_line == 0.75 and o.verdict == "PASS"


def test_device_mode():
    o = run_test("deutsch_jozsa", {"n_qubits": 10, "oracle": "constant-1"},
                 mode="device", device="FakeGuadalupe", slider=50, seed=1)
    assert o.device == "FakeGuadalupe" and o.noise_type == "mixed"
    assert o.slider_label == "Slider 50 means 1x the real device error rates"
    assert len(o.per_qubit) == 9


def test_per_qubit_has_one_entry_per_measured_bit():
    assert len(run_test("superposition", {"n_qubits": 6}, seed=1).per_qubit) == 6
    assert len(run_test("simon", {"secret": "101"}, seed=1).per_qubit) == 3


@pytest.mark.parametrize("kwargs", [
    dict(algorithm="nope"),
    dict(algorithm="qft", params={"oops": 1}),
    dict(algorithm="qft", mode="cloud"),
    dict(algorithm="qft", slider=0),
    dict(algorithm="qft", slider=101),
    dict(algorithm="qft", noise_type="gamma"),
    dict(algorithm="qft", mode="device"),
    dict(algorithm="qft", shots=10),
    dict(algorithm="qft", params={"n_qubits": 11}),
])
def test_invalid_input_is_rejected(kwargs):
    with pytest.raises(InputError):
        run_test(**kwargs)