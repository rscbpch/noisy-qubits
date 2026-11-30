"""Turn the package's objects into the JSON shapes in schemas.py."""
from __future__ import annotations

from qiskit import QuantumCircuit

from ..circuit_run import CircuitRun
from ..mitigation import ZNEResult
from ..result import RunOutcome
from ..states import StatesResult
from .schemas import RunRequest

_ANGLE_GATES = {"rx", "ry", "rz", "cp", "p", "crx", "cry", "crz"}


def circuit_to_json(circuit: QuantumCircuit) -> dict:
    """circuit.ops for the website's CircuitDiagram: one entry per instruction."""
    ops = []
    for inst in circuit.data:
        op = inst.operation
        entry = {"name": op.name, "qubits": [circuit.find_bit(q).index for q in inst.qubits]}
        if op.name in _ANGLE_GATES and op.params:
            entry["angle"] = float(op.params[0])
        if op.name == "measure":
            entry["clbit"] = circuit.find_bit(inst.clbits[0]).index
        ops.append(entry)
    return {"numQubits": circuit.num_qubits, "ops": ops}


def params_to_kwargs(request: RunRequest) -> dict:
    """The typed inputs as the Python names run_test() expects."""
    p = request.params.model_dump(exclude={"algorithm"}, exclude_none=True)
    return p  # model field names are already snake_case


def mitigation_to_json(z: ZNEResult | None) -> dict | None:
    if z is None:
        return None
    return {
        "factors": [float(f) for f in z.factors],
        "scores": z.scores,
        "raw": z.raw,
        "mitigated": z.mitigated,
        "method": z.method,
        "curve": [[t, v] for t, v in z.curve],
        "reliable": z.reliable,
    }


def circuit_run_to_json(circuit: QuantumCircuit, run: CircuitRun) -> dict:
    """circuit is the one the user typed, so the diagram has no added gates."""
    s = run.scoring
    return {
        "ok": True,
        "circuit": circuit_to_json(circuit),
        "sliderLabel": run.slider_label,
        "shots": run.shots,
        "addedMeasurements": run.added_measurements,
        "idealProbabilities": run.ideal_probabilities,
        "counts": run.counts,
        "fidelity": run.fidelity,
        "noiselessFidelity": run.noiseless_fidelity,
        "scoring": None if s is None else {
            "expected": s.expected,
            "idealScore": s.ideal_score,
            "score": s.score,
            "passLine": s.pass_line,
            "verdict": s.verdict,
            "mitigation": mitigation_to_json(s.mitigation),
        },
    }


def _oracle_info(meta: dict) -> dict | None:
    """Deutsch-Jozsa's oracle, so the website can send the same one again."""
    if "expected" not in meta or "oracle" not in meta:
        return None
    info = {"expected": meta["expected"], "kind": meta["oracle"]}
    if meta.get("mask") is not None:
        info["mask"] = meta["mask"]
    return info


def outcome_to_json(outcome: RunOutcome) -> dict:
    raw = outcome.raw
    return {
        "circuit": circuit_to_json(raw.circuit),
        "sliderLabel": outcome.slider_label,
        "shots": raw.shots,
        "counts": {k.replace(" ", ""): v for k, v in raw.counts.items()},
        "idealScore": raw.ideal_score,
        "score": raw.score,
        "baseline": raw.baseline,
        "passLine": outcome.pass_line,
        "verdict": outcome.verdict,
        "mitigation": mitigation_to_json(outcome.mitigation),
        "perQubit": [{"qubit": q.qubit, "ideal": q.ideal, "noisy": q.noisy} for q in outcome.per_qubit],
        "oracle": _oracle_info(raw.meta) if raw.name == "deutsch_jozsa" else None,
    }



def states_to_json(result: StatesResult) -> dict:
    bloch = []
    for b in result.bloch:
        bloch.append({
            "qubit": b.qubit,
            "ideal": {"x": b.ideal[0], "y": b.ideal[1], "z": b.ideal[2]},
            "noisy": {"x": b.noisy[0], "y": b.noisy[1], "z": b.noisy[2]},
        })
    rows = []
    for r in result.rows:
        rows.append({
            "state": r.state,
            "idealReal": r.ideal_real,
            "idealImag": r.ideal_imag,
            "idealProbability": r.ideal_probability,
            "noisyProbability": r.noisy_probability,
        })
    return {
        "bloch": bloch,
        "stateVector": {
            "rows": rows,
            "fidelity": result.fidelity,
            "purity": result.purity,
            "numStates": result.num_states,
            "stayProbability": result.stay_probability,
        },
    }