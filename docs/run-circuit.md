# Running the user's own circuit: `POST /api/run-circuit`

**Status: built by Member 2, waiting for Member 1 to agree.** The format and the
rules below are a proposal. Changing them is still cheap.

This covers a circuit typed in the gate box, or pasted or uploaded as QASM
(project description, Sections 8 and 13.3).

## Why a separate endpoint

| | Built-in algorithm (`/api/run`) | The user's circuit |
|---|---|---|
| Input | Algorithm name and typed inputs | Gate text or QASM |
| Correct answer | Known | Unknown unless the user gives it |
| PASS / FAIL | Always | Only with an expected bitstring |
| Main result | Success rate and pass line | Ideal vs noisy distribution, fidelity |

Extending `/api/run` would make `params` accept circuit text and leave
`verdict`, `passLine` and `baseline` sometimes empty, so every tab that reads
them would need extra checks. `/api/run` is unchanged.

## Request

```json
{
  "format": "gates",
  "text": "H 0\nCX 0 1",
  "numQubits": 2,
  "expected": "11",
  "mode": "uniform",
  "noiseType": "depolarizing",
  "readoutError": false,
  "slider": 30,
  "shots": 1024,
  "zne": false
}
```

| Field | Rule |
|---|---|
| `format`, `text` | `"gates"` or `"qasm"`. Same rules as `/api/circuit/validate` (see `api-contract.md`) |
| `numQubits` | Only for `"gates"`, 2 to 10. QASM declares its own registers |
| `expected` | Optional. Leave it out (or `null`) for no verdict |
| `mode`, `device`, `noiseType`, `readoutError`, `slider`, `shots`, `zne` | Same as `/api/run` |

TypeScript: `RunCircuitRequest` and `RunCircuitResponse` in
`frontend/src/api/types.ts`. Python: `api/schemas.py`.

## Response

Mistakes **in the circuit text** are a normal answer (HTTP 200), as in the
validate endpoint:

```json
{ "ok": false, "errors": [{ "line": 2, "message": "Unknown gate \"FOO\". ..." }] }
```

Invalid **settings or expected bitstring** are a 422 with `{"message": "..."}`.

Success:

| Field | Meaning |
|---|---|
| `ok` | `true` |
| `circuit` | `circuit.ops` of what the user typed (no added measurements) |
| `sliderLabel`, `shots` | As in `/api/run` |
| `addedMeasurements` | `true` if the circuit had no measurements |
| `idealProbabilities` | Bitstring to **exact** probability without noise |
| `counts` | Bitstring to number of noisy shots |
| `fidelity` | Hellinger fidelity of `counts` and `idealProbabilities`, 0 to 1 |
| `noiselessFidelity` | The same for a noise-free sample with as many shots |
| `scoring` | `null` without `expected`, otherwise the table below |

| `scoring` field | Meaning |
|---|---|
| `expected` | The bitstring that was scored |
| `idealScore` | Its exact probability without noise |
| `score` | Share of noisy shots that read it (before ZNE) |
| `passLine` | 50% of `idealScore` |
| `verdict` | `PASS`, `RECOVERED` or `FAIL` |
| `mitigation` | Same shape as in `/api/run`; `null` unless ZNE ran |

## Rules

### Measurements and bit order
- No measurements: every qubit is measured.
- Some measurements: only the classical bits that are written are scored, in
  their original order. Unused bits are left out. With
  `creg c[8]; measure q[0] -> c[5]; measure q[1] -> c[2];` a result has two
  characters: `c[5]` then `c[2]`.
- Several classical registers are joined into one bitstring, without spaces.
- The **rightmost** character is the lowest classical bit.
- `expected` has one character for each measured bit.

### PASS, FAIL and ZNE
1. `PASS` if `score >= 50% of idealScore` (the same rule as the algorithms).
2. Otherwise, with `zne` on, run ZNE (noise x1, x2, x3).
3. `RECOVERED` if the ZNE value reaches the pass line **and** is `reliable`.
   Anything else is `FAIL`.
- Without `expected` there is no verdict and ZNE does not run, because there is
  no score to improve.
- An `expected` that never appears without noise is a 422. This is checked with
  exact probabilities, so a rare result is not rejected just because a sample
  missed it.

### Fidelity
Hellinger fidelity compares two sets of measurement probabilities. It does
**not** compare phases, so it is not the state fidelity of the State vector tab.
The website calls it "distribution fidelity".

**Changed from the first proposal.** The proposal compared noisy counts with
ideal *counts* (a sample). A check with H on every qubit, **no noise** and 1024
shots showed this is misleading:

| Qubits | Sample vs sample | Sample vs exact |
|---|---|---|
| 2 | 0.998 | 0.999 |
| 6 | 0.965 | 0.984 |
| 10 | 0.359 | 0.595 |

So the response compares with the **exact** ideal, and adds
`noiselessFidelity` to show how much shot noise alone lowers the value.
`idealCounts` from the proposal became `idealProbabilities`. Judge the noise by
the gap between `fidelity` and `noiselessFidelity`. Both vary a little between
runs.

## On the website

QASM & import tab, under the preview: **Expected bitstring** (optional) and
**Run my circuit**. It uses the noise settings of the left panel and the first
selected device. The button is on only while the preview shows a valid circuit.
Changing the circuit, the expected bitstring or a setting removes the old result.
The result shows the fidelities, the verdict and scores (with `expected`), and a
table of the largest ideal and noisy outcomes.

## Code

| File | Job |
|---|---|
| `src/noisy_qubits/circuit_run.py` | Measurements, exact ideal, noisy run, fidelity, scoring |
| `src/noisy_qubits/api/app.py`, `schemas.py`, `serialize.py` | The endpoint |
| `frontend/src/components/qasm/run/` | Run button and results |
| `frontend/src/lib/distribution.ts` | Which outcomes the table lists |
| `tests/test_circuit_run.py`, `tests/test_api_run_circuit.py` | Python tests |

It reuses Member 5's noise models and ZNE, and `pass_line()` from `scoring.py`.

## Open questions for Member 1

1. Do you agree with the endpoint, the field names and the rules above?
2. **Weak pass line.** If `idealScore` is tiny, the 50% rule means little. With
   `idealScore = 1/1024` and 1024 shots, one matching shot is enough to pass.
   The website warns when the pass line is under 10 shots, but the API still
   returns a verdict. Should it refuse one instead, or require a minimum
   `idealScore`?
3. There is no time limit on a run. The planned 60 second limit is still open
   for `/api/run` too.

## Not included
- The Devices tab, comparison grid, Bloch sphere and State vector do not use the
  user's circuit.
- One device per run.
- OpenQASM 3.
