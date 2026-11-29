# Noise and error handling: write-up (Member 5)

## What was built

| Part | Where | What it does |
|---|---|---|
| Slider | `noise/slider.py` | Turns the 1 to 100 slider into real error rates and the label text. Uniform: 5% x slider/100 per two-qubit gate (a tenth for one-qubit gates). Device: real calibrated errors x slider/50. |
| Uniform noise | `noise/uniform.py` | Five noise types: depolarizing (main), bit-flip, phase-flip, T1 amplitude damping, readout error. |
| Fake devices | `noise/devices.py` | Noise built from the calibration data of FakeGuadalupe, FakeKolkata and FakeMontreal (gate errors, T1/T2, readout per qubit), scaled by the slider. Circuits are mapped to the device with Qiskit optimisation level 3, best of 5 fixed seeds. |
| Runner | `noise.run_counts` | Simulates a circuit with or without a device. Uses the density-matrix method, about 3x faster than the default for deep 10-qubit circuits. |
| ZNE | `mitigation/zne.py` | Gate folding at noise x1, x2, x3, an exponential fit, and the value at zero noise. Reports whether the fit is reliable. |
| Experiments | `experiments/` | Finds the highest passing slider with and without ZNE and writes the table. Uses each algorithm module's own `build()` and `score()`. |
| Notebook | `notebooks/04_noise.ipynb` | Slider, the five noise types, fake devices, ZNE with its picture and the reliability guard. |
| About tab | `frontend/src/components/AboutTab.tsx` | Explains the selected algorithm and the noise types. Text lives in `data/aboutContent.ts`. |
| Mitigation tab | `frontend/src/components/mitigation/` | Raw vs mitigated score, the verdict, the ZNE picture and the mitigation gain from the table. |
| ZNE switch | `frontend/src/components/settings/ErrorHandlingControls.tsx` | The ZNE checkbox, with a prediction from the table for each selected target and a warning that ZNE cannot fix readout error. |
| Contract | `docs/noise-contract.md` | The function signatures the team codes against. |

Tests cover the slider, each noise type (for example, a phase flip cannot change a plain
0/1 result but breaks interference), device noise (slider 50 gives the real readout error,
slider 100 gives double), ZNE (folding never changes what a circuit computes), and the experiment circuits (each scores near
ideal without noise).

## Results (see docs/noise-table.md)

1. **ZNE helps with gate noise.** It raised the highest passing slider by 16 to 33 points on the
   10-qubit QFT round trip and by 34 to 58 on QPE, for depolarizing, bit-flip, phase-flip, T1
   and all three devices. QPE gains the most because it is about half as deep.
2. **ZNE cannot fix readout error.** The score is the same at every noise factor.
3. **Phase-flip breaks QFT** even though it is invisible on basis states, because QFT relies
   on interference.
4. **ZNE makes QPE work on real devices; QFT stays out of reach.** Slider 50 is the real device.
   Without ZNE, nothing deep passes: QFT up to 10 to 15, QPE up to 18 to 29. With ZNE, QPE passes
   on Kolkata (up to 84) and Montreal (76), and only just on Guadalupe (52, within shot noise);
   QFT reaches only 27 to 36.
5. **Shallow circuits pass everywhere.** Superposition, Deutsch-Jozsa and Simon's (20 to 40
   gates) pass at every slider, even on the fake devices. The only failure is Simon's under
   phase-flip (slider 78), which ZNE recovers. The plan's claim that readout error breaks
   Superposition did not hold at our scale.
6. **Deutsch-Jozsa with a balanced oracle cannot fail.** "Balanced" means "not all zeros", and
   noise makes all-zeros rarer, so noise raises the score. The constant oracle is the fair test.

## Choices and why

- **Exponential fit.** Compared with linear and quadratic (Richardson) fits: lowest spread at
  1024 shots and the best for T1 decay. Richardson was slightly closer for depolarizing noise
  but jumpier.
- **Reliability guard.** Without it, depolarizing QFT looked like +58 (recovered up to slider
  76), but at that point the fit rested on a raw score of 6% and one correct shot out of 1024
  at x3. A result now counts only if the lowest measured score is at least 10 shots' worth.
  The honest figure is +33.
- **Readout error: 2%, asymmetric 2:1.** The checkbox adds a fixed 2%, close to the median of the
  three fake devices (1.0% to 1.6%, mean up to 2.5%). On those devices a 1 is misread as 0 about
  twice as often as the reverse (a |1> can decay during the measurement), so ours does the same
  with the same average. Answers with many 1s suffer a little more. The readout row of the
  table did not change: every algorithm still passes at 5%.
- **Device mapping: Qiskit optimisation level 3, best of 5 seeds.** The first version used level 1
  with one seed. On FakeGuadalupe that spread the QFT over 14 qubits (one table row took 24
  minutes, and a single ZNE run took minutes). Level 3 keeps every circuit on 10 qubits and needs
  about 40% fewer CX gates on QFT and QPE (QFT: about 290 instead of about 490). It is also closer
  to what people use on real hardware (Qiskit's default is level 2). Barriers are kept, so gates
  are never cancelled across them. The device rows of the table were rerun with it.
- **Folding.** Only gates whose inverse exists in the noise model are folded, and rz is skipped
  in device mode (it is virtual on IBM hardware).

## Limits to state in the report

- ZNE is unreliable at high noise and cannot rescue near-pure noise (the guard enforces this).
- Results are statistical: about 3 points of shot noise at 1024 shots.
- The highest-passing search assumes pass at low noise and fail at high noise.
- Uniform mode counts each gate once; device mode counts transpiled gates.

## Open items for the team

- A mitigated deep circuit takes about 5 to 12 s, and one compare-grid cell with ZNE takes 1.5 to
  2.5 minutes. The grid needs caching and a coarse slider step.
- With the level-3 mapping, one ZNE run on a fake device takes about 5 s for the QFT round trip,
  well inside the plan's 60-second limit (Section 13.8).

Done since the first version: Superposition and Deutsch-Jozsa now simulate through `run_counts`
and have `score()` (the experiments use them directly), and the test flow (`testflow.py`) reports
FAIL when `ZNEResult.reliable` is False.

## Checked against the real API

Requests sent through the website's `/api` proxy to `POST /api/run` (1024 shots, ZNE on). Each
verdict matches the prediction the ZNE switch shows from the table.

| Test | Slider | Raw | ZNE | Verdict |
|---|---|---|---|---|
| QFT, depolarizing | 30 | 34% | 92% | RECOVERED |
| QPE, FakeKolkata | 60 | 25% | 90% | RECOVERED |
| Simon's, phase-flip | 90 | 70% (line 75%) | 80% | RECOVERED |
| QPE, bit-flip | 90 | 5% | 53%, not trusted | FAIL (the reliability guard) |
| Superposition, depolarizing + readout | 80 | 97% | not needed | PASS |
| Deutsch-Jozsa constant, FakeMontreal | 100 | 83% | not needed | PASS |

One edge case: QFT on FakeKolkata at slider 30 gave 49.4% after ZNE, just under the 50% line,
although the table says ZNE recovers it up to slider 34. The website's default QFT input differs
from the experiment's, and the table is accurate to a few slider points (shot noise).

## Differences from the plan (for the report)

- Plan Sections 4 and 13.4: "only readout error breaks Superposition". It passed at every slider,
  including 5% readout error.
- Plan Sections 10.4 and 13.6: "deep circuits (QPE) are expected to gain the least". QPE gained the
  most (+19 to +58). In our build the QFT round trip is the deeper circuit, and it gained less.

## Still to build (Member 5)

Nothing on the noise side. The Error mitigation tab and the ZNE switch are done, and the API runs
our noise model, readout error, device mapping and ZNE.
