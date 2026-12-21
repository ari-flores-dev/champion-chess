# Champion Chess

A chess app built on Stockfish: game analysis with an evaluation bar, lessons from 400 to 2200+, and play against the bot.

## Roadmap

1. **Game analysis** (done): import from Lichess or Chess.com, or paste a PGN. Every move gets an eval, the engine's best move, and a label (best, good, inaccuracy, mistake, blunder).
2. **Lessons** (current): a mentor-led path through five ranks, Apprentice (400) to Master (2200+). Each lesson teaches one idea, then you solve positions on the board and Stockfish checks your moves.
3. **Play**: against the bot at different strengths, or both sides on one board.
4. **Later**: YouTube game analysis.

## Run it locally

You need Python 3.11+, Node 20+, and Stockfish (`brew install stockfish`, `sudo apt install stockfish`, or download from stockfishchess.org). If Stockfish isn't on your PATH, set `STOCKFISH_PATH`.

```bash
# Backend (http://localhost:8000)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload

# Frontend (http://localhost:5173), in a second terminal
cd frontend
npm install
npm run dev
```

Tests: `cd backend && pytest`. The lesson tests also run Stockfish on every exercise, so a new lesson position fails CI if the engine disagrees with its solution.

Lessons live in `backend/app/lessons.json`.
