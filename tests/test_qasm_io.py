from math import pi

import numpy as np
import pytest
from qiskit import QuantumCircuit, qasm2
from qiskit.quantum_info import Statevector

from noisy_qubits.algorithms import deutsch_jozsa, qft, qpe, simon, superposition
from noisy_qubits.api.serialize import circuit_to_json
from noisy_qubits.qasm_io import MAX_BYTES, MAX_GATE_LINES, export_qasm, parse_qasm

HEADER = 'OPENQASM 2.0;\ninclude "qelib1.inc";\n'

ALGORITHMS = {
    "superposition": superposition.build(10),
    "dj": deutsch_jozsa.build(10, seed=1),
    "dj constant": deutsch_jozsa.build(4, "constant-1"),
    "qft": qft.build(10),
    "qpe": qpe.build(10),
    "simon": simon.build("10110"),
    "dj typed": deutsch_jozsa.build(4, truth_table="01101001"),
    "dj typed 7": deutsch_jozsa.build(7, truth_table="01" * 32),
}


def program(body, qubits=3, bits=3):
    return f"{HEADER}qreg q[{qubits}];\ncreg c[{bits}];\n{body}"


def probabilities(circuit):
    return Statevector.from_instruction(circuit.remove_final_measurements(inplace=False)).probabilities()


def only_error(text):
    result = parse_qasm(text)
    assert result.circuit is None
    assert len(result.errors) == 1, result.errors
    return result.errors[0]


# ---------- export ----------
@pytest.mark.parametrize("name", ALGORITHMS)
def test_export_uses_only_importable_text(name):
    text = export_qasm(ALGORITHMS[name])
    assert text.startswith(HEADER)
    assert "\ngate " not in text and "opaque" not in text
    assert "qreg q[" in text


@pytest.mark.parametrize("name", [n for n in ALGORITHMS if n != "dj typed 7"])
def test_round_trip_behaves_the_same(name):
    original = ALGORITHMS[name]
    result = parse_qasm(export_qasm(original))
    assert result.errors == []
    assert result.circuit.num_qubits == original.num_qubits
    assert np.allclose(probabilities(result.circuit), probabilities(original))


def test_long_rewritten_export_still_behaves_the_same():
    # Too long for the import, so it is read back with Qiskit itself.
    original = ALGORITHMS["dj typed 7"]
    back = qasm2.loads(export_qasm(original), custom_instructions=qasm2.LEGACY_CUSTOM_INSTRUCTIONS)
    assert np.allclose(probabilities(back), probabilities(original))


def test_export_matches_the_diagram():
    # Same gates, same order, same qubits as the circuit the website draws.
    original = qft.build(4, "0110")
    result = parse_qasm(export_qasm(original))
    expected = [op for op in circuit_to_json(original)["ops"] if op["name"] != "barrier"]
    assert circuit_to_json(result.circuit)["ops"] == expected


def test_export_explains_rewritten_gates_and_the_size_limit():
    short = export_qasm(ALGORITHMS["dj typed"])
    assert "// Gates with 3 or more controls" in short
    long = export_qasm(ALGORITHMS["dj typed 7"])
    assert f"more than {MAX_GATE_LINES} gate lines" in long
    assert "// " not in export_qasm(ALGORITHMS["qft"])


def test_export_adds_notes_as_comments():
    text = export_qasm(qft.build(3), notes=["Hello"])
    assert "// Hello" in text
    assert parse_qasm(text).errors == []


# ---------- import ----------
def test_every_supported_gate():
    body = "\n".join([
        "h q[0];", "x q[1];", "y q[2];", "z q[0];", "s q[1];", "t q[2];",
        "rx(pi/2) q[0];", "ry(0.5) q[1];", "rz(-3*pi/4) q[2];",
        "cx q[0],q[1];", "cz q[1],q[2];", "swap q[0],q[2];", "cp(pi/4) q[2],q[0];",
        "ccx q[0],q[1],q[2];", "barrier q;", "measure q -> c;",
    ])
    result = parse_qasm(program(body))
    assert result.errors == []
    ops = circuit_to_json(result.circuit)["ops"]
    assert [o["name"] for o in ops] == [
        "h", "x", "y", "z", "s", "t", "rx", "ry", "rz", "cx", "cz", "swap", "cp", "ccx",
        "measure", "measure", "measure",
    ]  # the barrier is accepted and dropped
    assert ops[8]["angle"] == pytest.approx(-3 * pi / 4)


def test_comments_spacing_several_per_line_and_bom():
    text = "﻿// a Bell pair\r\nOPENQASM 2.0; include \"qelib1.inc\";\r\nqreg q[2]; // two\r\nh q[0]; cx q[0],\r\n  q[1];"
    result = parse_qasm(text)
    assert result.errors == []
    assert [i.operation.name for i in result.circuit.data] == ["h", "cx"]


def test_several_registers_count_together():
    assert parse_qasm(HEADER + "qreg a[5];\nqreg b[5];\nh a[0];").circuit.num_qubits == 10
    error = only_error(HEADER + "qreg a[5];\nqreg b[6];\nh a[0];")
    assert error.line == 4 and "10 qubits" in error.message


@pytest.mark.parametrize(
    "text, line, words",
    [
        ('OPENQASM 3.0;\nqubit[2] q;', 1, "Only OpenQASM 2.0"),
        ('include "qelib1.inc";\nqreg q[2];', 1, "must start with"),
        ('OPENQASM 2.0;\ninclude "other.inc";\nqreg q[2];\n', 2, "qelib1.inc"),
        ('OPENQASM 2.0;\ninclude "/etc/passwd";\nqreg q[2];\n', 2, "qelib1.inc"),
        (program("gate foo a { x a; }"), 5, "Custom gate"),
        (program("opaque foo a;"), 5, "opaque"),
        (program("if(c==1) x q[0];"), 5, "if"),
        (program("reset q[0];"), 5, "reset"),
        (program("for i in [0:2] { h q[i]; }"), 5, "Loops"),
        (program("def f(qubit a) { h a; }"), 5, "subroutines"),
        (program("u3(0,0,0) q[0];"), 5, "Unsupported gate"),
        (program("sdg q[0];"), 5, "Unsupported gate"),
        (program("U(0,0,0) q[0];"), 5, "Unsupported gate"),
        (program("measure q[0] -> c[0];\nh q[0];"), 6, "Mid-circuit"),
        (program("measure q -> c;\nx q[1];"), 6, "Mid-circuit"),
        (program("measure q[0] -> c[0];\nmeasure q[0] -> c[1];"), 6, "Mid-circuit"),
        (program("h q[0]"), 5, "semicolon"),
        (program("h q[7];"), 5, "out-of-range"),
        (program("cx q[0],q[0];"), 5, "duplicate"),
        (program("h r[0];"), 5, "not defined"),
        (program("rz(1/0) q[0];"), 5, ""),
        (program("rz(" + "(" * 5000 + "1" + ")" * 5000 + ") q[0];"), 5, "too long"),
        (HEADER + "qreg q[99999999999];\nh q[0];", 3, "10 qubits"),
        (HEADER + "qreg q[2];\ncreg c[11];\nh q[0];", 4, "10 classical bits"),
    ],
)
def test_rejected_input_has_a_line_and_a_reason(text, line, words):
    error = only_error(text)
    assert error.line == line, error
    assert words in error.message


def test_missing_include_is_explained():
    error = only_error("OPENQASM 2.0;\nqreg q[2];\nh q[0];")
    assert error.line == 3
    assert 'include "qelib1.inc"' in error.message


def test_qubit_on_another_line_is_free_after_a_measurement():
    assert parse_qasm(program("measure q[0] -> c[0];\nh q[1];")).errors == []


@pytest.mark.parametrize(
    "text, words",
    [
        ("", "Paste"),
        ("// only a comment", "Paste"),
        (HEADER + "qreg q[1];\nh q[0];", "at least 2 qubits"),
        (HEADER + "qreg q[2];\n", "no gates"),
    ],
)
def test_whole_file_errors(text, words):
    error = only_error(text)
    assert error.line is None and words in error.message


def test_gate_line_limit():
    body = "h q[0];\n" * MAX_GATE_LINES
    assert parse_qasm(program(body + "measure q -> c;")).errors == []
    error = only_error(program(body + "h q[0];"))
    assert error.line == MAX_GATE_LINES + 5 and "200" in error.message


def test_file_size_limit():
    error = only_error(HEADER + "//" + "x" * MAX_BYTES)
    assert error.line is None and "100 KB" in error.message


def test_errors_are_collected_and_capped():
    assert [e.line for e in parse_qasm(program("foo q[0];\nh q[0];\nbar q[1];")).errors] == [5, 7]
    assert len(parse_qasm(program("foo q[0];\n" * 100)).errors) == 20


def test_returns_a_circuit():
    assert isinstance(parse_qasm(program("h q[0];")).circuit, QuantumCircuit)
