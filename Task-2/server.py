import json
import random
import secrets
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = 8001
BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DIFFICULTY = "easy"
DIFFICULTY_LEVELS = {
    "easy": (1, 100, 6),
    "medium": (1, 1000, 9),
    "hard": (1, 10000, 13),
}

STATIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/wheel.js": ("wheel.js", "application/javascript; charset=utf-8"),
    "/script.js": ("script.js", "application/javascript; charset=utf-8"),
}

# In-memory store mapping game_id -> game state
GAMES = {}
GAMES_LOCK = threading.Lock()
MAX_GAMES = 200


def create_game(difficulty=DEFAULT_DIFFICULTY):
    min_val, max_val, max_attempts = DIFFICULTY_LEVELS[difficulty]
    game_id = secrets.token_hex(8)
    state = {
        "target": random.randint(min_val, max_val),
        "difficulty": difficulty,
        "min": min_val,
        "max": max_val,
        "possible_low": min_val,
        "possible_high": max_val,
        "max_attempts": max_attempts,
        "attempts": 0,
        "won": False,
        "lost": False,
    }
    with GAMES_LOCK:
        if len(GAMES) >= MAX_GAMES:
            oldest_key = next(iter(GAMES))
            del GAMES[oldest_key]
        GAMES[game_id] = state
    return game_id, state


class GuessingGameHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        print(f"[Server] {self.address_string()} - {format % args}")

    def _send_json(self, status_code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if content_length == 0:
            return {}
        try:
            raw = self.rfile.read(content_length)
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        return data if isinstance(data, dict) else None

    def do_GET(self):
        path = urlparse(self.path).path
        entry = STATIC_FILES.get(path)
        if not entry:
            self._send_json(404, {"error": "Not found."})
            return

        filename, content_type = entry
        file_path = BASE_DIR / filename
        if not file_path.is_file():
            self._send_json(404, {"error": "File not found."})
            return

        content = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/new":
            self._handle_new_game()
        elif path == "/api/guess":
            self._handle_guess()
        else:
            self._send_json(404, {"error": "Endpoint not found."})

    def _handle_new_game(self):
        data = self._read_json()
        if data is None:
            self._send_json(400, {"error": "Invalid JSON body."})
            return

        raw_difficulty = data.get("difficulty", DEFAULT_DIFFICULTY)
        if not isinstance(raw_difficulty, str):
            self._send_json(400, {"error": "Difficulty must be a string."})
            return

        difficulty = raw_difficulty.strip().lower()
        if difficulty not in DIFFICULTY_LEVELS:
            self._send_json(
                400,
                {"error": "Invalid difficulty. Choose easy, medium, or hard."},
            )
            return

        game_id, state = create_game(difficulty)
        self._send_json(
            200,
            {
                "game_id": game_id,
                "difficulty": state["difficulty"],
                "min": state["min"],
                "max": state["max"],
                "possible_low": state["possible_low"],
                "possible_high": state["possible_high"],
                "attempts": state["attempts"],
                "max_attempts": state["max_attempts"],
                "remaining_attempts": state["max_attempts"],
                "status": "playing",
            },
        )

    def _handle_guess(self):
        data = self._read_json()
        if data is None:
            self._send_json(400, {"error": "Invalid JSON body."})
            return

        game_id = data.get("game_id")
        raw_guess = data.get("guess")

        if not isinstance(game_id, str):
            self._send_json(400, {"error": "Missing or invalid game_id."})
            return

        with GAMES_LOCK:
            state = GAMES.get(game_id)
            if state is None:
                self._send_json(404, {"error": "Game not found. Start a new round."})
                return

            if state["won"] or state["lost"]:
                remaining = max(0, state["max_attempts"] - state["attempts"])
                error_msg = (
                    "This round is already won. Play again to start a new one."
                    if state["won"]
                    else "No attempts left! Restart to try again."
                )
                self._send_json(
                    400,
                    {
                        "error": error_msg,
                        "status": "won" if state["won"] else "lost",
                        "won": state["won"],
                        "lost": state["lost"],
                        "attempts": state["attempts"],
                        "max_attempts": state["max_attempts"],
                        "remaining_attempts": remaining,
                        "possible_low": state["possible_low"],
                        "possible_high": state["possible_high"],
                        "target": state["target"],
                    },
                )
                return

            if isinstance(raw_guess, bool) or not isinstance(raw_guess, int):
                self._send_json(400, {"error": "Please enter a valid whole number."})
                return

            if raw_guess < state["min"] or raw_guess > state["max"]:
                self._send_json(
                    400,
                    {
                        "error": f"Number must be between {state['min']:,} and {state['max']:,}."
                    },
                )
                return

            if raw_guess < state["possible_low"] or raw_guess > state["possible_high"]:
                self._send_json(
                    400,
                    {
                        "error": (
                            f"Already eliminated! Pick between "
                            f"{state['possible_low']:,} and {state['possible_high']:,}."
                        )
                    },
                )
                return

            state["attempts"] += 1
            attempts = state["attempts"]
            max_attempts = state["max_attempts"]
            remaining = max(0, max_attempts - attempts)
            target = state["target"]

            if raw_guess < target:
                direction = "low"
                result = "low"
                state["possible_low"] = max(state["possible_low"], raw_guess + 1)
                message = "Try a higher number."
                status = "playing"
            elif raw_guess > target:
                direction = "high"
                result = "high"
                state["possible_high"] = min(state["possible_high"], raw_guess - 1)
                message = "Try a lower number."
                status = "playing"
            else:
                direction = "correct"
                result = "correct"
                state["possible_low"] = raw_guess
                state["possible_high"] = raw_guess
                state["won"] = True
                message = "You cracked the code!"
                status = "won"

            if not state["won"] and attempts >= max_attempts:
                state["lost"] = True
                result = "lost"
                status = "lost"
                message = f"Better luck next time! The secret number was {target:,}."

            response = {
                "result": result,
                "direction": direction,
                "status": status,
                "message": message,
                "guess": raw_guess,
                "attempts": attempts,
                "max_attempts": max_attempts,
                "remaining_attempts": remaining,
                "difficulty": state["difficulty"],
                "min": state["min"],
                "max": state["max"],
                "possible_low": state["possible_low"],
                "possible_high": state["possible_high"],
                "won": state["won"],
                "lost": state["lost"],
            }
            if state["won"] or state["lost"]:
                response["target"] = target

        self._send_json(200, response)


def open_browser():
    webbrowser.open(f"http://localhost:{PORT}")


def run_server():
    server = ThreadingHTTPServer(("localhost", PORT), GuessingGameHandler)
    print(f"Cipher Wheel running at http://localhost:{PORT}")
    print("Press Ctrl+C to stop.")

    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, open_browser).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    run_server()
