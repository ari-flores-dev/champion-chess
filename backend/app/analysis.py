"""Stockfish game analysis: evaluate every position and label each move."""
import io
import math
import os
import shutil

import chess
import chess.engine
import chess.pgn

MATE_SCORE = 10000


def engine_path() -> str:
    path = os.environ.get("STOCKFISH_PATH") or shutil.which("stockfish") or "/usr/games/stockfish"
    if not os.path.exists(path):
        raise RuntimeError("Stockfish not found. Install it or set STOCKFISH_PATH.")
    return path


def win_percent(cp: int) -> float:
    """Lichess's centipawn to win-chance curve (0-100, from the side the cp is for)."""
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def classify(cp_before: int, cp_after: int, white_moved: bool, is_best: bool) -> str:
    """Label a move by how much win chance the mover lost. cp values are from White's view."""
    if is_best:
        return "best"
    sign = 1 if white_moved else -1
    drop = win_percent(sign * cp_before) - win_percent(sign * cp_after)
    if drop >= 30:
        return "blunder"
    if drop >= 20:
        return "mistake"
    if drop >= 10:
        return "inaccuracy"
    return "good"


def _score(info: chess.engine.InfoDict) -> dict:
    pov = info["score"].white()
    return {"cp": pov.score(mate_score=MATE_SCORE), "mate": pov.mate()}


def analyze_pgn(pgn: str, depth: int = 14) -> dict:
    game = chess.pgn.read_game(io.StringIO(pgn))
    if game is None or game.errors:
        raise ValueError("Could not read that PGN.")
    board = game.board()
    moves = list(game.mainline_moves())
    if not moves:
        raise ValueError("That PGN has no moves.")

    # shortcut: analyses the whole game before responding (~a few seconds); stream per move if games feel slow.
    with chess.engine.SimpleEngine.popen_uci(engine_path()) as engine:
        limit = chess.engine.Limit(depth=depth)
        positions = []  # eval + best move for every position, including the final one
        for move in [None, *moves]:
            if move is not None:
                board.push(move)
            if board.is_game_over():
                outcome = board.outcome()
                cp = 0 if outcome.winner is None else (MATE_SCORE if outcome.winner else -MATE_SCORE)
                positions.append({"cp": cp, "mate": None if outcome.winner is None else 0, "best": None})
                continue
            info = engine.analyse(board, limit)
            positions.append({**_score(info), "best": info["pv"][0] if info.get("pv") else None})

    board = game.board()
    result = []
    for i, move in enumerate(moves):
        before, after = positions[i], positions[i + 1]
        best = before["best"]
        white_moved = board.turn == chess.WHITE
        entry = {
            "ply": i + 1,
            "san": board.san(move),
            "uci": move.uci(),
            "best_san": board.san(best) if best else None,
            "best_uci": best.uci() if best else None,
            "classification": classify(before["cp"], after["cp"], white_moved, move == best),
        }
        board.push(move)
        entry.update({"fen": board.fen(), "cp": after["cp"], "mate": after["mate"]})
        result.append(entry)

    return {
        "headers": dict(game.headers),
        "start_fen": game.board().fen(),
        "start_cp": positions[0]["cp"],
        "start_mate": positions[0]["mate"],
        "moves": result,
    }
