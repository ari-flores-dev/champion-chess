"""Fetch recent games from the Lichess and Chess.com public APIs."""
import json

import httpx

HEADERS = {"User-Agent": "champion-chess (open-source analysis app)"}
TIMEOUT = 15


def lichess_games(username: str, max_games: int = 20) -> list[dict]:
    r = httpx.get(
        f"https://lichess.org/api/games/user/{username}",
        params={"max": max_games, "pgnInJson": "true"},
        headers={**HEADERS, "Accept": "application/x-ndjson"},
        timeout=TIMEOUT,
    )
    r.raise_for_status()
    games = []
    for line in r.text.splitlines():
        if not line.strip():
            continue
        g = json.loads(line)
        players = g.get("players", {})
        games.append({
            "id": g["id"],
            "white": players.get("white", {}).get("user", {}).get("name", "?"),
            "black": players.get("black", {}).get("user", {}).get("name", "?"),
            "result": g.get("winner", "draw"),
            "time_control": g.get("speed"),
            "pgn": g.get("pgn", ""),
        })
    return games


def chesscom_games(username: str, max_games: int = 20) -> list[dict]:
    r = httpx.get(f"https://api.chess.com/pub/player/{username.lower()}/games/archives", headers=HEADERS, timeout=TIMEOUT)
    r.raise_for_status()
    games = []
    # Archives are monthly, oldest first; walk back from the newest until we have enough.
    for url in reversed(r.json().get("archives", [])):
        month = httpx.get(url, headers=HEADERS, timeout=TIMEOUT)
        month.raise_for_status()
        for g in reversed(month.json().get("games", [])):
            if "pgn" not in g:
                continue
            white, black = g["white"], g["black"]
            result = "white" if white.get("result") == "win" else "black" if black.get("result") == "win" else "draw"
            games.append({
                "id": g.get("uuid") or g["url"],
                "white": white.get("username", "?"),
                "black": black.get("username", "?"),
                "result": result,
                "time_control": g.get("time_class"),
                "pgn": g["pgn"],
            })
            if len(games) >= max_games:
                return games
    return games
