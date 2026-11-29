"""OpenQASM 2.0 export and import (project description, Sections 8 and 13.3).

Export: the user-level circuit (before transpiling) with one register "q" and
one "c", so the text matches the diagram.

Import: the project's limits are checked first, statement by statement, so each
message has a line number. Only text that passes is given to Qiskit's parser.
That also keeps Qiskit away from other include files and from huge input.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass
from typing import Iterator, Optional, Sequence

from qiskit import QuantumCircuit, qasm2, transpile

from .gate_text import GATES, MAX_ERRORS, MAX_QUBITS, MIN_QUBITS, LineError, ParseResult

MAX_BYTES = 100 * 1024
MAX_GATE_LINES = 200
MAX_CLBITS = 10
MAX_STATEMENT = 200  # also stops deeply nested angles from reaching the parser

SUPPORTED = set(GATES)  # the same gates as the gate text box
_NOT_SUPPORTED = {
    "gate": "Custom gate definitions are not supported.",
    "opaque": "opaque gates are not supported.",
    "if": "if (classical control) statements are not supported.",
    "reset": "reset is not supported.",
    "for": "Loops are not supported.",
    "while": "Loops are not supported.",
    "def": "Custom gate definitions and subroutines are not supported.",
}
_REGISTER = re.compile(r"(qreg|creg)\s+([a-z]\w*)\s*\[\s*(\d+)\s*\]")
_OPERAND = re.compile(r"([a-z]\w*)\s*(?:\[\s*(\d+)\s*\])?")


# --------------------------------------------------------------------------
# export
# --------------------------------------------------------------------------
def _flatten(circuit: QuantumCircuit, drop: Sequence[str] = ()) -> QuantumCircuit:
    """The same circuit on plain registers q and c.

    Register names matter: Simon's has a register called "x", which clashes
    with the x gate and makes the exported text unreadable.
    """
    flat = QuantumCircuit(circuit.num_qubits, circuit.num_clbits)
    for inst in circuit.data:
        if inst.operation.name in drop:
            continue
        flat.append(
            inst.operation,
            [circuit.find_bit(q).index for q in inst.qubits],
            [circuit.find_bit(c).index for c in inst.clbits],
        )
    return flat


def export_qasm(circuit: QuantumCircuit, notes: Sequence[str] = ()) -> str:
    """OpenQASM 2.0 text. notes are added as comments."""
    comments = list(notes)
    flat = _flatten(circuit)
    extra = {i.operation.name for i in flat.data} - SUPPORTED - {"measure", "barrier"}
    if extra:
        # A typed oracle's mcx would become a custom gate definition, which the
        # import does not allow. Write it with supported gates instead.
        flat = transpile(flat, basis_gates=sorted(SUPPORTED), optimization_level=0)
        comments.append("Gates with 3 or more controls are written as basic gates.")

    gate_count = sum(i.operation.name not in ("measure", "barrier") for i in flat.data)
    if gate_count > MAX_GATE_LINES:
        comments.append(
            f"This circuit has more than {MAX_GATE_LINES} gate lines, so it is too long to import here."
        )

    lines = qasm2.dumps(flat).splitlines()
    # lines[0] and lines[1] are the version and the include.
    lines[2:2] = [f"// {note}" for note in comments]
    return "\n".join(lines) + "\n"


# --------------------------------------------------------------------------
# import
# --------------------------------------------------------------------------
@dataclass
class _Statement:
    line: int
    text: str          # without the ";"
    end: str = ";"     # ";", "{" for a block, or "" if the text just stops


def _statements(text: str) -> Iterator[_Statement]:
    """Split into statements, remembering the line each one starts on."""
    buffer, start = [], 0
    for number, raw in enumerate(text.splitlines(), start=1):
        for char in raw.split("//", 1)[0] + " ":
            if char in ";{}":
                yield _Statement(start or number, "".join(buffer).strip(), char)
                buffer, start = [], 0
                continue
            if not start and not char.isspace():
                start = number
            buffer.append(char)
    if start:
        yield _Statement(start, "".join(buffer).strip(), "")


class _Checker:
    """Checks one statement at a time against the project's limits."""

    def __init__(self) -> None:
        self.qubits = 0
        self.clbits = 0
        self.gate_lines = 0
        self.sizes: dict[str, int] = {}
        self.included = False
        self.measured: set[tuple[str, int]] = set()

    def check(self, text: str) -> Optional[str]:
        """The reason this statement is rejected, or None."""
        if len(text) > MAX_STATEMENT:
            return "This statement is too long."
        word = re.match(r"[A-Za-z_]\w*", text)
        name = word.group(0) if word else ""
        if name in _NOT_SUPPORTED:
            return _NOT_SUPPORTED[name]
        if name == "include":
            if not re.fullmatch(r'include\s*"qelib1\.inc"', text):
                return 'Only include "qelib1.inc" is supported.'
            self.included = True
            return None
        if name in ("qreg", "creg"):
            return self._register(text)
        if name == "barrier":
            return None
        if name == "measure":
            return self._measure(text)
        if name not in SUPPORTED:
            shown = name or text[:20]
            return f'Unsupported gate "{shown[:30]}". Use: {", ".join(GATES)}, measure.'
        if not self.included:
            # Without it, Qiskit's own message is very hard to understand.
            return 'Add include "qelib1.inc"; on the second line. It defines the gates.'
        return self._gate(text, name)

    def _register(self, text: str) -> Optional[str]:
        match = _REGISTER.fullmatch(text)
        if not match:
            return "Cannot read this register. Write it as qreg q[3]; or creg c[3];"
        kind, register, digits = match.groups()
        size = int(digits) if len(digits) <= 3 else 1000
        if kind == "qreg":
            self.qubits += size
            self.sizes[register] = min(size, MAX_QUBITS)
            if self.qubits > MAX_QUBITS:
                return f"The circuit can have at most {MAX_QUBITS} qubits in total."
        else:
            self.clbits += size
            if self.clbits > MAX_CLBITS:
                return f"The circuit can have at most {MAX_CLBITS} classical bits."
        return None

    def _bits(self, operands: str) -> set[tuple[str, int]]:
        """The qubits named in "q[0],q[1]" or "q" (a whole register)."""
        bits = set()
        for register, index in _OPERAND.findall(operands):
            if index:
                bits.add((register, int(index)))
            else:
                bits.update((register, i) for i in range(self.sizes.get(register, 0)))
        return bits

    def _measure(self, text: str) -> Optional[str]:
        bits = self._bits(text[len("measure"):].split("->")[0])
        if bits & self.measured:
            return "Mid-circuit measurement is not supported: this qubit is already measured."
        self.measured |= bits
        return None

    def _gate(self, text: str, name: str) -> Optional[str]:
        # The qubits come after the angle's closing bracket, if there is one.
        operands = text[text.rfind(")") + 1:] if ")" in text else text[len(name):]
        if self._bits(operands) & self.measured:
            return "Mid-circuit measurement is not supported: no gates after a qubit is measured."
        self.gate_lines += 1
        if self.gate_lines > MAX_GATE_LINES:
            return f"More than {MAX_GATE_LINES} gate lines."
        return None


def _fail(line: Optional[int], message: str) -> ParseResult:
    return ParseResult(None, [LineError(line, message)])


def _check_limits(text: str) -> tuple[list[LineError], _Checker]:
    checker = _Checker()
    errors: list[LineError] = []
    version_seen = False
    for statement in _statements(text):
        if not version_seen:
            if not re.match(r"OPENQASM\b", statement.text):
                return [LineError(statement.line, 'The text must start with "OPENQASM 2.0;".')], checker
            if not re.fullmatch(r"OPENQASM\s+2\.0", statement.text):
                return [LineError(statement.line, "Only OpenQASM 2.0 is supported.")], checker
            version_seen = True
            continue

        if statement.end in ("{", "}"):
            # A block. Nothing after it can be checked reliably, so stop here.
            word = re.match(r"\w*", statement.text).group(0)
            reason = _NOT_SUPPORTED.get(word, "Blocks in { } are not supported.")
            return errors + [LineError(statement.line, reason)], checker
        if statement.end == "":
            reason = "A semicolon is missing at the end of this statement."
        else:
            reason = checker.check(statement.text) if statement.text else None
        if reason:
            errors.append(LineError(statement.line, reason))
            # Past the gate limit every later gate would repeat the message.
            if len(errors) == MAX_ERRORS or checker.gate_lines > MAX_GATE_LINES:
                break
    if not version_seen:
        errors.append(LineError(None, "Paste some OpenQASM 2.0 text first."))
    return errors, checker


def parse_qasm(text: str) -> ParseResult:
    """Check and read OpenQASM 2.0. Barriers are dropped."""
    if len(text.encode("utf-8", errors="replace")) > MAX_BYTES:
        return _fail(None, "The file is larger than 100 KB.")
    text = text.lstrip("﻿")

    errors, checker = _check_limits(text)
    if errors:
        return ParseResult(None, errors)
    if checker.qubits < MIN_QUBITS:
        return _fail(None, f"The circuit needs at least {MIN_QUBITS} qubits.")

    try:
        # Qiskit's own list of qelib1 gates is needed for cp and swap.
        circuit = qasm2.loads(text, custom_instructions=qasm2.LEGACY_CUSTOM_INSTRUCTIONS)
    except qasm2.QASM2ParseError as problem:
        # Qiskit's message looks like: "<input>:4,4: index 5 is out-of-range ..."
        found = re.search(r"<input>:(\d+),\d+:\s*(.*?)\"?$", str(problem))
        if found:
            return _fail(int(found.group(1)), found.group(2))
        return _fail(None, "Cannot read this QASM.")
    except Exception:  # never show an internal error for bad user text
        return _fail(None, "Cannot read this QASM.")

    for inst in circuit.data:
        if not all(math.isfinite(float(p)) for p in inst.operation.params):
            return _fail(None, "An angle is not a finite number.")
    circuit = _flatten(circuit, drop=("barrier",))
    if not any(i.operation.name in SUPPORTED for i in circuit.data):
        return _fail(None, "The circuit has no gates.")
    return ParseResult(circuit)
