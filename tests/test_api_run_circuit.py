import pytest
from fastapi.testclient import TestClient

from noisy_qubits.api import app

client = TestClient(app, raise_server_exceptions=False)

NOISE = {"mode": "uniform", "noiseType": "depolarizing", "readoutError": False,
         "slider": 20, "shots": 512, "zne": False}
BELL = {"format": "gates", "text": "H 0\nCX 0 1", "numQubits": 2}
QASM = {"format": "qasm", "text": 'OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[2];\ncreg c[2];\n'
                                  'x q[0];\nmeasure q -> c;'}


def post(**changes):
    return client.post("/api/run-circuit", json={**BELL, **NOISE, **changes})


def test_response_without_expected():
    r = post()
    assert r.status_code == 200, r.json()
    j = r.json()
    assert set(j) == {"ok", "circuit", "sliderLabel", "shots", "addedMeasurements",
                      "idealProbabilities", "counts", "fidelity", "noiselessFidelity", "scoring"}
    assert j["ok"] is True and j["scoring"] is None and j["addedMeasurements"] is True
    # the circuit is what the user typed, without the added measurements
    assert [o["name"] for o in j["circuit"]["ops"]] == ["h", "cx"]
    assert j["idealProbabilities"] == pytest.approx({"00": 0.5, "11": 0.5})
    assert sum(j["counts"].values()) == 512


def test_response_with_expected():
    s = post(expected="11").json()["scoring"]
    assert set(s) == {"expected", "idealScore", "score", "passLine", "verdict", "mitigation"}
    assert s["verdict"] == "PASS" and s["mitigation"] is None and s["passLine"] == pytest.approx(0.25)


def test_qasm_with_measurements():
    j = client.post("/api/run-circuit", json={**QASM, **NOISE, "expected": "01"}).json()
    assert j["addedMeasurements"] is False and j["scoring"]["verdict"] == "PASS"
    assert [o["name"] for o in j["circuit"]["ops"]] == ["x", "measure", "measure"]


def test_zne_data_has_the_same_shape_as_api_run():
    noisy = "X 0\n" + "CX 0 1\nCX 0 1\n" * 25
    s = post(text=noisy, slider=80, zne=True, expected="01").json()["scoring"]
    assert set(s["mitigation"]) == {"factors", "scores", "raw", "mitigated", "method", "curve", "reliable"}


def test_device_mode():
    assert post(mode="device", device="FakeKolkata", slider=50).json()["ok"] is True


def test_bad_text_is_a_normal_answer_with_lines():
    r = post(text="H 0\nFOO 1")
    assert r.status_code == 200
    assert r.json()["ok"] is False and r.json()["errors"][0]["line"] == 2


@pytest.mark.parametrize("changes, words", [
    ({"expected": "111"}, "exactly 2"),
    ({"expected": "01"}, "never appears"),
    ({"expected": "1" * 11}, "10"),
    ({"slider": 101}, "slider"),
    ({"mode": "device"}, "Pick a device"),
    ({"surprise": 1}, "surprise"),
])
def test_bad_settings_are_422_with_a_message(changes, words):
    r = post(**changes)
    assert r.status_code == 422, r.json()
    assert words in r.json()["message"]
