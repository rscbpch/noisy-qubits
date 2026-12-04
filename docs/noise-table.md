# Experiment table: what zero-noise extrapolation (ZNE) fixes

Highest slider value (1 to 100) that still passes, **without -> with ZNE (gain)**.
Pass rule: score >= 50% of the ideal score (75% for Simon's). 1024 shots, so +/- a few points.
A ZNE result only counts if it is reliable (the lowest measured score is at least 10 shots' worth).

| Noise setting | Superposition | DJ constant | DJ balanced | QFT round trip | QPE | Simon's |
|---|---|---|---|---|---|---|
| Depolarizing (uniform) | 100 -> 100 | 100 -> 100 | 100 -> 100 | 18 -> 51 (+33) | 37 -> 95 (+58) | 100 -> 100 |
| Bit-flip (uniform) | 100 -> 100 | 100 -> 100 | 100 -> 100 | 9 -> 25 (+16) | 19 -> 55 (+36) | 100 -> 100 |
| Phase-flip (uniform) | 100 -> 100 | 100 -> 100 | 100 -> 100 | 12 -> 34 (+22) | 26 -> 63 (+37) | 78 -> 100 (+22) |
| Amplitude damping, T1 (uniform) | 100 -> 100 | 100 -> 100 | 100 -> 100 | 18 -> 46 (+28) | 33 -> 77 (+44) | 100 -> 100 |
| Readout error (uniform) | 100 -> 100 | 100 -> 100 | 100 -> 100 | 100 -> 100 | 100 -> 100 | 100 -> 100 |
| FakeGuadalupe | 100 -> 100 | 100 -> 100 | 100 -> 100 | 10 -> 27 (+17) | 18 -> 52 (+34) | 100 -> 100 |
| FakeKolkata | 100 -> 100 | 100 -> 100 | 100 -> 100 | 12 -> 34 (+22) | 29 -> 84 (+55) | 100 -> 100 |
| FakeMontreal | 100 -> 100 | 100 -> 100 | 100 -> 100 | 15 -> 36 (+21) | 26 -> 76 (+50) | 100 -> 100 |

100 means it passed at every slider value tested. Raw data: `docs/noise_table.csv`.
Regenerate: `uv run python -m noisy_qubits.experiments.noise_table --out results`
(about 15 minutes).

## Circuits used

All built with the algorithm module's own `build()` and `score()`
(`src/noisy_qubits/experiments/benchmarks.py`), all 10 qubits:

- **Superposition:** H on every qubit, scored by per-qubit bias (0.97 ideal at 1024 shots).
- **Deutsch-Jozsa:** 9 input qubits + 1 helper. "Constant" is the constant-1 oracle; "balanced"
  is the mask with every input qubit (9 CX gates). Score: `success_rate()`.
- **QFT round trip:** input `0110010110`, QFT, inverse QFT.
- **QPE:** 9 counting qubits, phase k = 357 (`101100101`).
- **Simon's:** secret `10101`, 5 + 5 qubits, pass line 75%.

## Notes

- **Shallow circuits never fail.** Superposition, Deutsch-Jozsa and Simon's have 20 to 40 gates
  and pass at every slider, even on the fake devices. Only Simon's under phase-flip drops below
  its 75% line (slider 78), and ZNE recovers it.
- **DJ balanced cannot fail by design of its score.** The answer "balanced" means "not all zeros",
  and noise makes all-zeros less likely, so noise pushes the score up. The constant oracle is the
  fair test.
- **QPE gains the most from ZNE** (+34 to +58). It is about half as deep as the QFT round trip, so
  the x3 run still has enough correct shots for a trusted fit.
- **With ZNE, QPE passes on the real Kolkata and Montreal chips** (slider 50 is the real device;
  it passes up to 84 and 76). On Guadalupe it passes only just (52, within shot noise). Without ZNE it fails on all three. The QFT round trip fails on every
  real chip, even with ZNE (36 at best).
- **Device rows use Qiskit optimisation level 3** (best of 5 seeds). The first run used level 1
  with one seed: it spread the QFT on FakeGuadalupe over 14 qubits (24 minutes for one row) and
  used about 40% more CX gates on QFT and QPE, so the devices looked worse than they are
  (QFT 6 to 9 raw, QPE 12 to 17). The team's QFT keeps a barrier between QFT and inverse QFT, so
  no gates are cancelled across it at any level.
- Uniform mode runs the circuit as written, so a controlled-phase or swap counts as one
  two-qubit gate. Device mode transpiles first and pays for the real gate count.
- The search assumes pass at low noise and fail at high noise (plan, Section 13).
- Readout error at the top of the uniform scale (5%) is small enough that everything still passes.
  ZNE cannot change it: the scores are identical at every noise factor.
