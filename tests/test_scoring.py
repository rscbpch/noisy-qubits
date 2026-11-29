import pytest

from noisy_qubits import pass_fraction, pass_line, passes, score_function
from noisy_qubits.algorithms import REGISTRY, deutsch_jozsa, qft, qpe, simon, superposition
from noisy_qubits.result import AlgorithmResult
from noisy_qubits.scoring import bit_probabilities, per_qubit, reaches


def test_pass_fractions():
    assert pass_fraction("qft") == 0.5
    assert pass_fraction("deutsch_jozsa") == 0.5
    assert pass_fraction("simon") == 0.75


def test_pass_line_is_relative_to_ideal():
    assert pass_line("qft", 1.0) == 0.5
    assert pass_line("qft", 0.8) == pytest.approx(0.4)
    assert pass_line("simon", 1.0) == 0.75


def test_score_on_the_line_passes():
    assert reaches(0.5, 0.5)
    assert reaches(0.5 - 1e-12, 0.5)
    assert not reaches(0.49, 0.5)


def _result(name, score, ideal=1.0):
    return AlgorithmResult(name, None, {}, 1024, ideal, 0.0, score)


def test_passes_uses_the_algorithms_own_fraction():
    assert passes(_result("qft", 0.5))
    assert not passes(_result("qft", 0.49))
    assert not passes(_result("simon", 0.7))     # random guessing already gives 0.5
    assert passes(_result("simon", 0.75))


@pytest.mark.parametrize("name", list(REGISTRY))
def test_score_function_matches_the_module(name):
    r = REGISTRY[name](shots=256, seed=1)
    assert score_function(r)(r.counts) == pytest.approx(r.score)


def test_score_function_unknown_algorithm():
    with pytest.raises(ValueError):
        score_function(_result("nope", 0.5))


def test_superposition_score():
    # every qubit a fair coin -> 1; every qubit stuck on 0 -> 0
    assert superposition.score({"00": 25, "01": 25, "10": 25, "11": 25}, 2) == pytest.approx(1.0)
    assert superposition.score({"00": 100}, 2) == pytest.approx(0.0)
    assert superposition.score({"01": 50, "00": 50}, 2) == pytest.approx(0.5)  # qubit 1 is stuck


def test_superposition_ideal_run_scores_near_one():
    r = superposition.run(10, 1024, seed=1)
    assert r.score > 0.9 and r.ideal_score == 1.0 and r.baseline == 0.0
    assert "uniformity" in r.meta


def test_dj_score_is_success_rate():
    assert deutsch_jozsa.score is deutsch_jozsa.success_rate
    assert deutsch_jozsa.score({"000": 80, "101": 20}, "constant", 3) == pytest.approx(0.8)
    assert deutsch_jozsa.score({"000": 80, "101": 20}, "balanced", 3) == pytest.approx(0.2)


def test_bit_probabilities_rightmost_is_bit_0():
    assert bit_probabilities({"10": 100}, 2) == [0.0, 1.0]
    assert bit_probabilities({"1 0": 50, "0 0": 50}, 2) == [0.0, 0.5]


def test_per_qubit_pairs_ideal_and_noisy():
    out = per_qubit({"11": 100}, {"11": 90, "01": 10}, 2)
    assert [(q.qubit, q.ideal, q.noisy) for q in out] == [(0, 1.0, 1.0), (1, 1.0, 0.9)]