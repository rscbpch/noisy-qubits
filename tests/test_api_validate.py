import pytest
from fastapi.testclient import TestClient

from noisy_qubits.api import app

client = TestClient(app, raise_server_exceptions=False)


def post(**body):
    return client.post("/api/circuit/validate", json=body)


def test_valid_gates_return_the_circuit():
    r = post(format="gates", text="H 0\nCX 0 1", numQubits=3)
    assert r.status_code == 200
    assert r.json() == {
        "ok": True,
        "circuit": {"numQubits": 3, "ops": [{"name": "h", "qubits": [0]}, {"name": "cx", "qubits": [0, 1]}]},
    }


def test_bad_user_text_is_not_an_http_error():
    r = post(format="gates", text="H 0\nFOO 1", numQubits=3)
    assert r.status_code == 200
    j = r.json()
    assert set(j) == {"ok", "errors"} and j["ok"] is False
    assert j["errors"][0]["line"] == 2


def test_error_without_a_line_keeps_null():
    assert post(format="gates", text="", numQubits=3).json()["errors"][0]["line"] is None


def test_malformed_requests_are_422_with_a_message():
    for body in (
        {"format": "gates", "text": "H 0", "numQubits": 11},
        {"format": "gates", "text": "H 0"},
        {"format": "gates", "text": 5, "numQubits": 3},
        {"format": "qasm", "text": "OPENQASM 2.0;", "numQubits": 3},
        {"format": "yaml", "text": "x"},
        {"format": "gates", "text": "#" * 20_001, "numQubits": 3},
    ):
        r = post(**body)
        assert r.status_code == 422, body
        assert isinstance(r.json()["message"], str)


def test_valid_qasm_returns_the_circuit():
    text = 'OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[2];\nh q[0];\ncx q[0],q[1];'
    j = post(format="qasm", text=text).json()
    assert j["ok"] is True
    assert [o["name"] for o in j["circuit"]["ops"]] == ["h", "cx"]


def test_bad_qasm_is_a_normal_answer():
    r = post(format="qasm", text="OPENQASM 3.0;")
    assert r.status_code == 200 and r.json() == {
        "ok": False, "errors": [{"line": 1, "message": "Only OpenQASM 2.0 is supported."}]}


@pytest.mark.parametrize("params", [
    {"algorithm": "superposition", "nQubits": 4},
    {"algorithm": "deutsch_jozsa", "nQubits": 4, "oracle": "balanced"},
    {"algorithm": "deutsch_jozsa", "nQubits": 4, "oracle": "balanced", "truthTable": "01101001"},
    {"algorithm": "qft", "nQubits": 4, "inputState": "0110"},
    {"algorithm": "qpe", "nQubits": 4, "phaseK": 3},
    {"algorithm": "simon", "secret": "101"},
])
def test_export_then_import_through_the_api(params):
    r = client.post("/api/qasm", json={"params": params})
    assert r.status_code == 200, r.json()
    text = r.json()["qasm"]
    assert post(format="qasm", text=text).json()["ok"] is True


def test_export_notes_the_random_oracle():
    def export(**extra):
        params = {"algorithm": "deutsch_jozsa", "nQubits": 4, **extra}
        return client.post("/api/qasm", json={"params": params}).json()["qasm"]

    assert "chosen at random" in export(oracle="balanced")
    assert "chosen at random" not in export(oracle="constant-1")
    assert "chosen at random" not in export(oracle="balanced", truthTable="01101001")
    fixed = export(oracle="balanced", mask=5)
    assert "chosen at random" not in fixed and "mask = 5" in fixed
    assert fixed == export(oracle="balanced", mask=5)          # same mask, same QASM


def test_export_with_bad_input_is_422():
    r = client.post("/api/qasm", json={"params": {"algorithm": "qft", "nQubits": 4, "inputState": "01"}})
    assert r.status_code == 422 and "4 characters" in r.json()["message"]

