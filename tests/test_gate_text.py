from math import pi

import pytest

from noisy_qubits.api.serialize import circuit_to_json
from noisy_qubits.gate_text import MAX_LINES, parse_gates


def ops(text, num_qubits=5):
    result = parse_gates(text, num_qubits)
    assert result.errors == []
    return circuit_to_json(result.circuit)["ops"]


def only_error(text, num_qubits=5):
    result = parse_gates(text, num_qubits)
    assert result.circuit is None
    assert len(result.errors) == 1, result.errors
    return result.errors[0]


@pytest.mark.parametrize("gate", ["H", "X", "Y", "Z", "S", "T"])
def test_one_qubit_gates(gate):
    assert ops(f"{gate} 2") == [{"name": gate.lower(), "qubits": [2]}]


@pytest.mark.parametrize("gate", ["CX", "CZ", "SWAP"])
def test_two_qubit_gates(gate):
    assert ops(f"{gate} 3 1") == [{"name": gate.lower(), "qubits": [3, 1]}]


def test_three_qubit_gate_keeps_controls_first():
    assert ops("CCX 4 2 0") == [{"name": "ccx", "qubits": [4, 2, 0]}]


@pytest.mark.parametrize("gate", ["RX", "RY", "RZ"])
def test_rotations(gate):
    assert ops(f"{gate}(pi/4) 3") == [{"name": gate.lower(), "qubits": [3], "angle": pytest.approx(pi / 4)}]


def test_controlled_phase():
    assert ops("CP(pi/2) 0 1") == [{"name": "cp", "qubits": [0, 1], "angle": pytest.approx(pi / 2)}]


@pytest.mark.parametrize(
    "text, value",
    [("pi", pi), ("-pi/2", -pi / 2), ("3*pi/4", 3 * pi / 4), ("1.5", 1.5), ("-0.25", -0.25),
     ("2 * pi", 2 * pi), ("(pi + 1) / 2", (pi + 1) / 2), ("PI/8", pi / 8), ("1e-3", 0.001), (".5", 0.5)],
)
def test_angle_expressions(text, value):
    assert ops(f"RZ({text}) 0")[0]["angle"] == pytest.approx(value)


@pytest.mark.parametrize(
    "text",
    ["", "tau", "2pi", "pi**2", "1/0", "abs(1)", "pi.real", "__import__('os')", "True",
     "1e999", "9" * 400, "(" * 60 + "1" + ")" * 60, "1,2"],
)
def test_bad_angles_are_rejected(text):
    error = only_error(f"RZ({text}) 0")
    assert error.line == 1


def test_case_spacing_comments_and_blank_lines():
    text = "# a Bell pair\n\n  h 0  \n\tcx   0\t1\n   # done\n"
    assert [o["name"] for o in ops(text)] == ["h", "cx"]


def test_windows_line_endings():
    assert len(ops("H 0\r\nX 1\r\n")) == 2


def test_space_before_the_angle():
    assert ops("RZ (pi/4) 3")[0]["angle"] == pytest.approx(pi / 4)


@pytest.mark.parametrize(
    "line, words",
    [
        ("FOO 0", "Unknown gate"),
        ("MEASURE 0", "Unknown gate"),
        ("H", "needs 1 qubit"),
        ("H 0 1", "needs 1 qubit"),
        ("CX 0", "needs 2 qubits"),
        ("CCX 0 1", "needs 3 qubits"),
        ("RZ 0", "needs an angle"),
        ("H(pi) 0", "takes no angle"),
        ("H 5", "0 to 4"),
        ("H -1", "whole number"),
        ("H 1.5", "whole number"),
        ("H q0", "whole number"),
        ("H ²", "whole number"),
        ("H " + "9" * 5000, "0 to 4"),
        ("CX 0,1", "not commas"),
        ("CX 0, 1", "not commas"),
        ("CX 2 2", "same qubit"),
        ("CCX 0 1 0", "same qubit"),
        ("RZ(pi/4 0", "Cannot read"),
        ("???", "Cannot read"),
    ],
)
def test_bad_lines(line, words):
    error = only_error(line)
    assert error.line == 1
    assert words in error.message


def test_line_numbers_count_every_line():
    result = parse_gates("# comment\nH 0\n\nFOO 1\nCX 0 0", 3)
    assert [e.line for e in result.errors] == [4, 5]


def test_error_list_is_capped():
    assert len(parse_gates("FOO 0\n" * 100, 3).errors) == 20


def test_line_limit():
    assert len(ops("H 0\n" * MAX_LINES)) == MAX_LINES
    error = only_error("H 0\n" * (MAX_LINES + 1))
    assert error.line == MAX_LINES + 1
    assert "200" in error.message


@pytest.mark.parametrize("text", ["", "   \n\n", "# only a comment"])
def test_nothing_to_draw(text):
    error = only_error(text)
    assert error.line is None


def test_long_text_in_messages_is_shortened():
    assert len(only_error("A" * 5000 + " 0").message) < 200


@pytest.mark.parametrize("n", [1, 11, 2.5, "5", True])
def test_bad_qubit_count(n):
    with pytest.raises(ValueError):
        parse_gates("H 0", n)
