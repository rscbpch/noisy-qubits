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
        {"format": "qasm", "text": "OPENQASM 2.0;"},
        {"format": "gates", "text": "#" * 20_001, "numQubits": 3},
    ):
        r = post(**body)
        assert r.status_code == 422, body
        assert isinstance(r.json()["message"], str)
