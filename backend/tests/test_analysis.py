from fastapi.testclient import TestClient

from app.analysis import classify
from app.main import app

client = TestClient(app)


def test_classify_thresholds():
    assert classify(0, 0, True, True) == "best"
    assert classify(0, -20, True, False) == "good"
    assert classify(0, -150, True, False) == "inaccuracy"
    assert classify(0, -900, True, False) == "blunder"
    # Black's move judged from Black's side: White's eval going up is bad for Black.
    assert classify(0, 900, False, False) == "blunder"
    assert classify(0, -900, False, False) == "good"


def test_analyze_scholars_mate():
    pgn = "1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0"
    r = client.post("/api/analyze", json={"pgn": pgn, "depth": 10})
    assert r.status_code == 200
    moves = r.json()["moves"]
    assert [m["san"] for m in moves] == ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]
    assert moves[5]["classification"] == "blunder"  # 3...Nf6?? allows mate
    assert moves[-1]["mate"] == 0 and moves[-1]["cp"] > 0


def test_analyze_bad_pgn():
    assert client.post("/api/analyze", json={"pgn": "not a game"}).status_code == 400


def test_games_rejects_bad_site_and_username():
    assert client.get("/api/games/foo/bob").status_code == 404
    assert client.get("/api/games/lichess/bad%20name!").status_code == 400
