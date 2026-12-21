import chess
import chess.engine
import pytest
from fastapi.testclient import TestClient

from app.analysis import engine_path
from app.lessons import CURRICULUM, LESSONS, judge
from app.main import app

client = TestClient(app)
EXERCISES = [(l["id"], i, ex) for l in LESSONS.values() for i, ex in enumerate(l["exercises"])]


@pytest.fixture(scope="module")
def engine():
    with chess.engine.SimpleEngine.popen_uci(engine_path()) as e:
        yield e


@pytest.mark.parametrize("lesson_id,index,ex", EXERCISES, ids=[f"{l}-{i}" for l, i, _ in EXERCISES])
def test_solution_is_legal_and_engine_approved(lesson_id, index, ex, engine):
    board = chess.Board(ex["fen"])
    assert board.is_valid(), board.status()
    move = chess.Move.from_uci(ex["solution"])
    assert move in board.legal_moves
    assert judge(board, move, engine)["ok"], f"Stockfish disagrees with {board.san(move)}"


def test_ranks_cover_400_to_2200():
    assert [r["id"] for r in CURRICULUM["ranks"]] == ["apprentice", "journeyman", "adept", "expert", "master"]


def test_check_endpoint():
    url = "/api/lessons/{}/exercises/{}/check"
    assert client.post(url.format("mate-patterns", 0), json={"move": "d1d8"}).json()["result"] == "correct"
    assert client.post(url.format("mate-patterns", 0), json={"move": "d1d7"}).json()["result"] == "wrong"
    assert client.post(url.format("mate-patterns", 0), json={"move": "d1h5"}).json()["result"] == "illegal"
    # Qe7 is a sound alternative to g6 against the Scholar's mate threat; Nf6 walks into mate.
    assert client.post(url.format("spot-the-threat", 0), json={"move": "d8e7"}).json()["result"] == "alternative"
    wrong = client.post(url.format("spot-the-threat", 0), json={"move": "g8f6"}).json()
    assert wrong["result"] == "wrong" and "Qxf7#" in wrong["message"]
    # Mate in two is on the board: the slower mate doesn't count.
    assert client.post(url.format("smothered-mate", 0), json={"move": "h6f7"}).json()["result"] == "wrong"
    assert client.post(url.format("nope", 0), json={"move": "e2e4"}).status_code == 404


def test_lessons_listing_hides_solutions():
    data = client.get("/api/lessons").json()
    assert "'solution'" not in str(data) and "'success'" not in str(data)
    assert data["ranks"][0]["lessons"][0]["exercises"][0]["fen"]
