"""The noise-table benchmarks must score near ideal without noise."""
import pytest

from noisy_qubits.experiments.benchmarks import all_benchmarks
from noisy_qubits.noise import run_counts


@pytest.mark.parametrize("bench", all_benchmarks(), ids=lambda b: b.name)
def test_ideal_score(bench):
    assert bench.circuit.num_qubits == 10
    assert bench.score(run_counts(bench.circuit, 1024, None, seed=3)) > 0.95


def test_names_unique():
    names = [b.name for b in all_benchmarks()]
    assert len(names) == len(set(names))
