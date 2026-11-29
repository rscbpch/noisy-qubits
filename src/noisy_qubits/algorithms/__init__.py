from .deutsch_jozsa import run as run_deutsch_jozsa
from .qft import run as run_qft
from .qpe import run as run_qpe
from .simon import run as run_simon
from .superposition import run as run_superposition

# Register algorithms here as they are added (plan section 3).
REGISTRY = {
    "superposition": run_superposition,
    "deutsch_jozsa": run_deutsch_jozsa,
    "qft": run_qft,
    "qpe": run_qpe,
    "simon": run_simon,
}

# What GET /api/algorithms serves. Simon's uses half the qubits for input and
# half for output, so its size is set by the secret string, not a qubit count.
ALGORITHM_INFO = {
    "superposition": {"label": "Superposition / quantum randomness", "min_qubits": 2, "max_qubits": 10},
    "deutsch_jozsa": {"label": "Deutsch-Jozsa", "min_qubits": 2, "max_qubits": 10},
    "qft": {"label": "QFT", "min_qubits": 2, "max_qubits": 10},
    "qpe": {"label": "Quantum Phase Estimation (QPE)", "min_qubits": 2, "max_qubits": 10},
    "simon": {"label": "Simon's algorithm", "min_qubits": 2, "max_qubits": 10},
}