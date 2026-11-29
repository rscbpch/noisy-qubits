"""The gate text box: one gate per line, such as "H 0" or "RZ(pi/4) 3".

This is the only parser for the box (project description, Sections 11.4 and
13.2). The website sends the text to /api/circuit/validate, and notebooks can
call parse_gates() directly.

Angles are radians: numbers and pi with + - * / and brackets. Qubits are
numbered from 0. Blank lines and lines starting with # are ignored.
"""
from __future__ import annotations

import ast
import math
import operator
import re
from dataclasses import dataclass, field
from typing import Optional

from qiskit import QuantumCircuit

from .algorithms.deutsch_jozsa import InputError

MIN_QUBITS = 2
MAX_QUBITS = 10
MAX_LINES = 200
MAX_ERRORS = 20          # enough to fix; more would only fill the screen
MAX_ANGLE_LENGTH = 50    # also keeps the expression too small to be a problem

# name -> (number of qubits, takes an angle)
GATES = {
    "h": (1, False), "x": (1, False), "y": (1, False), "z": (1, False),
    "s": (1, False), "t": (1, False),
    "rx": (1, True), "ry": (1, True), "rz": (1, True),
    "cx": (2, False), "cz": (2, False), "swap": (2, False), "cp": (2, True),
    "ccx": (3, False),
}

# A name, an optional angle in brackets, then the qubits.
_LINE = re.compile(r"^([A-Za-z]+)\s*(?:\((.*)\))?(?:\s+(.*))?$")
_QUBIT = re.compile(r"[0-9]+")
_BINARY = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
_UNARY = {ast.UAdd: operator.pos, ast.USub: operator.neg}


@dataclass
class LineError:
    line: Optional[int]  # counted from 1; None if no single line is at fault
    message: str


@dataclass
class ParseResult:
    circuit: Optional[QuantumCircuit]  # None when there are errors
    errors: list[LineError] = field(default_factory=list)


def _short(text: str) -> str:
    """User text quoted in a message, cut so the message stays readable."""
    return text if len(text) <= 30 else text[:27] + "..."


def _evaluate(node: ast.expr) -> float:
    """Work out one part of an angle. Anything not listed here is refused."""
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return float(node.value)
    if isinstance(node, ast.Name) and node.id == "pi":
        return math.pi
    if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY:
        return _UNARY[type(node.op)](_evaluate(node.operand))
    if isinstance(node, ast.BinOp) and type(node.op) in _BINARY:
        return _BINARY[type(node.op)](_evaluate(node.left), _evaluate(node.right))
    raise ValueError("not allowed in an angle")


def parse_angle(text: str) -> float:
    """"pi/4" -> 0.785... The text is never run as Python code (no eval)."""
    problem = InputError(f'Cannot read the angle "{_short(text)}". Use a number or pi, such as pi/4.')
    expression = text.strip().lower()
    if not expression or len(expression) > MAX_ANGLE_LENGTH:
        raise problem
    try:
        value = _evaluate(ast.parse(expression, mode="eval").body)
    except (SyntaxError, ValueError, ArithmeticError):
        raise problem from None
    if not math.isfinite(value):
        raise problem
    return value


def _parse_line(line: str, num_qubits: int) -> tuple[str, list[int], Optional[float]]:
    """One gate line -> (name, qubits, angle). Raises InputError."""
    match = _LINE.match(line)
    if not match:
        raise InputError(f'Cannot read "{_short(line)}". Write one gate per line, such as CX 0 1.')
    written, angle_text, rest = match.groups()
    name, label = written.lower(), written.upper()
    if name not in GATES:
        known = ", ".join(g.upper() for g in GATES)
        raise InputError(f'Unknown gate "{_short(written)}". Use one of: {known}.')

    count, takes_angle = GATES[name]
    if takes_angle and angle_text is None:
        raise InputError(f"{label} needs an angle, such as {label}(pi/4).")
    if not takes_angle and angle_text is not None:
        raise InputError(f"{label} takes no angle.")

    if "," in (rest or ""):
        raise InputError("Separate qubits with spaces, not commas, such as CX 0 1.")
    tokens = (rest or "").split()
    if len(tokens) != count:
        plural = "" if count == 1 else "s"
        raise InputError(f"{label} needs {count} qubit{plural}, found {len(tokens)}.")

    qubits = []
    for token in tokens:
        if not _QUBIT.fullmatch(token):
            raise InputError(f'A qubit must be a whole number, not "{_short(token)}".')
        # Check the length first: Python refuses to convert enormous numbers.
        if len(token.lstrip("0")) > 2 or int(token) >= num_qubits:
            raise InputError(f"Qubit {_short(token)} is out of range. Use 0 to {num_qubits - 1}.")
        qubits.append(int(token))
    if len(set(qubits)) != len(qubits):
        raise InputError(f"{label} uses the same qubit twice.")

    return name, qubits, parse_angle(angle_text) if takes_angle else None


def parse_gates(text: str, num_qubits: int) -> ParseResult:
    """Turn the typed text into a circuit, or list what is wrong with it.

    The circuit has no measurements. A wrong qubit count raises InputError,
    because it comes from the settings and not from the typed text.
    """
    if type(num_qubits) is not int or not MIN_QUBITS <= num_qubits <= MAX_QUBITS:
        raise InputError("Qubit count must be a whole number from 2 to 10.")

    lines = text.splitlines()
    if len(lines) > MAX_LINES:
        message = f"Too many lines: the limit is {MAX_LINES}."
        return ParseResult(None, [LineError(MAX_LINES + 1, message)])

    circuit = QuantumCircuit(num_qubits)
    errors: list[LineError] = []
    for number, raw in enumerate(lines, start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        try:
            name, qubits, angle = _parse_line(line, num_qubits)
        except InputError as problem:
            errors.append(LineError(number, str(problem)))
            if len(errors) == MAX_ERRORS:
                break
            continue
        arguments = qubits if angle is None else [angle, *qubits]
        getattr(circuit, name)(*arguments)

    if errors:
        return ParseResult(None, errors)
    if not circuit.data:
        return ParseResult(None, [LineError(None, "Enter at least one gate.")])
    return ParseResult(circuit)
