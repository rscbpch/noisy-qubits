import pytest
from fastapi.testclient import TestClient

from noisy_qubits.api import app

client = TestClient(app, raise_server_exceptions=False)

BODY = {
    "params": {"algorithm": "deutsch_jozsa", "nQubits": 4, "oracle": "balanced"},
    "mode": "uniform", "noiseType": "depolarizing", "readoutError": False,
    "slider": 40, "shots": 256, "zne": False,
}


def test_algorithms_and_devices():
    algs = client.get("/api/algorithms").json()
    assert [a["id"] for a in algs] == ["superposition", "deutsch_jozsa", "qft", "qpe", "simon"]
    assert set(algs[0]) == {"id", "label", "minQubits", "maxQubits"}
    assert client.get("/api/devices").json() == [
        {"id": "FakeGuadalupe", "numQubits": 16},
        {"id": "FakeKolkata", "numQubits": 27},
        {"id": "FakeMontreal", "numQubits": 27},
    ]


def test_run_response_shape():
    r = client.post("/api/run", json=BODY)
    assert r.status_code == 200
    j = r.json()
    assert set(j) == {"circuit", "sliderLabel", "shots", "counts", "idealScore", "score",
                      "baseline", "passLine", "verdict", "mitigation", "perQubit", "oracle"}
    assert j["verdict"] == "PASS" and j["mitigation"] is None
    assert j["sliderLabel"] == "Slider 40 means 2% error per gate"
    assert j["circuit"]["numQubits"] == 4
    assert sum(j["counts"].values()) == 256
    assert len(j["perQubit"]) == 3
    ops = j["circuit"]["ops"]
    assert {"name": "x", "qubits": [3]} in ops                       # no null angle / clbit keys
    assert any(o["name"] == "measure" and "clbit" in o for o in ops)


def test_run_with_zne_returns_mitigation_data():
    body = {**BODY, "params": {"algorithm": "qpe", "nQubits": 10, "phaseK": 181}, "slider": 60, "shots": 512, "zne": True}
    j = client.post("/api/run", json=body).json()
    if j["mitigation"] is not None:
        z = j["mitigation"]
        assert z["factors"] == [1, 2, 3] and len(z["scores"]) == 3 and len(z["curve"]) == 31
        assert set(z) == {"factors", "scores", "raw", "mitigated", "method", "curve", "reliable"}
    assert j["verdict"] in ("PASS", "RECOVERED", "FAIL")


def test_run_in_device_mode():
    body = {**BODY, "mode": "device", "device": "FakeKolkata",
            "params": {"algorithm": "simon", "secret": "101"}}
    j = client.post("/api/run", json=body).json()
    assert j["sliderLabel"] == "Slider 40 means 0.8x the real device error rates"
    assert j["passLine"] == 0.75


@pytest.mark.parametrize("change,fragment", [
    ({"slider": 101}, "slider"),
    ({"shots": 5}, "shots"),
    ({"mode": "device"}, "Pick a device"),
    ({"params": {"algorithm": "qft", "nQubits": 4, "inputState": "01"}}, "exactly 4 characters"),
    ({"params": {"algorithm": "simon", "secret": "000"}}, "all zeros"),
    ({"params": {"algorithm": "qpe", "nQubits": 4, "phaseK": 99}}, "phase"),
    ({"params": {"algorithm": "nope"}}, "algorithm"),
    ({"params": {"algorithm": "qft", "nQubits": "4", "inputState": "0101"}}, "nQubits"),
])
def test_bad_input_gives_422_with_a_message(change, fragment):
    r = client.post("/api/run", json={**BODY, **change})
    assert r.status_code == 422
    assert fragment in r.json()["message"]

def _cx_controls(body: dict) -> list[int]:
    return [op["qubits"][0] for op in body["circuit"]["ops"] if op["name"] == "cx"]


def test_same_mask_gives_same_oracle_on_every_run():
    body = {**BODY, "params": {**BODY["params"], "mask": 0b101}}
    first, second = client.post("/api/run", json=body), client.post("/api/run", json=body)
    assert first.status_code == second.status_code == 200
    assert first.json()["oracle"] == {"expected": "balanced", "kind": "balanced", "mask": 0b101}
    assert _cx_controls(first.json()) == _cx_controls(second.json()) == [0, 2]


def test_mask_without_input_is_returned_so_it_can_be_sent_again():
    first = client.post("/api/run", json=BODY).json()
    mask = first["oracle"]["mask"]
    again = client.post("/api/run", json={**BODY, "params": {**BODY["params"], "mask": mask}}).json()
    assert _cx_controls(again) == _cx_controls(first)


def test_same_seed_gives_same_oracle_and_counts():
    body = {**BODY, "seed": 7}
    first, second = client.post("/api/run", json=body).json(), client.post("/api/run", json=body).json()
    assert first["oracle"] == second["oracle"]
    assert first["counts"] == second["counts"]


def test_bad_mask_is_rejected():
    r = client.post("/api/run", json={**BODY, "params": {**BODY["params"], "mask": 0}})
    assert r.status_code == 422 and "mask" in r.json()["message"].lower()


def test_oracle_is_null_for_other_algorithms():
    body = {**BODY, "params": {"algorithm": "superposition", "nQubits": 3}}
    assert client.post("/api/run", json=body).json()["oracle"] is None
