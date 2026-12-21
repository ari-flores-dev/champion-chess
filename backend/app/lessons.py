"""Lesson curriculum and move checking for exercises."""
import json
from pathlib import Path

import chess
import chess.engine

from .analysis import MATE_SCORE, engine_path, win_percent

CURRICULUM = json.loads((Path(__file__).parent / "lessons.json").read_text())
LESSONS = {l["id"]: l for r in CURRICULUM["ranks"] for l in r["lessons"]}
ALT_TOLERANCE = 5  # win% a different move may lose vs. the engine's best and still count


def judge(board: chess.Board, move: chess.Move, engine: chess.engine.SimpleEngine, depth: int = 18) -> dict:
    """Is `move` as good as the engine's best here? Returns ok, the best move, and the opponent's reply."""
    limit = chess.engine.Limit(depth=depth)
    best = engine.analyse(board, limit)
    best_score = best["score"].pov(board.turn)
    after = board.copy()
    after.push(move)
    if after.is_checkmate():
        return {"ok": True, "reply": None}
    played = engine.analyse(after, limit)
    played_score = played["score"].pov(board.turn)
    if best_score.mate() and best_score.mate() > 0:
        # A forced mate on the board: only a mate at least as fast counts.
        ok = bool(played_score.mate() and 0 < played_score.mate() <= best_score.mate())
    else:
        drop = win_percent(best_score.score(mate_score=MATE_SCORE)) - win_percent(played_score.score(mate_score=MATE_SCORE))
        ok = drop < ALT_TOLERANCE
    reply = played["pv"][0] if played.get("pv") else None
    return {"ok": ok, "reply": reply}


def check_exercise(lesson_id: str, index: int, uci: str) -> dict:
    lesson = LESSONS.get(lesson_id)
    if lesson is None or not 0 <= index < len(lesson["exercises"]):
        raise KeyError("No such exercise.")
    ex = lesson["exercises"][index]
    board = chess.Board(ex["fen"])
    try:
        move = chess.Move.from_uci(uci)
    except ValueError:
        move = None
    if move is None or move not in board.legal_moves:
        return {"result": "illegal", "message": "That move isn't legal here."}

    san = board.san(move)
    after = board.copy()
    after.push(move)
    solution_san = board.san(chess.Move.from_uci(ex["solution"]))
    if uci == ex["solution"]:
        return {"result": "correct", "message": ex["success"], "san": san, "fen": after.fen()}

    with chess.engine.SimpleEngine.popen_uci(engine_path()) as engine:
        verdict = judge(board, move, engine)
    if verdict["ok"]:
        return {"result": "alternative", "san": san, "fen": after.fen(),
                "message": f"{san} also does the job. The move I wanted was {solution_san}. {ex['success']}"}
    reply = verdict["reply"]
    refutation = f" Your opponent answers {after.san(reply)}." if reply else ""
    fen_after_reply = None
    if reply:
        after_reply = after.copy()
        after_reply.push(reply)
        fen_after_reply = after_reply.fen()
    return {"result": "wrong", "san": san, "fen": after.fen(), "reply_fen": fen_after_reply,
            "message": f"Not {san}.{refutation} {ex['hint']}"}
