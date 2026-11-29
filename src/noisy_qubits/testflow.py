"""The test flow (plan, Section 9.2): Test, See, Mitigate, Re-test.

    1. Test:     run at the chosen slider and device with no error handling.
    2. See:      raw score >= pass line  ->  PASS (no mitigation needed).
    3. Mitigate: below the line and ZNE is on -> run zero-noise extrapolation.
    4. Re-test:  mitigated score >= pass line -> RECOVERED, otherwise FAIL.

An extrapolation that rests on almost no correct shots (ZNEResult.reliable is
False) never counts as RECOVERED. The raw and the mitigated score are both kept.
"""
from __future__ import annotations

from typing import Optional

from .algorithms import REGISTRY
from .algorithms.deutsch_jozsa import InputError, executable
from .mitigation import zne
from .noise import (
    DEFAULT_READOUT,
    DEVICES,
    NOISE_TYPES,
    build_noise_model,
    run_counts,
    slider_label,
)
from .noise.slider import validate_slider
from .result import RunOutcome
from .scoring import pass_line, per_qubit, reaches, score_function

MIN_SHOTS = 100     # same limits as frontend/src/lib/validation.ts
MAX_SHOTS = 8192

# The typed inputs each algorithm accepts (Section 13.2), by their Python names.
ALLOWED_PARAMS = {
    "superposition": {"n_qubits"},
    "deutsch_jozsa": {"n_qubits", "oracle", "truth_table", "mask"},
    "qft": {"n_qubits", "input_state", "approximation_degree"},
    "qpe": {"n_qubits", "phase_k"},
    "simon": {"secret", "n_bits"},
}


def _check(algorithm, params, mode, slider, noise_type, device, shots) -> None:
    if algorithm not in REGISTRY:
        raise InputError(f"Unknown algorithm {algorithm!r}; choose one of {tuple(REGISTRY)}.")
    unknown = set(params) - ALLOWED_PARAMS[algorithm]
    if unknown:
        raise InputError(f"{algorithm} does not take {sorted(unknown)}.")
    if mode not in ("uniform", "device"):
        raise InputError(f"Unknown noise mode {mode!r}; use 'uniform' or 'device'.")
    try:
        validate_slider(slider)
    except ValueError as err:     # noise/slider.py raises a plain ValueError
        raise InputError(str(err)) from None
    if noise_type not in NOISE_TYPES:
        raise InputError(f"Unknown noise type {noise_type!r}; choose one of {NOISE_TYPES}.")
    if mode == "device" and device not in DEVICES:
        raise InputError(f"Pick a device: {', '.join(DEVICES)}.")
    if isinstance(shots, bool) or not isinstance(shots, int) or not MIN_SHOTS <= shots <= MAX_SHOTS:
        raise InputError(f"Shots must be a whole number from {MIN_SHOTS} to {MAX_SHOTS}.")


def run_test(
    algorithm: str,
    params: Optional[dict] = None,
    *,
    mode: str = "uniform",
    slider: int = 50,
    noise_type: str = "depolarizing",
    readout_error: bool = False,
    device: Optional[str] = None,
    shots: int = 1024,
    zne_on: bool = False,
    zne_method: str = "exponential",
    seed: Optional[int] = None,
) -> RunOutcome:
    """Run one full test and return the verdict with everything the UI shows.

    params: the algorithm's typed inputs, e.g. {"n_qubits": 10, "oracle": "balanced"}.
    noise_type / readout_error apply to uniform mode only. In device mode the
    noise is the device's own (noise_type is ignored).
    Raises InputError (a ValueError) for any invalid input, before simulating.
    """
    params = dict(params or {})
    _check(algorithm, params, mode, slider, noise_type, device, shots)

    if mode == "uniform":
        device = None
        noise_model = build_noise_model(
            "uniform", slider, noise_type, readout=DEFAULT_READOUT if readout_error else 0.0
        )
    else:
        noise_type, readout_error = "mixed", False
        noise_model = build_noise_model("device", slider, device=device)

    # 1. Test: no error handling.
    raw = REGISTRY[algorithm](shots=shots, noise_model=noise_model, device=device, seed=seed, **params)
    line = pass_line(raw.name, raw.ideal_score)
    score_fn = score_function(raw)

    # 2. See / 3. Mitigate / 4. Re-test.
    mitigation = None
    if reaches(raw.score, line):
        verdict = "PASS"
    elif not zne_on:
        verdict = "FAIL"
    else:
        mitigation = zne(executable(raw.circuit), noise_model, shots, score_fn,
                         device=device, method=zne_method, seed=seed)
        recovered = mitigation.reliable and reaches(mitigation.mitigated, line)
        verdict = "RECOVERED" if recovered else "FAIL"

    # Per-qubit graph: the same circuit with no noise is the "ideal" side.
    n_bits = raw.circuit.num_clbits
    ideal_counts = run_counts(executable(raw.circuit), shots, None, seed=seed)
    return RunOutcome(
        verdict=verdict,
        raw=raw,
        pass_line=line,
        mode=mode,
        slider=slider,
        slider_label=slider_label(mode, slider),
        noise_type=noise_type,
        readout_error=readout_error,
        device=device,
        mitigation=mitigation,
        per_qubit=per_qubit(ideal_counts, raw.counts, n_bits),
    )