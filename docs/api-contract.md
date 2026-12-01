# API contract

Status: **agreed by Member 1** (answers to Member 2's questions are below).
The types are in `frontend/src/api/types.ts`; the Python side is
`src/noisy_qubits/api/schemas.py`. A change to the JSON must change both files
and this one. The project description refers to Section 11.3 for this contract,
but the text is not in our copy, so this file is the contract.

Start the API with `uv run uvicorn noisy_qubits.api:app --reload`. In
development Vite forwards `/api` to port 8000. JSON uses camelCase; the API
converts from Python's snake_case.

## Endpoints

| Endpoint | Request | Response | Status |
|---|---|---|---|
| `GET /api/health` | none | `{"ok": true}` | built (Member 1) |
| `GET /api/algorithms` | none | `AlgorithmInfo[]` | built (Member 1) |
| `GET /api/devices` | none | `DeviceInfo[]` | built (Member 1) |
| `POST /api/run` | `RunRequest` | `RunResponse` | built (Member 1) |
| `POST /api/circuit/validate` | `ValidateRequest` | `ValidateResponse` | built (Member 2) |
| `POST /api/qasm` | `QasmRequest` | `QasmResponse` | built (Member 2) |
| `POST /api/run-circuit` | `RunCircuitRequest` | `RunCircuitResponse` | built (Member 2), **awaiting Member 1** |
| `POST /api/states` | `RunRequest` | `StatesResponse` | built (Member 3) |

`/api/compare` (Member 3) is not defined here.

## `POST /api/run`

Request: `{params, mode, device?, noiseType, readoutError, slider, shots, zne, seed?}`

- `params` has an `algorithm` field plus that algorithm's typed inputs:
  `superposition {nQubits}`, `deutsch_jozsa {nQubits, oracle, truthTable?, mask?}`,
  `qft {nQubits, inputState}`, `qpe {nQubits, phaseK}`, `simon {secret}`.
- `mode` is `uniform` or `device`. `device` is required when mode is `device`.
- `noiseType` and `readoutError` apply to uniform mode only; device mode
  ignores them.
- `slider` is a whole number from 1 to 100. `shots` is from 100 to 8192.
- `zne`: allow zero-noise extrapolation when the raw test fails.
- `mask` (Deutsch-Jozsa, balanced oracle only): the oracle f(x) = mask · x
  (mod 2), a whole number from 1 to 2^(nQubits-1) - 1. Without it the API picks
  a random one on **every** request. To run the same circuit in the Devices tab,
  the QASM export and the compare grid (Sections 6.2, 9.3, 13.3), send the same
  mask each time. The website picks one mask per session (`djMaskSeed` in
  `settings.ts`) and always sends it.
- `seed` (optional, whole number >= 0): fixes the simulator's random numbers,
  so the same request gives the same counts. It also picks the balanced oracle
  when no `mask` is given.

Response: `{circuit, sliderLabel, shots, counts, idealScore, score, baseline,
passLine, verdict, mitigation, perQubit, oracle}`

- `score` is always the raw score. The mitigated score is `mitigation.mitigated`.
- `passLine` is the pass fraction times `idealScore`.
- `mitigation` is `null` unless the raw test failed and `zne` was on.
- `perQubit[i]` is the chance that measured bit `i` reads 1, ideal vs noisy.
  Only measured bits count, so Deutsch-Jozsa, QPE and Simon's have fewer
  entries than qubits.
- `oracle` is `{expected, kind, mask?}` for Deutsch-Jozsa and `null` for the
  other algorithms. `kind` is `constant-0`, `constant-1`, `balanced` or
  `typed`; `mask` is present for `balanced`. Send `mask` back to repeat the
  same oracle.

### Verdict (test flow, project description Section 9.2)

1. Run with no error handling. Score at or above `passLine` gives `PASS`.
2. Otherwise, if `zne` is on, run ZNE (noise x1, x2, x3 by gate folding).
3. `mitigation.mitigated` at or above `passLine` **and** `mitigation.reliable`
   gives `RECOVERED`. Anything else gives `FAIL`.

## `POST /api/circuit/validate`

Request: `{format: "gates", text, numQubits}` or `{format: "qasm", text}`.

Response: `{ok: true, circuit}` or `{ok: false, errors: [{line, message}]}`.
`line` counts every line from 1, and is `null` if no single line is at fault
(for example, no gates at all). At most 20 errors are returned.

Gate text rules (`src/noisy_qubits/gate_text.py`, the only parser):

- One gate per line, at most 200 lines. Blank lines and lines starting with `#`
  are ignored but count towards the limit.
- `H X Y Z S T RX RY RZ CX CZ SWAP CP CCX`, in upper or lower case. `RX`, `RY`,
  `RZ` and `CP` need an angle in brackets. Controls come first.
- Angles are radians: numbers and `pi` with `+ - * /` and brackets.
- `numQubits` is 2 to 10, and qubits are numbered from 0. A wrong `numQubits`,
  or a text over 20,000 characters, is a 422.
- The returned circuit has no measurements.

QASM rules (`src/noisy_qubits/qasm_io.py`, project description Section 13.3):

- OpenQASM 2.0, at most 100 KB, 2 to 10 qubits in total, at most 10 classical
  bits and 200 gate lines. `measure` and `barrier` do not count as gate lines.
- `h x y z s t rx ry rz cx cz swap cp ccx` and `measure`. `barrier` is accepted
  and left out of the returned circuit.
- Only `include "qelib1.inc"`. No custom gates, `opaque`, `if`, `reset`, loops or
  subroutines. No gate on a qubit after it is measured.
- One statement can be at most 200 characters.

## `POST /api/qasm`

Request: `{params}` (as for `/api/run`). Response: `{qasm}`: OpenQASM 2.0 of the
user-level circuit, with one register `q` and one `c`.

- Gates with 3 or more controls (`mcx`) are written as basic gates, with a
  comment. The result can be longer than the 200-line import limit; a second
  comment then says so.
- **Open issue:** the balanced Deutsch-Jozsa oracle is random on every call, so
  the exported circuit can differ from the one a run used. A comment says so.

## `POST /api/states`

The state before measurement, for the Bloch sphere and the state vector view
(project description, Section 7). The request is the same body as `/api/run`;
`shots` and `zne` are not used, and neither is the readout error, because it
only changes the final measurement.

Response: `{bloch, stateVector}`

- `bloch`: one `{qubit, ideal: {x, y, z}, noisy: {x, y, z}}` per qubit. A pure
  qubit has length 1; noise or entanglement makes it shorter.
- `stateVector`: `{rows, fidelity, purity, numStates, stayProbability}`. `rows`
  are the 8 most likely basis states, each
  `{state, idealReal, idealImag, idealProbability, noisyProbability}`.

It is separate from `/api/run` so a run does not wait for the density matrix.
The website calls both at the same time and keeps the answer with the run.
In device mode the circuit is not mapped to the device layout here, unlike
`/api/run`, so the state shows the device's error rates without the added SWAP
gates.

## Running the user's own circuit

`POST /api/run-circuit` runs gate text or QASM with noise. It is separate from
`/api/run`, which is unchanged. Request, response and rules are in
[`run-circuit.md`](run-circuit.md). **Proposed by Member 2 and not yet agreed by
Member 1.**

## `circuit.ops`

```json
{ "numQubits": 3, "ops": [
  { "name": "h",  "qubits": [0] },
  { "name": "cp", "qubits": [0, 1], "angle": 1.5708 },
  { "name": "measure", "qubits": [0], "clbit": 0 }
] }
```

- Ops are in execution order. The frontend chooses the columns.
- Names are lowercase Qiskit names. Controls come first and the target last.
- The circuit is the user-level one, never the transpiled one.
- `angle` is present only for rx, ry, rz, cp (and p). `clbit` is present only
  for measure. Keys that do not apply are left out, never `null`.

## Answers to Member 2's questions

1. **Endpoints and field names:** OK as drafted. The API converts to camelCase.
2. **Pass rule:** the description is right: PASS if `score >= 50% of ideal`
   (75% for Simon's). It lives in `scoring.py` (`PASS_FRACTIONS`). The
   `AlgorithmResult.normalized` property is not the pass rule. The website
   does not use it, so do not derive PASS from it.
3. **Noise contract:** done. Superposition and Deutsch-Jozsa now simulate
   through `run_counts`, accept `device` and `seed`, and expose `score()`.
   Superposition's score is now the per-qubit bias score (about 0.97 ideal),
   not uniformity.
4. **Typed Deutsch-Jozsa oracle (`mcx`):** the API does **not** decompose it,
   because the diagram must match the user-level circuit. (QASM export is the one
   exception, see `POST /api/qasm`.)
   Gates are sent as `mcx` with the controls first and the target last (with
   2 input bits it is `ccx`). **Frontend to do:** add `mcx` to `GateName` and
   draw it like `ccx` (a dot on every control, a target on the last qubit).
   The simulation does decompose it first, so noise is applied.
5. **Devices per request:** one, as drafted. The Devices tab calls `/api/run`
   once per selected device (up to three).
6. **Readout error amount:** `readout=DEFAULT_READOUT` (2%) when `readoutError`
   is true, 0 otherwise. Fixed, not tied to the slider. See
   `docs/noise-contract.md`. Implemented in `testflow.py`.
7. **Error shape:** every error has the body `{"message": "..."}`.
   - `422`: invalid input (wrong type, out of range, circuit does not fit the
     device, and so on). The message is written for the user.
   - `500`: unexpected failure. Generic message; the details are in the
     server log.

   **Frontend to do:** `client.ts` should show `message` from the response
   body instead of "The API returned an error (422)". `/api/qasm` should use
   the same shape. `/api/circuit/validate` returns `ok: false` with
   `errors[]` (with line numbers) for bad user text, not a 422.

## Not done yet

- The 60 second limit on one run (Section 13.8). A running simulation cannot
  be stopped from a thread, so it needs a worker process.
- Serving the built frontend from the same server (Member 4, hosting).
