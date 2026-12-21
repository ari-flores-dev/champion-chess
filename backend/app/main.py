import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .analysis import analyze_pgn
from .imports import chesscom_games, lichess_games

app = FastAPI(title="Champion Chess")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])


class AnalyzeRequest(BaseModel):
    pgn: str = Field(max_length=200_000)
    depth: int = Field(default=14, ge=6, le=22)


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    try:
        return analyze_pgn(req.pgn, req.depth)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/games/{site}/{username}")
def games(site: str, username: str, max: int = 20):
    if not username.replace("-", "").replace("_", "").isalnum():
        raise HTTPException(400, "Invalid username.")
    fetch = {"lichess": lichess_games, "chesscom": chesscom_games}.get(site)
    if fetch is None:
        raise HTTPException(404, "Site must be lichess or chesscom.")
    try:
        return fetch(username, min(max, 50))
    except httpx.HTTPStatusError as e:
        code = e.response.status_code
        raise HTTPException(404 if code == 404 else 502, "User not found." if code == 404 else f"{site} returned {code}.")
    except httpx.HTTPError:
        raise HTTPException(502, f"Could not reach {site}.")
